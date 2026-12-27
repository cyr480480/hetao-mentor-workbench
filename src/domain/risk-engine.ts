import { daysBetween } from '@/domain/date-utils';
import type { RiskEvaluation, RiskTier, Student, TierRules } from '@/domain/types';

export const DEFAULT_TIER_RULES: TierRules = {
  renewalExpiryDaysThreshold: 14,
  remainingLessonsThreshold: 4,
  inactiveDaysThreshold: 3,
  campCriticalDayThreshold: 3,
  feedbackOverdueDays: 14,
};

const TIER_ORDER: Record<RiskTier, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  gray: 3,
};

export interface EvaluatedStudent {
  student: Student;
  risk: RiskEvaluation;
}

export interface RiskSummary {
  total: number;
  active: number;
  red: number;
  yellow: number;
  green: number;
  gray: number;
  redTouchedToday: number;
  homeworkPendingCount: number;
  levelStuckCount: number;
  renewalWindowCount: number;
  renewedCount: number;
  convertedCount: number;
}

export function evaluateStudentRisk(
  student: Student,
  rules: TierRules,
  todayIso: string,
): RiskEvaluation {
  if (student.archived) {
    return {
      tier: 'gray',
      urgencyScore: 0,
      reasons: ['已结营/休学归档'],
      isManualOverride: false,
      isSnoozed: false,
      referralCandidate: false,
    };
  }

  const redReasons: string[] = [];
  const yellowReasons: string[] = [];
  let urgencyScore = 0;

  const isClosedRenewal =
    student.renewalStatus === '已续费' ||
    student.renewalStatus === '已转化' ||
    student.renewalStatus === '已放弃';

  // 红灯条件
  if (student.refundRisk) {
    redReasons.push('退费风险预警');
    urgencyScore += 100;
  }

  if (student.programTrack === '正价班' && !isClosedRenewal) {
    if (
      student.daysUntilExpiry !== null &&
      student.daysUntilExpiry <= rules.renewalExpiryDaysThreshold
    ) {
      redReasons.push(
        student.daysUntilExpiry <= 0
          ? '课程已到期未续费'
          : `续费倒计时 ${student.daysUntilExpiry} 天`,
      );
      urgencyScore += 85;
    }
    if (student.remainingLessons <= rules.remainingLessonsThreshold) {
      redReasons.push(`剩余仅 ${student.remainingLessons} 课时`);
      urgencyScore += 80;
    }
  }

  if (student.daysInactive >= rules.inactiveDaysThreshold) {
    redReasons.push(`连续 ${student.daysInactive} 天未登录`);
    urgencyScore += 70;
  }

  if (
    student.programTrack === '体验营' &&
    student.campDay !== null &&
    student.campDay >= rules.campCriticalDayThreshold &&
    student.completionRate < 60 &&
    !isClosedRenewal
  ) {
    redReasons.push(`体验营 Day${student.campDay} 转化关键期未达标`);
    urgencyScore += 75;
  }

  if (student.renewalStatus === '犹豫异议') {
    redReasons.push('家长存在续费/转化异议');
    urgencyScore += 65;
  }

  // 黄灯条件
  if (student.nextFollowUpDate && student.nextFollowUpDate <= todayIso) {
    const overdue = daysBetween(student.nextFollowUpDate, todayIso);
    yellowReasons.push(overdue > 0 ? `预约回访已逾期 ${overdue} 天` : '今日预约回访');
    urgencyScore += 50;
  }

  if (student.homeworkPending) {
    yellowReasons.push('待交/待催作业');
    urgencyScore += 45;
  }

  if (student.levelStuck) {
    yellowReasons.push(
      student.stuckDetail ? `关卡卡壳：${student.stuckDetail}` : 'AI 关卡卡壳待答疑',
    );
    urgencyScore += 40;
  }

  if (student.programTrack === '体验营' && student.renewalStatus === '高意向') {
    yellowReasons.push('体验营高意向·冲刺转化');
    urgencyScore += 48;
  }

  if (student.programTrack === '正价班') {
    const feedbackGap = student.lastFeedbackDate
      ? daysBetween(student.lastFeedbackDate, todayIso)
      : rules.feedbackOverdueDays + 1;
    if (feedbackGap >= rules.feedbackOverdueDays) {
      yellowReasons.push(
        student.lastFeedbackDate
          ? `超 ${feedbackGap} 天未发学情反馈`
          : '尚未发送阶段学情反馈',
      );
      urgencyScore += 28;
    }
  }

  const isSnoozed = Boolean(student.snoozeUntil && student.snoozeUntil > todayIso);

  let computedTier: RiskTier = 'green';
  if (redReasons.length > 0) {
    computedTier = 'red';
  } else if (yellowReasons.length > 0) {
    computedTier = 'yellow';
  }

  const allReasons = [...redReasons, ...yellowReasons];

  if (student.manualTierOverride) {
    return {
      tier: student.manualTierOverride,
      urgencyScore:
        student.manualTierOverride === 'red'
          ? Math.max(urgencyScore, 95)
          : student.manualTierOverride === 'yellow'
            ? Math.max(urgencyScore, 45)
            : 10,
      reasons: allReasons.length > 0 ? allReasons : ['课导手动锁定灯级'],
      isManualOverride: true,
      isSnoozed,
      referralCandidate: false,
    };
  }

  if (isSnoozed && !student.refundRisk) {
    return {
      tier: 'green',
      urgencyScore: 5,
      reasons: [`已暂缓跟进至 ${student.snoozeUntil}`],
      isManualOverride: false,
      isSnoozed: true,
      referralCandidate: false,
    };
  }

  const referralCandidate =
    computedTier === 'green' &&
    student.completionRate >= 85 &&
    student.daysInactive <= 1 &&
    !student.homeworkPending &&
    !student.refundRisk;

  if (computedTier === 'green') {
    allReasons.push(referralCandidate ? '高活跃·可引导晒单/转介绍' : '进度平稳·常规维护');
    urgencyScore = referralCandidate ? 20 : 10;
  }

  // 今日已触达适当降低排序权重，让未触达学员自然浮在最上面
  if (student.lastContactDate === todayIso && urgencyScore > 15) {
    urgencyScore = Math.max(15, urgencyScore - 18);
  }

  return {
    tier: computedTier,
    urgencyScore,
    reasons: allReasons,
    isManualOverride: false,
    isSnoozed: false,
    referralCandidate,
  };
}

