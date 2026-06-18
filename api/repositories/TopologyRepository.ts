import { db, getAllPartitionTables } from '../db/database';
import type { TopologyData, TopologyNode, TopologyEdge } from '../../shared/types';

function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil(percentile / 100 * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

export const topologyRepository = {
  getTopology(startTime?: number, endTime?: number): TopologyData {
    const allPartitions = getAllPartitionTables();
    const lookbackDays = 7;
    const defaultStartTime = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;
    
    const partitions = allPartitions.filter(p => {
      const partitionDate = new Date(
        parseInt(p.slice(0, 4)),
        parseInt(p.slice(4, 6)) - 1,
        parseInt(p.slice(6, 8))
      ).getTime();
      const effectiveStart = startTime || defaultStartTime;
      const effectiveEnd = endTime || Date.now();
      return partitionDate >= effectiveStart && partitionDate <= effectiveEnd;
    });
    
    const serviceStats = new Map<string, {
      requestCount: number;
      errorCount: number;
      durations: number[];
    }>();
    
    const edgeStats = new Map<string, {
      source: string;
      target: string;
      callCount: number;
      errorCount: number;
      durations: number[];
    }>();
    
    for (const partition of partitions) {
      const spansTable = `spans_${partition}`;
      
      try {
        const spanRows = db.prepare(`
          SELECT s1.traceId, s1.spanId, s1.parentSpanId, s1.name, s1.serviceName, 
                 s1.kind, s1.startTime, s1.duration, s1.statusCode,
                 s2.serviceName as parentServiceName
          FROM ${spansTable} s1
          LEFT JOIN ${spansTable} s2 ON s1.parentSpanId = s2.spanId
          WHERE s1.kind IN ('SERVER', 'CLIENT')
          ${startTime ? 'AND s1.startTime >= ?' : ''}
          ${endTime ? 'AND s1.startTime <= ?' : ''}
        `).all(
          ...(startTime ? [startTime] : []),
          ...(endTime ? [endTime] : [])
        ) as any[];
        
        for (const span of spanRows) {
          if (!serviceStats.has(span.serviceName)) {
            serviceStats.set(span.serviceName, {
              requestCount: 0,
              errorCount: 0,
              durations: []
            });
          }
          
          const stats = serviceStats.get(span.serviceName)!;
          if (span.kind === 'SERVER') {
            stats.requestCount++;
            stats.durations.push(span.duration);
            if (span.statusCode === 'ERROR') {
              stats.errorCount++;
            }
          }
          
          if (span.parentSpanId && span.parentServiceName && span.parentServiceName !== span.serviceName) {
            const edgeKey = `${span.parentServiceName}->${span.serviceName}`;
            
            if (!edgeStats.has(edgeKey)) {
              edgeStats.set(edgeKey, {
                source: span.parentServiceName,
                target: span.serviceName,
                callCount: 0,
                errorCount: 0,
                durations: []
              });
            }
            
            const edge = edgeStats.get(edgeKey)!;
            edge.callCount++;
            edge.durations.push(span.duration);
            if (span.statusCode === 'ERROR') {
              edge.errorCount++;
            }
          }
        }
      } catch (e) {
        continue;
      }
    }
    
    const nodes: TopologyNode[] = Array.from(serviceStats.entries()).map(([serviceName, stats]) => ({
      id: serviceName,
      serviceName,
      requestCount: stats.requestCount,
      errorCount: stats.errorCount,
      avgLatency: stats.durations.length > 0 
        ? stats.durations.reduce((a, b) => a + b, 0) / stats.durations.length 
        : 0,
      p99Latency: calculatePercentile(stats.durations, 99)
    }));
    
    const edges: TopologyEdge[] = Array.from(edgeStats.values()).map(edge => ({
      id: `${edge.source}->${edge.target}`,
      source: edge.source,
      target: edge.target,
      callCount: edge.callCount,
      avgLatency: edge.durations.length > 0 
        ? edge.durations.reduce((a, b) => a + b, 0) / edge.durations.length 
        : 0,
      errorRate: edge.callCount > 0 ? (edge.errorCount / edge.callCount) * 100 : 0
    }));
    
    return { nodes, edges };
  }
};

export default topologyRepository;
