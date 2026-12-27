import type { WorkbenchData } from '@/domain/types';

/**
 * 持久化接缝（Storage Seam）：
 * 所有读写统一穿过此接口；当前生产环境由 IndexedDB Adapter 满足，
 * 单元测试与极端数据压测由 Memory Adapter 满足；
 * 未来若升级团队多端云同步，只需新增 Cloud/API Adapter。
 */
export interface StorageRepository {
  load(): Promise<WorkbenchData | null>;
  save(data: WorkbenchData): Promise<void>;
  clear(): Promise<void>;
}

export interface SnapshotValidationResult {
  valid: boolean;
  data?: WorkbenchData;
  error?: string;
}

export function validateWorkbenchSnapshot(raw: unknown): SnapshotValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: '快照文件内容无效：不是合法的 JSON 对象' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    return {
      valid: false,
      error: `不支持的快照版本（期望 schemaVersion = 1，实际为 ${String(obj.schemaVersion)}）`,
    };
  }
  if (!Array.isArray(obj.students)) {
    return { valid: false, error: '快照缺少合法的 students 列表' };
  }
  if (!Array.isArray(obj.followUpLogs)) {
    return { valid: false, error: '快照缺少合法的 followUpLogs 列表' };
  }
  if (!Array.isArray(obj.sopTemplates)) {
    return { valid: false, error: '快照缺少合法的 sopTemplates 列表' };
  }
  if (!Array.isArray(obj.scripts) || !Array.isArray(obj.troubleshootCards)) {
    return { valid: false, error: '快照缺少合法的话术或报错速查库数据' };
  }
  if (!obj.tierRules || typeof obj.tierRules !== 'object') {
    return { valid: false, error: '快照缺少合法的分层规则 tierRules' };
  }

  return { valid: true, data: obj as unknown as WorkbenchData };
}
