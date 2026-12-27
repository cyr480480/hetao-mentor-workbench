import { openDB, type IDBPDatabase } from 'idb';
import type { WorkbenchData } from '@/domain/types';
import {
  validateWorkbenchSnapshot,
  type StorageRepository,
} from '@/storage/repository';

const DB_NAME = 'hetao-mentor-workbench-nj';
const DB_VERSION = 1;
const STORE_NAME = 'workbench';
const STATE_KEY = 'primary-state';
const LS_FALLBACK_KEY = 'hetao-mentor:workbench-fallback-v1';

async function getDb(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

/**
 * 生产持久化 Adapter：优先使用 IndexedDB（支持数千条跟进与 600+ 学员无 5MB 上限），
 * 在某些受限 file:// 或隐私浏览环境下自动降级到 LocalStorage，确保单文件离线打开也可用。
 */
export class IndexedDbStorageAdapter implements StorageRepository {
  async load(): Promise<WorkbenchData | null> {
    try {
      const db = await getDb();
      const raw = await db.get(STORE_NAME, STATE_KEY);
      if (raw) {
        const checked = validateWorkbenchSnapshot(raw);
        if (checked.valid && checked.data) {
          return checked.data;
        }
      }
    } catch {
      // 降级尝试读取 localStorage
    }

    try {
      const text = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (!text) return null;
      const parsed = JSON.parse(text);
      const checked = validateWorkbenchSnapshot(parsed);
      return checked.valid && checked.data ? checked.data : null;
    } catch {
      return null;
    }
  }

  async save(data: WorkbenchData): Promise<void> {
    try {
      const db = await getDb();
      await db.put(STORE_NAME, data, STATE_KEY);
      return;
    } catch {
      // 降级写入 localStorage
    }

    try {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
    } catch {
      // 极端无权限环境静默忽略，由界面提示导出 JSON 快照
    }
  }

  async clear(): Promise<void> {
    try {
      const db = await getDb();
      await db.delete(STORE_NAME, STATE_KEY);
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(LS_FALLBACK_KEY);
    } catch {
      // ignore
    }
  }
}
