import { rankStudentsWithRisk, summarizeRiskCounts } from '@/domain/risk-engine';
import { buildDailySop } from '@/domain/sop-scheduler';
import type { FollowUpActionType, WorkbenchData } from '@/domain/types';

export interface KpiSummary {
  todaySopDone: number;
  todaySopTotal: number;
  todaySopRate: number;
  todayTouchedStudents: number;
  todayLogsCount: number;
  todayActionBreakdown: Record<FollowUpActionType, number>;
  activeStudents: number;
  avgCompletionRate: number;
  homeworkSubmittedRate: number;
  redCount: number;
  redTouchedToday: number;
  yellowCount: number;
  greenCount: number;
  grayCount: number;
  renewalDone: number;
  renewalTarget: number;
  renewalGap: number;
  conversionDone: number;
  conversionTarget: number;
  conversionGap: number;
  renewalFunnel: Array<{ stage: string; count: number }>;
}

export function computeKpiSummary(data: WorkbenchData, todayIso: string): KpiSummary {
  const evaluated = rankStudentsWithRisk(data.students, data.tierRules, todayIso);
  const riskSummary = summarizeRiskCounts(evaluated, todayIso, data.tierRules);
  const dailySop = buildDailySop(
    data.sopTemplates,
    data.sopCompletionsByDate[todayIso],
    data.campCurrentDay,
  );

  const todaySopDone = dailySop.filter((t) => t.completed).length;
  const todaySopTotal = dailySop.length;
  const todaySopRate =
    todaySopTotal > 0 ? Math.round((todaySopDone / todaySopTotal) * 100) : 0;

  const todayLogs = data.followUpLogs.filter((l) => l.date === todayIso);
  const touchedSet = new Set(todayLogs.map((l) => l.studentId));
  for (const s of data.students) {
    if (!s.archived && s.lastContactDate === todayIso) {
      touchedSet.add(s.id);
    }
  }

  const todayActionBreakdown: Record<FollowUpActionType, number> = {
    企微私聊: 0,
    电访: 0,
    作业点评: 0,
    群内互动: 0,
    异议安抚: 0,
    学情反馈: 0,
  };
  for (const log of todayLogs) {
    todayActionBreakdown[log.actionType] = (todayActionBreakdown[log.actionType] || 0) + 1;
  }

  const activeStudentsList = data.students.filter((s) => !s.archived);
  const avgCompletionRate =
    activeStudentsList.length > 0
      ? Math.round(
          activeStudentsList.reduce((sum, s) => sum + s.completionRate, 0) /
            activeStudentsList.length,
        )
      : 0;

  const homeworkSubmittedRate =
    activeStudentsList.length > 0
      ? Math.round(
          (activeStudentsList.filter((s) => !s.homeworkPending).length /
            activeStudentsList.length) *
            100,
        )
      : 0;

  const renewalDone = riskSummary.renewedCount;
  const conversionDone = riskSummary.convertedCount;

  const regularActive = activeStudentsList.filter((s) => s.programTrack === '正价班');
  const funnelWindow = regularActive.filter(
    (s) =>
      (s.daysUntilExpiry !== null &&
        s.daysUntilExpiry <= data.tierRules.renewalExpiryDaysThreshold) ||
      s.remainingLessons <= data.tierRules.remainingLessonsThreshold ||
      s.renewalStatus === '待沟通' ||
      s.renewalStatus === '高意向' ||
      s.renewalStatus === '犹豫异议' ||
      s.renewalStatus === '已续费',
  );

  const renewalFunnel = [
    { stage: '续费窗口期', count: funnelWindow.length },
    {
      stage: '已触达沟通',
      count: funnelWindow.filter((s) => Boolean(s.lastContactDate)).length,
    },
    {
      stage: '高意向推进',
      count: funnelWindow.filter(
        (s) => s.renewalStatus === '高意向' || s.renewalStatus === '已续费',
      ).length,
    },
    {
      stage: '已达成续费',
      count: funnelWindow.filter((s) => s.renewalStatus === '已续费').length,
    },
  ];

  return {
    todaySopDone,
    todaySopTotal,
    todaySopRate,
    todayTouchedStudents: touchedSet.size,
    todayLogsCount: todayLogs.length,
    todayActionBreakdown,
    activeStudents: riskSummary.active,
    avgCompletionRate,
    homeworkSubmittedRate,
    redCount: riskSummary.red,
    redTouchedToday: riskSummary.redTouchedToday,
    yellowCount: riskSummary.yellow,
    greenCount: riskSummary.green,
    grayCount: riskSummary.gray,
    renewalDone,
    renewalTarget: data.kpiTargets.monthlyRenewalTarget,
    renewalGap: Math.max(0, data.kpiTargets.monthlyRenewalTarget - renewalDone),
    conversionDone,
    conversionTarget: data.kpiTargets.monthlyConversionTarget,
    conversionGap: Math.max(0, data.kpiTargets.monthlyConversionTarget - conversionDone),
    renewalFunnel,
  };
}

