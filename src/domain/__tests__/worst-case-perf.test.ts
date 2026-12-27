import { describe, expect, it } from 'vitest';
import { rankStudentsWithRisk, summarizeRiskCounts } from '@/domain/risk-engine';
import { createWorstCaseData } from '@/fixtures/worst-case';
import { MemoryStorageAdapter } from '@/storage/memory-adapter';

describe('极端数据压测与存储接缝契约（worst-case & storage seam）', () => {
  const today = '2026-12-27';

  it('650 名极端压测学员的风险分层与排序应在 100ms 内完成且统计一致', () => {
    const data = createWorstCaseData(today);
    expect(data.students).toHaveLength(650);

    const start = performance.now();
    const ranked = rankStudentsWithRisk(data.students, data.tierRules, today);
    const summary = summarizeRiskCounts(ranked, today, data.tierRules);
    const elapsedMs = performance.now() - start;

    expect(ranked).toHaveLength(650);
    expect(summary.red + summary.yellow + summary.green + summary.gray).toBe(650);
    expect(summary.red).toBeGreaterThan(20);
    expect(elapsedMs).toBeLessThan(100);
  });

  it('StorageRepository 内存适配器应完整支持 save / load / clear 持久化契约', async () => {
    const repo = new MemoryStorageAdapter();
    expect(await repo.load()).toBeNull();

    const data = createWorstCaseData(today);
    await repo.save(data);

    const loaded = await repo.load();
    expect(loaded?.students).toHaveLength(650);
    expect(loaded?.schemaVersion).toBe(1);

    await repo.clear();
    expect(await repo.load()).toBeNull();
  });
});
