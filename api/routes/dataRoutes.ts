import { Router, Request, Response } from 'express';
import { dataManagementRepository } from '../repositories/DataManagementRepository';
import { dataCleanupService } from '../services/DataCleanupService';
import type { DataRetentionConfig } from '../../shared/types';

const router = Router();

router.get('/data/config', (req: Request, res: Response) => {
  try {
    const config = dataManagementRepository.getRetentionConfig();
    res.json(config);
  } catch (error) {
    console.error('Error getting data config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/data/config', (req: Request, res: Response) => {
  try {
    const configData = req.body as Partial<DataRetentionConfig>;
    const updated = dataManagementRepository.updateRetentionConfig(configData);
    
    if (configData.cleanupSchedule) {
      dataCleanupService.updateSchedule(configData.cleanupSchedule);
    }
    
    res.json(updated);
  } catch (error) {
    console.error('Error updating data config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/data/cleanup', async (req: Request, res: Response) => {
  try {
    const result = await dataCleanupService.runCleanup();
    res.json(result);
  } catch (error) {
    console.error('Error running cleanup:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/data/cleanup/status', (req: Request, res: Response) => {
  try {
    const status = dataManagementRepository.getCurrentCleanupStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting cleanup status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/data/cleanup/history', (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const history = dataManagementRepository.getCleanupHistory(limit);
    res.json(history);
  } catch (error) {
    console.error('Error getting cleanup history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/data/stats', (req: Request, res: Response) => {
  try {
    const stats = dataManagementRepository.getDatabaseStats();
    res.json(stats);
  } catch (error) {
    console.error('Error getting database stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