export function buildDailyReport(
  data: WorkbenchData,
  todayIso: string,
  format: 'compact' | 'detailed',
): string {
  const kpi = computeKpiSummary(data, todayIso);
  const evaluated = rankStudentsWithRisk(data.students, data.tierRules, todayIso);
  const untouchedRed = evaluated.filter(
    ({ student, risk }) => risk.tier === 'red' && student.lastContactDate !== todayIso,
  );
  const highIntent = data.students.filter(
    (s) => !s.archived && s.renewalStatus === '高意向',
  );
  const todayLogs = data.followUpLogs.filter((l) => l.date === todayIso);

  if (format === 'compact') {
    const actionLine = Object.entries(kpi.todayActionBreakdown)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => `${type}${count}`)
      .join(' / ');

    return [
      `【核桃编程·${data.cityLabel}课导日报】${todayIso}（${data.mentorName}）`,
      `1. 今日日清：SOP 完成 ${kpi.todaySopDone}/${kpi.todaySopTotal}（${kpi.todaySopRate}%），有效触达 ${kpi.todayTouchedStudents} 人${actionLine ? `（${actionLine}）` : ''}。`,
      `2. 学情指标：在读 ${kpi.activeStudents} 人｜平均完课率 ${kpi.avgCompletionRate}%｜作业按时率 ${kpi.homeworkSubmittedRate}%。`,
      `3. 风险清零：红灯学员 ${kpi.redCount} 人（今日已跟进 ${kpi.redTouchedToday} 人），黄灯待处理 ${kpi.yellowCount} 人。`,
      `4. 业绩进度：本月续费 ${kpi.renewalDone}/${kpi.renewalTarget}（缺口 ${kpi.renewalGap}），体验营转化 ${kpi.conversionDone}/${kpi.conversionTarget}（高意向池 ${highIntent.length} 人）。`,
      `5. 明日重点：优先跟进未触达红灯 ${untouchedRed.length} 人${untouchedRed.length > 0 ? `（${untouchedRed.slice(0, 3).map((x) => x.student.nickname).join('、')}${untouchedRed.length > 3 ? '等' : ''}）` : '（今日红灯已全部触达）'}。`,
    ].join('\n');
  }

  const logSummaries = todayLogs.slice(0, 6).map((log) => {
    const stu = data.students.find((s) => s.id === log.studentId);
    const label = stu ? `${stu.nickname}(${stu.maskedId})` : log.studentId;
    return `  - [${log.actionType}] ${label}：${log.summary}（意向：${log.temperature}）`;
  });

  const tomorrowFocus = untouchedRed.slice(0, 5).map(({ student, risk }) => {
    return `  - ${student.nickname}（${student.cohort}）：${risk.reasons.slice(0, 2).join(' / ')}`;
  });

  return [
    `# 核桃编程 · ${data.cityLabel}课导复盘日报（${todayIso}）`,
    `汇报人：${data.mentorName} | 在读活跃学员：${kpi.activeStudents} 人`,
    ``,
    `## 一、核心指标达成`,
    `- 今日 SOP 日清：${kpi.todaySopDone}/${kpi.todaySopTotal}（${kpi.todaySopRate}%）`,
    `- 今日触达学员：${kpi.todayTouchedStudents} 人（日目标 ${data.kpiTargets.dailyTouchTarget} 人）`,
    `- 平均完课率：${kpi.avgCompletionRate}%（目标 ${data.kpiTargets.completionRateTarget}%）`,
    `- 作业按时率：${kpi.homeworkSubmittedRate}%（目标 ${data.kpiTargets.homeworkRateTarget}%）`,
    `- 月度续费：${kpi.renewalDone}/${kpi.renewalTarget} 单（距目标缺口 ${kpi.renewalGap} 单）`,
    `- 体验营转化：${kpi.conversionDone}/${kpi.conversionTarget} 单（当前高意向池 ${highIntent.length} 人）`,
    ``,
    `## 二、今日重点跟进摘录（共 ${todayLogs.length} 条记录）`,
    ...(logSummaries.length > 0 ? logSummaries : ['  - 今日暂未登记跟进记录']),
    ``,
    `## 三、高意向推进名单（${highIntent.length} 人）`,
    ...(highIntent.length > 0
      ? highIntent
          .slice(0, 5)
          .map((s) => `  - ${s.nickname}（${s.programTrack}·${s.subject}，剩余 ${s.remainingLessons} 课时）`)
      : ['  - 暂无高意向标记学员']),
    ``,
    `## 四、明日首要跟进计划`,
    ...(tomorrowFocus.length > 0
      ? tomorrowFocus
      : ['  - 今日红灯学员已全部完成触达，明日按计划推进黄灯作业催交与高活跃学员晒单。']),
  ].join('\n');
}
