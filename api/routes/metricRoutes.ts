import { Router, Request, Response } from 'express';
import { metricRepository } from '../repositories/MetricRepository';

const router = Router();

router.get('/metrics', (req: Request, res: Response) => {
  try {
    const startTime = req.query.startTime ? parseInt(req.query.startTime as string) : undefined;
    const endTime = req.query.endTime ? parseInt(req.query.endTime as string) : undefined;
    
    const metrics = metricRepository.getMetrics(startTime, endTime);
    res.json(metrics);
  } catch (error) {
    console.error('Error getting metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/metrics/p99', (req: Request, res: Response) => {
  try {
    const now = Date.now();
    const defaultStartTime = now - 24 * 60 * 60 * 1000;
    
    const startTime = req.query.startTime ? parseInt(req.query.startTime as string) : defaultStartTime;
    const endTime = req.query.endTime ? parseInt(req.query.endTime as string) : now;
    const intervalMinutes = req.query.interval ? parseInt(req.query.interval as string) : 5;
    
    const trend = metricRepository.getP99Trend(startTime, endTime, intervalMinutes);
    res.json(trend);
  } catch (error) {
    console.error('Error getting P99 trend:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/services', (req: Request, res: Response) => {
  try {
    const services = metricRepository.getServices();
    res.json(services);
  } catch (error) {
    console.error('Error getting services:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/endpoints', (req: Request, res: Response) => {
  try {
    const endpoints = metricRepository.getEndpoints();
    res.json(endpoints);
  } catch (error) {
    console.error('Error getting endpoints:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
