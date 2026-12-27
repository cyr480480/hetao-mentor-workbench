import { describe, expect, it } from 'vitest';
import { buildDailyReport, computeKpiSummary } from '@/domain/report-generator';
import { createNanjingDemoData } from '@/fixtures/nanjing-demo';

describe('KPI 统计与一键日报引擎（report-generator）', () => {
  const today = '2026-12-27';

  it('应准确计算在读人数、SOP 完成度与月度续费缺口', () => {
    const data = createNanjingDemoData(today);
    const kpi = computeKpiSummary(data, today);

    expect(kpi.activeStudents).toBe(33);
    expect(kpi.grayCount).toBe(3);
    expect(kpi.todaySopDone).toBe(2);
    expect(kpi.todaySopTotal).toBe(8);
    expect(kpi.todaySopRate).toBe(25);
    expect(kpi.renewalDone).toBe(5);
    expect(kpi.renewalGap).toBe(7);
    expect(kpi.conversionDone).toBe(2);
  });

  it('应生成简洁群报版与详细复盘版日报，均包含核心真实数据', () => {
    const data = createNanjingDemoData(today);
    const compact = buildDailyReport(data, today, 'compact');
    const detailed = buildDailyReport(data, today, 'detailed');

    expect(compact).toContain('【核桃编程·南京课导日报】2026-12-27（林老师）');
    expect(compact).toContain('SOP 完成 2/8（25%）');
    expect(detailed).toContain('# 核桃编程 · 南京课导复盘日报（2026-12-27）');
    expect(detailed).toContain('## 二、今日重点跟进摘录');
  });
});
