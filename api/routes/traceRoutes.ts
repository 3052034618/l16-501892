import { Router, Request, Response } from 'express';
import { traceRepository } from '../repositories/TraceRepository';
import type { Trace, TraceFilterParams } from '../../shared/types';

const router = Router();

router.post('/traces', async (req: Request, res: Response) => {
  try {
    const trace = req.body as Trace;
    
    if (!trace.traceId || !trace.spans || trace.spans.length === 0) {
      return res.status(400).json({ error: 'Invalid trace data' });
    }
    
    await traceRepository.insertTrace(trace, trace.spans);
    
    res.status(201).json({ success: true, traceId: trace.traceId });
  } catch (error) {
    console.error('Error inserting trace:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/traces', (req: Request, res: Response) => {
  try {
    const params: TraceFilterParams = {
      serviceName: req.query.serviceName as string,
      httpRoute: req.query.httpRoute as string,
      httpStatusCode: req.query.httpStatusCode ? parseInt(req.query.httpStatusCode as string) : undefined,
      traceId: req.query.traceId as string,
      startTime: req.query.startTime ? parseInt(req.query.startTime as string) : undefined,
      endTime: req.query.endTime ? parseInt(req.query.endTime as string) : undefined,
      status: req.query.status as 'success' | 'error',
      minDuration: req.query.minDuration ? parseInt(req.query.minDuration as string) : undefined,
      page: req.query.page ? parseInt(req.query.page as string) : 1,
      pageSize: req.query.pageSize ? parseInt(req.query.pageSize as string) : 20
    };
    
    const result = traceRepository.findTraces(params);
    res.json(result);
  } catch (error) {
    console.error('Error querying traces:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/traces/:traceId', (req: Request, res: Response) => {
  try {
    const { traceId } = req.params;
    const trace = traceRepository.findTraceById(traceId);
    
    if (!trace) {
      return res.status(404).json({ error: 'Trace not found' });
    }
    
    res.json(trace);
  } catch (error) {
    console.error('Error getting trace:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/spans', (req: Request, res: Response) => {
  try {
    const { traceId } = req.query;
    
    if (!traceId) {
      return res.status(400).json({ error: 'traceId is required' });
    }
    
    const spans = traceRepository.findSpansByTraceId(traceId as string);
    res.json(spans);
  } catch (error) {
    console.error('Error getting spans:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/errors/recent', (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const errors = traceRepository.getRecentErrorTraces(limit);
    res.json(errors);
  } catch (error) {
    console.error('Error getting recent errors:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
