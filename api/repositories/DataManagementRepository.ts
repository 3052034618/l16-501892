import { db, getAllPartitionTables, getDatePartition, ensurePartitionTables } from '../db/database';
import type { DataRetentionConfig, CleanupHistory } from '../../shared/types';

export const dataManagementRepository = {
  getRetentionConfig(): DataRetentionConfig {
    const row = db.prepare('SELECT * FROM data_retention_config WHERE id = ?').get('default') as any;
    return {
      ...row,
      autoCleanup: row.autoCleanup === 1
    };
  },

  updateRetentionConfig(config: Partial<DataRetentionConfig>): DataRetentionConfig {
    const existing = this.getRetentionConfig();
    const updated = { ...existing, ...config };
    
    db.prepare(`
      UPDATE data_retention_config 
      SET retentionDays = ?, partitionInterval = ?, autoCleanup = ?, cleanupSchedule = ?
      WHERE id = ?
    `).run(
      updated.retentionDays,
      updated.partitionInterval,
      updated.autoCleanup ? 1 : 0,
      updated.cleanupSchedule,
      'default'
    );
    
    return this.getRetentionConfig();
  },

  cleanupExpiredData(retentionDays: number): { recordsDeleted: number; partitionsDropped: string[] } {
    const allPartitions = getAllPartitionTables();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    const cutoffPartition = getDatePartition(cutoffDate.getTime());
    
    const partitionsToDrop = allPartitions.filter(p => p < cutoffPartition);
    let totalDeleted = 0;
    const droppedPartitions: string[] = [];
    
    for (const partition of partitionsToDrop) {
      try {
        const tracesTable = `traces_${partition}`;
        const spansTable = `spans_${partition}`;
        
        const countResult = db.prepare(`SELECT COUNT(*) as cnt FROM ${tracesTable}`).get() as { cnt: number };
        totalDeleted += countResult.cnt;
        
        db.exec(`DROP TABLE IF EXISTS ${spansTable}; DROP TABLE IF EXISTS ${tracesTable};`);
        droppedPartitions.push(partition);
      } catch (e) {
        console.error(`Failed to drop partition ${partition}:`, e);
      }
    }
    
    return { recordsDeleted: totalDeleted, partitionsDropped: droppedPartitions };
  },

  startCleanupTask(): CleanupHistory {
    const id = `cleanup_${Date.now()}`;
    const startTime = Date.now();
    
    db.prepare(`
      INSERT INTO cleanup_history (id, startTime, recordsDeleted, status)
      VALUES (?, ?, 0, 'running')
    `).run(id, startTime);
    
    return {
      id,
      startTime,
      recordsDeleted: 0,
      status: 'running'
    };
  },

  completeCleanupTask(id: string, recordsDeleted: number, error?: string): CleanupHistory | null {
    const endTime = Date.now();
    
    db.prepare(`
      UPDATE cleanup_history 
      SET endTime = ?, recordsDeleted = ?, status = ?, message = ?
      WHERE id = ?
    `).run(
      endTime,
      recordsDeleted,
      error ? 'failed' : 'completed',
      error || null,
      id
    );
    
    return this.getCleanupTask(id);
  },

  getCleanupTask(id: string): CleanupHistory | null {
    const row = db.prepare('SELECT * FROM cleanup_history WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      ...row,
      endTime: row.endTime || undefined
    };
  },

  getCleanupHistory(limit: number = 20): CleanupHistory[] {
    const rows = db.prepare(`
      SELECT * FROM cleanup_history ORDER BY startTime DESC LIMIT ?
    `).all(limit) as any[];
    
    return rows.map(row => ({
      ...row,
      endTime: row.endTime || undefined
    }));
  },

  getCurrentCleanupStatus(): CleanupHistory | null {
    const row = db.prepare(`
      SELECT * FROM cleanup_history WHERE status = 'running' ORDER BY startTime DESC LIMIT 1
    `).get() as any;
    
    if (!row) return null;
    return {
      ...row,
      endTime: row.endTime || undefined
    };
  },

  createPartitionIfNotExists(date: Date): void {
    const partition = getDatePartition(date.getTime());
    ensurePartitionTables(partition);
  },

  getDatabaseStats(): {
    totalTraces: number;
    totalSpans: number;
    partitionCount: number;
    oldestPartition: string | null;
    newestPartition: string | null;
  } {
    const partitions = getAllPartitionTables();
    let totalTraces = 0;
    let totalSpans = 0;
    
    for (const partition of partitions) {
      try {
        const traceCount = db.prepare(`SELECT COUNT(*) as cnt FROM traces_${partition}`).get() as { cnt: number };
        const spanCount = db.prepare(`SELECT COUNT(*) as cnt FROM spans_${partition}`).get() as { cnt: number };
        totalTraces += traceCount.cnt;
        totalSpans += spanCount.cnt;
      } catch (e) {
        continue;
      }
    }
    
    return {
      totalTraces,
      totalSpans,
      partitionCount: partitions.length,
      oldestPartition: partitions.length > 0 ? partitions[partitions.length - 1] : null,
      newestPartition: partitions.length > 0 ? partitions[0] : null
    };
  }
};

export default dataManagementRepository;
