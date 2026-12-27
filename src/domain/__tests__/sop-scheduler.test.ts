import { describe, expect, it } from 'vitest';
import {
  buildDailySop,
  formatMinutesCountdown,
  getShiftRuntimeStatus,
} from '@/domain/sop-scheduler';
import { createDefaultSopTemplates } from '@/fixtures/nanjing-demo';

describe('SOP 调度与班次引擎（sop-scheduler）', () => {
  it('体验营模板应只生成匹配当前营期 Day 的专项任务，并保留每日通用任务', () => {
    const templates = createDefaultSopTemplates();
    const day3Tasks = buildDailySop(templates, { 'reg-1': '2026-12-27T13:30:00' }, 3);

    expect(day3Tasks.some((t) => t.id === 'camp-d3')).toBe(true);
    expect(day3Tasks.some((t) => t.id === 'camp-d1')).toBe(false);
    expect(day3Tasks.some((t) => t.id === 'camp-every')).toBe(true);

    const reg1 = day3Tasks.find((t) => t.id === 'reg-1');
    expect(reg1?.completed).toBe(true);
  });

  it('南京常规班次在不同时刻应返回准确阶段与日清倒计时', () => {
    const eveningPeak = new Date(2026, 11, 27, 18, 30, 0);
    const status = getShiftRuntimeStatus('regular-13-21', eveningPeak);

    expect(status.currentPhase).toBe('晚高峰答疑');
    expect(status.minutesToClosure).toBe(120);
    expect(formatMinutesCountdown(status.minutesToClosure)).toBe('2 小时 0 分钟');
    expect(status.isBeforeShift).toBe(false);
    expect(status.isAfterShift).toBe(false);
  });
});
