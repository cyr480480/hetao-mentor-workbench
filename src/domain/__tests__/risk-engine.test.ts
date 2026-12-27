import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIER_RULES,
  evaluateStudentRisk,
  rankStudentsWithRisk,
  summarizeRiskCounts,
} from '@/domain/risk-engine';
import type { Student } from '@/domain/types';

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 's-1',
    maskedId: 'NJ-1001',
    nickname: '小核桃',
    parentTitle: '小核桃妈妈',
    parentStyleTags: [],
    programTrack: '正价班',
    subject: 'Python',
    cohort: '南京Python1班',
    currentUnit: 'L1 第5课',
    completionRate: 90,
    remainingLessons: 20,
    daysUntilExpiry: 60,
    campDay: null,
    daysInactive: 0,
    homeworkPending: false,
    levelStuck: false,
    stuckDetail: '',
    highlightDetail: '专注力好',
    refundRisk: false,
    renewalStatus: '未到期',
    nextFollowUpDate: null,
    lastContactDate: '2026-12-25',
    lastFeedbackDate: '2026-12-22',
    manualTierOverride: null,
    snoozeUntil: null,
    archived: false,
    notes: '',
    ...overrides,
  };
}

describe('风险分层引擎（risk-engine）', () => {
  const today = '2026-12-27';

  it('退费预警或到期窗口内的正价班未续费学员应判为红灯', () => {
    const refundStudent = makeStudent({ refundRisk: true });
    const expiryStudent = makeStudent({ daysUntilExpiry: 7, renewalStatus: '待沟通' });

    const r1 = evaluateStudentRisk(refundStudent, DEFAULT_TIER_RULES, today);
    const r2 = evaluateStudentRisk(expiryStudent, DEFAULT_TIER_RULES, today);

    expect(r1.tier).toBe('red');
    expect(r1.reasons).toContain('退费风险预警');
    expect(r2.tier).toBe('red');
    expect(r2.reasons).toContain('续费倒计时 7 天');
  });

  it('调整分层规则阈值后，同一名学员应动态重新分层', () => {
    const student = makeStudent({ daysUntilExpiry: 10, renewalStatus: '待沟通' });
    const looseRules = { ...DEFAULT_TIER_RULES, renewalExpiryDaysThreshold: 7 };

    expect(evaluateStudentRisk(student, DEFAULT_TIER_RULES, today).tier).toBe('red');
    expect(evaluateStudentRisk(student, looseRules, today).tier).toBe('green');
  });

  it('已续费学员即使剩余课时或到期天数为 0 也不再重复红灯告警', () => {
    const renewed = makeStudent({
      daysUntilExpiry: 0,
      remainingLessons: 0,
      renewalStatus: '已续费',
    });
    const result = evaluateStudentRisk(renewed, DEFAULT_TIER_RULES, today);
    expect(result.tier).toBe('green');
  });

  it('未交作业或 AI 关卡卡壳判为黄灯，且支持今日暂缓（非退费风险）', () => {
    const hwStudent = makeStudent({ homeworkPending: true, levelStuck: true, stuckDetail: '缩进报错' });
    const res = evaluateStudentRisk(hwStudent, DEFAULT_TIER_RULES, today);
    expect(res.tier).toBe('yellow');
    expect(res.reasons).toContain('待交/待催作业');

    const snoozed = makeStudent({ homeworkPending: true, snoozeUntil: '2026-12-29' });
    const snoozedRes = evaluateStudentRisk(snoozed, DEFAULT_TIER_RULES, today);
    expect(snoozedRes.tier).toBe('green');
    expect(snoozedRes.isSnoozed).toBe(true);
  });

  it('高活跃无异常绿灯学员应标记为口碑晒单/转介绍潜力候选', () => {
    const star = makeStudent({ completionRate: 95, daysInactive: 0 });
    const res = evaluateStudentRisk(star, DEFAULT_TIER_RULES, today);
    expect(res.tier).toBe('green');
    expect(res.referralCandidate).toBe(true);
  });

  it('排序应把未触达红灯置于已触达红灯之前，归档学员排最后', () => {
    const list = [
      makeStudent({ id: 'gray', archived: true }),
      makeStudent({ id: 'red-touched', refundRisk: true, lastContactDate: today }),
      makeStudent({ id: 'red-fresh', daysInactive: 5, lastContactDate: '2026-12-20' }),
      makeStudent({ id: 'yellow', homeworkPending: true }),
    ];

    const ranked = rankStudentsWithRisk(list, DEFAULT_TIER_RULES, today);
    expect(ranked.map((x) => x.student.id)).toEqual([
      'red-fresh',
      'red-touched',
      'yellow',
      'gray',
    ]);

    const summary = summarizeRiskCounts(ranked, today, DEFAULT_TIER_RULES);
    expect(summary.red).toBe(2);
    expect(summary.redTouchedToday).toBe(1);
    expect(summary.gray).toBe(1);
    expect(summary.active).toBe(3);
  });
});
