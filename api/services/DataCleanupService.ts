import cron from 'node-cron';
import { dataManagementRepository } from '../repositories/DataManagementRepository';

export const dataCleanupService = {
  start(): void {
    console.log('Starting data cleanup service...');
    
    const config = dataManagementRepository.getRetentionConfig();
    
    if (config.autoCleanup) {
      this.scheduleCleanup(config.cleanupSchedule);
    }
  },

  scheduleCleanup(cronExpression: string): void {
    cron.schedule(cronExpression, () => {
      this.runCleanup();
    });
    
    console.log(`Scheduled data cleanup with cron: ${cronExpression}`);
  },

  async runCleanup(): Promise<{ recordsDeleted: number; partitionsDropped: string[] }> {
    console.log('Running data cleanup...');
    
    const task = dataManagementRepository.startCleanupTask();
    const config = dataManagementRepository.getRetentionConfig();
    
    try {
      const result = dataManagementRepository.cleanupExpiredData(config.retentionDays);
      
      dataManagementRepository.completeCleanupTask(
        task.id,
        result.recordsDeleted
      );
      
      console.log(`Cleanup complete: ${result.recordsDeleted} records deleted, ${result.partitionsDropped.length} partitions dropped`);
      
      return result;
    } catch (e) {
      const error = e as Error;
      dataManagementRepository.completeCleanupTask(
        task.id,
        0,
        error.message
      );
      
      console.error('Cleanup failed:', error);
      throw e;
    }
  },

  updateSchedule(newCronExpression: string): void {
    const config = dataManagementRepository.getRetentionConfig();
    dataManagementRepository.updateRetentionConfig({
      ...config,
      cleanupSchedule: newCronExpression
    });
    
    console.log(`Cleanup schedule updated to: ${newCronExpression}`);
  }
};

export default dataCleanupService;
