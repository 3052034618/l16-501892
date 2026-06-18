import { db, getAllPartitionTables } from '../db/database';
import type { MetricData, P99TrendPoint } from '../../shared/types';

function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil(percentile / 100 * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

export const metricRepository = {
  getMetrics(startTime?: number, endTime?: number): MetricData {
    const allPartitions = getAllPartitionTables();
    const partitions = startTime || endTime 
      ? allPartitions.filter(p => {
          const partitionDate = new Date(
            parseInt(p.slice(0, 4)),
            parseInt(p.slice(4, 6)) - 1,
            parseInt(p.slice(6, 8))
          ).getTime();
          const start = startTime || partitionDate;
          const end = endTime || Date.now();
          return partitionDate >= start && partitionDate <= end;
        })
      : allPartitions.slice(0, 7);
    
    let totalRequests = 0;
    let totalErrors = 0;
    const durations: number[] = [];
    const services = new Set<string>();
    
    for (const partition of partitions) {
      const table = `traces_${partition}`;
      
      try {
        const rows = db.prepare(`
          SELECT rootServiceName, duration, status FROM ${table}
          ${startTime || endTime ? 'WHERE 1=1' : ''}
          ${startTime ? 'AND startTime >= ?' : ''}
          ${endTime ? 'AND startTime <= ?' : ''}
        `).all(
          ...(startTime ? [startTime] : []),
          ...(endTime ? [endTime] : [])
        ) as any[];
        
        for (const row of rows) {
          totalRequests++;
          if (row.status === 'error') totalErrors++;
          durations.push(row.duration);
          services.add(row.rootServiceName);
        }
      } catch (e) {
        continue;
      }
    }
    
    const avgLatency = durations.length > 0 
      ? durations.reduce((a, b) => a + b, 0) / durations.length 
      : 0;
    
    const p99Latency = calculatePercentile(durations, 99);
    const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;
    
    return {
      totalRequests,
      errorRate,
      avgLatency,
      p99Latency,
      activeServices: services.size
    };
  },

  getP99Trend(startTime: number, endTime: number, intervalMinutes: number = 5): P99TrendPoint[] {
    const allPartitions = getAllPartitionTables();
    const result: P99TrendPoint[] = [];
    
    const partitions = allPartitions.filter(p => {
      const partitionDate = new Date(
        parseInt(p.slice(0, 4)),
        parseInt(p.slice(4, 6)) - 1,
        parseInt(p.slice(6, 8))
      ).getTime();
      return partitionDate >= startTime && partitionDate <= endTime;
    });
    
    const intervalMs = intervalMinutes * 60 * 1000;
    const buckets = new Map<number, Map<string, number[]>>();
    
    for (const partition of partitions) {
      const spansTable = `spans_${partition}`;
      
      try {
        const rows = db.prepare(`
          SELECT serviceName, startTime, duration FROM ${spansTable}
          WHERE kind = 'SERVER' AND startTime >= ? AND startTime <= ?
          ORDER BY startTime ASC
        `).all(startTime, endTime) as any[];
        
        for (const row of rows) {
          const bucketStart = Math.floor(row.startTime / intervalMs) * intervalMs;
          if (!buckets.has(bucketStart)) {
            buckets.set(bucketStart, new Map());
          }
          const serviceBuckets = buckets.get(bucketStart)!;
          if (!serviceBuckets.has(row.serviceName)) {
            serviceBuckets.set(row.serviceName, []);
          }
          serviceBuckets.get(row.serviceName)!.push(row.duration);
        }
      } catch (e) {
        continue;
      }
    }
    
    for (const [timestamp, serviceBuckets] of buckets) {
      for (const [serviceName, durations] of serviceBuckets) {
        result.push({
          timestamp,
          serviceName,
          p99Latency: calculatePercentile(durations, 99),
          requestCount: durations.length
        });
      }
    }
    
    return result.sort((a, b) => a.timestamp - b.timestamp);
  },

  getServices(): string[] {
    const allPartitions = getAllPartitionTables();
    const services = new Set<string>();
    
    for (const partition of allPartitions.slice(0, 7)) {
      const table = `traces_${partition}`;
      
      try {
        const rows = db.prepare(`SELECT DISTINCT rootServiceName FROM ${table}`).all() as { rootServiceName: string }[];
        rows.forEach(r => services.add(r.rootServiceName));
      } catch (e) {
        continue;
      }
    }
    
    return Array.from(services).sort();
  },

  getEndpoints(): string[] {
    const allPartitions = getAllPartitionTables();
    const endpoints = new Set<string>();
    
    for (const partition of allPartitions.slice(0, 7)) {
      const table = `traces_${partition}`;
      
      try {
        const rows = db.prepare(`SELECT DISTINCT httpRoute FROM ${table} WHERE httpRoute IS NOT NULL`).all() as { httpRoute: string }[];
        rows.forEach(r => r.httpRoute && endpoints.add(r.httpRoute));
      } catch (e) {
        continue;
      }
    }
    
    return Array.from(endpoints).sort();
  }
};

export default metricRepository;
