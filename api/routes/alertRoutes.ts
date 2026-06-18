import { Router, Request, Response } from 'express';
import { alertRepository } from '../repositories/AlertRepository';
import type { AlertRule } from '../../shared/types';

const router = Router();

router.get('/alerts', (req: Request, res: Response) => {
  try {
    const rules = alertRepository.findAll();
    res.json(rules);
  } catch (error) {
    console.error('Error getting alert rules:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/alerts/:id', (req: Request, res: Response) => {
  try {
    const rule = alertRepository.findById(req.params.id);
    
    if (!rule) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }
    
    res.json(rule);
  } catch (error) {
    console.error('Error getting alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/alerts', (req: Request, res: Response) => {
  try {
    const ruleData = req.body as Omit<AlertRule, 'id' | 'createdAt'>;
    
    if (!ruleData.name || !ruleData.type || ruleData.threshold === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const rule = alertRepository.create(ruleData);
    res.status(201).json(rule);
  } catch (error) {
    console.error('Error creating alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/alerts/:id', (req: Request, res: Response) => {
  try {
    const ruleData = req.body as Partial<AlertRule>;
    const updated = alertRepository.update(req.params.id, ruleData);
    
    if (!updated) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }
    
    res.json(updated);
  } catch (error) {
    console.error('Error updating alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/alerts/:id', (req: Request, res: Response) => {
  try {
    const deleted = alertRepository.delete(req.params.id);
    
    if (!deleted) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/alerts/:id/toggle', (req: Request, res: Response) => {
  try {
    const toggled = alertRepository.toggle(req.params.id);
    
    if (!toggled) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }
    
    res.json(toggled);
  } catch (error) {
    console.error('Error toggling alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/alerts/history', (req: Request, res: Response) => {
  try {
    const ruleId = req.query.ruleId as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    
    const history = alertRepository.getAlertHistory(ruleId, limit);
    res.json(history);
  } catch (error) {
    console.error('Error getting alert history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/alerts/history/:id/resolve', (req: Request, res: Response) => {
  try {
    const resolved = alertRepository.resolveAlert(req.params.id);
    
    if (!resolved) {
      return res.status(404).json({ error: 'Alert not found or already resolved' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error resolving alert:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