export function rankStudentsWithRisk(
  students: Student[],
  rules: TierRules,
  todayIso: string,
): EvaluatedStudent[] {
  return students
    .map((student) => ({
      student,
      risk: evaluateStudentRisk(student, rules, todayIso),
    }))
    .sort((a, b) => {
      const tierDiff = TIER_ORDER[a.risk.tier] - TIER_ORDER[b.risk.tier];
      if (tierDiff !== 0) return tierDiff;

      const aTouched = a.student.lastContactDate === todayIso ? 1 : 0;
      const bTouched = b.student.lastContactDate === todayIso ? 1 : 0;
      if (aTouched !== bTouched) return aTouched - bTouched;

      if (b.risk.urgencyScore !== a.risk.urgencyScore) {
        return b.risk.urgencyScore - a.risk.urgencyScore;
      }
      return a.student.maskedId.localeCompare(b.student.maskedId, 'zh-CN');
    });
}

export function summarizeRiskCounts(
  evaluated: EvaluatedStudent[],
  todayIso: string,
  rules: TierRules,
): RiskSummary {
  const summary: RiskSummary = {
    total: evaluated.length,
    active: 0,
    red: 0,
    yellow: 0,
    green: 0,
    gray: 0,
    redTouchedToday: 0,
    homeworkPendingCount: 0,
    levelStuckCount: 0,
    renewalWindowCount: 0,
    renewedCount: 0,
    convertedCount: 0,
  };

  for (const { student, risk } of evaluated) {
    summary[risk.tier] += 1;
    if (risk.tier !== 'gray') {
      summary.active += 1;
    }
    if (risk.tier === 'red' && student.lastContactDate === todayIso) {
      summary.redTouchedToday += 1;
    }
    if (!student.archived && student.homeworkPending) {
      summary.homeworkPendingCount += 1;
    }
    if (!student.archived && student.levelStuck) {
      summary.levelStuckCount += 1;
    }
    if (
      !student.archived &&
      student.programTrack === '正价班' &&
      ((student.daysUntilExpiry !== null &&
        student.daysUntilExpiry <= rules.renewalExpiryDaysThreshold) ||
        student.remainingLessons <= rules.remainingLessonsThreshold)
    ) {
      summary.renewalWindowCount += 1;
    }
    if (student.renewalStatus === '已续费') {
      summary.renewedCount += 1;
    }
    if (student.renewalStatus === '已转化') {
      summary.convertedCount += 1;
    }
  }

  return summary;
}
