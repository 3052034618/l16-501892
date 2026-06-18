import { Router, Request, Response } from 'express';
import { topologyRepository } from '../repositories/TopologyRepository';

const router = Router();

router.get('/topology', (req: Request, res: Response) => {
  try {
    const startTime = req.query.startTime ? parseInt(req.query.startTime as string) : undefined;
    const endTime = req.query.endTime ? parseInt(req.query.endTime as string) : undefined;
    
    const topology = topologyRepository.getTopology(startTime, endTime);
    res.json(topology);
  } catch (error) {
    console.error('Error getting topology:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
