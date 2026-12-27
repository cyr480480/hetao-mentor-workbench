import type { WorkbenchData } from '@/domain/types';
import type { StorageRepository } from '@/storage/repository';

export class MemoryStorageAdapter implements StorageRepository {
  private snapshot: WorkbenchData | null;

  constructor(initial: WorkbenchData | null = null) {
    this.snapshot = initial ? structuredClone(initial) : null;
  }

  async load(): Promise<WorkbenchData | null> {
    return this.snapshot ? structuredClone(this.snapshot) : null;
  }

  async save(data: WorkbenchData): Promise<void> {
    this.snapshot = structuredClone(data);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}
