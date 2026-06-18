import { db, getDatePartition, ensurePartitionTables, getAllPartitionTables } from '../db/database';
import type { Span, Trace, TraceSummary, TraceFilterParams, PaginatedResponse } from '../../shared/types';

function getRelevantPartitions(startTime?: number, endTime?: number): string[] {
  const allPartitions = getAllPartitionTables();
  
  if (!startTime && !endTime) {
    return allPartitions.slice(0, 7);
  }
  
  const startPartition = startTime ? getDatePartition(startTime) : allPartitions[allPartitions.length - 1];
  const endPartition = endTime ? getDatePartition(endTime) : allPartitions[0];
  
  return allPartitions.filter(p => p >= startPartition && p <= endPartition);
}

export const traceRepository = {
  async insertTrace(trace: Trace, spans: Span[]): Promise<void> {
    const partition = getDatePartition(trace.startTime);
    ensurePartitionTables(partition);
    
    const tracesTable = `traces_${partition}`;
    const spansTable = `spans_${partition}`;
    
    const httpAttributes = spans[0]?.attributes || {};
    const httpMethod = httpAttributes['http.method'] || httpAttributes['http.request.method'];
    const httpRoute = httpAttributes['http.route'] || httpAttributes['url.path'];
    const httpStatusCode = httpAttributes['http.status_code'] || httpAttributes['http.response.status_code'];
    
    const insertTraceStmt = db.prepare(`
      INSERT OR REPLACE INTO ${tracesTable} 
      (traceId, rootServiceName, rootName, startTime, duration, spanCount, errorCount, status, httpMethod, httpRoute, httpStatusCode, datePartition)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertSpanStmt = db.prepare(`
      INSERT OR REPLACE INTO ${spansTable}
      (spanId, traceId, parentSpanId, name, serviceName, kind, startTime, duration, statusCode, statusMessage, attributes, events, datePartition)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const tx = db.transaction(() => {
      insertTraceStmt.run(
        trace.traceId,
        trace.rootServiceName,
        trace.rootName,
        trace.startTime,
        trace.duration,
        trace.spanCount,
        trace.errorCount,
        trace.status,
        httpMethod,
        httpRoute,
        httpStatusCode,
        partition
      );
      
      for (const span of spans) {
        insertSpanStmt.run(
          span.spanId,
          span.traceId,
          span.parentSpanId || null,
          span.name,
          span.serviceName,
          span.kind,
          span.startTimeUnixNano / 1e6,
          (span.endTimeUnixNano - span.startTimeUnixNano) / 1e6,
          span.status.code,
          span.status.message || null,
          JSON.stringify(span.attributes),
          span.events ? JSON.stringify(span.events) : null,
          partition
        );
      }
    });
    
    tx();
  },

  findTraceById(traceId: string): Trace | null {
    const allPartitions = getAllPartitionTables();
    
    for (const partition of allPartitions) {
      const tracesTable = `traces_${partition}`;
      const spansTable = `spans_${partition}`;
      
      const traceRow = db.prepare(`SELECT * FROM ${tracesTable} WHERE traceId = ?`).get(traceId) as any;
      
      if (traceRow) {
        const spanRows = db.prepare(`SELECT * FROM ${spansTable} WHERE traceId = ? ORDER BY startTime ASC`).all(traceId) as any[];
        
        const spans: Span[] = spanRows.map(row => ({
          traceId: row.traceId,
          spanId: row.spanId,
          parentSpanId: row.parentSpanId || undefined,
          name: row.name,
          serviceName: row.serviceName,
          kind: row.kind as Span['kind'],
          startTimeUnixNano: Math.round(row.startTime * 1e6),
          endTimeUnixNano: Math.round((row.startTime + row.duration) * 1e6),
          status: {
            code: row.statusCode as Span['status']['code'],
            message: row.statusMessage || undefined
          },
          attributes: row.attributes ? JSON.parse(row.attributes) : {},
          events: row.events ? JSON.parse(row.events) : undefined
        }));
        
        return {
          traceId: traceRow.traceId,
          rootServiceName: traceRow.rootServiceName,
          rootName: traceRow.rootName,
          startTime: traceRow.startTime,
          duration: traceRow.duration,
          spanCount: traceRow.spanCount,
          errorCount: traceRow.errorCount,
          status: traceRow.status,
          spans
        };
      }
    }
    
    return null;
  },

  findTraces(params: TraceFilterParams): PaginatedResponse<TraceSummary> {
    const page = params.page || 1;
    const pageSize = params.pageSize || 20;
    const partitions = getRelevantPartitions(params.startTime, params.endTime);
    
    const conditions: string[] = [];
    const values: any[] = [];
    
    if (params.serviceName) {
      conditions.push('rootServiceName = ?');
      values.push(params.serviceName);
    }
    
    if (params.httpRoute) {
      conditions.push('httpRoute LIKE ?');
      values.push(`%${params.httpRoute}%`);
    }
    
    if (params.httpStatusCode) {
      conditions.push('httpStatusCode = ?');
      values.push(params.httpStatusCode);
    }
    
    if (params.traceId) {
      conditions.push('traceId LIKE ?');
      values.push(`%${params.traceId}%`);
    }
    
    if (params.startTime) {
      conditions.push('startTime >= ?');
      values.push(params.startTime);
    }
    
    if (params.endTime) {
      conditions.push('startTime <= ?');
      values.push(params.endTime);
    }
    
    if (params.status) {
      conditions.push('status = ?');
      values.push(params.status);
    }
    
    if (params.minDuration) {
      conditions.push('duration >= ?');
      values.push(params.minDuration);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    let allResults: any[] = [];
    let total = 0;
    
    for (const partition of partitions) {
      const table = `traces_${partition}`;
      
      try {
        const countResult = db.prepare(`SELECT COUNT(*) as cnt FROM ${table} ${whereClause}`).get(...values) as { cnt: number };
        total += countResult.cnt;
        
        const results = db.prepare(`
          SELECT * FROM ${table} ${whereClause} ORDER BY startTime DESC`).all(...values) as any[];
        allResults = allResults.concat(results);
      } catch (e) {
        continue;
      }
    }
    
    allResults.sort((a, b) => b.startTime - a.startTime);
    
    const start = (page - 1) * pageSize;
    const paginatedResults = allResults.slice(start, start + pageSize);
    
    const data: TraceSummary[] = paginatedResults.map(row => ({
      traceId: row.traceId,
      rootServiceName: row.rootServiceName,
      rootName: row.rootName,
      startTime: row.startTime,
      duration: row.duration,
      spanCount: row.spanCount,
      errorCount: row.errorCount,
      status: row.status,
      httpMethod: row.httpMethod,
      httpRoute: row.httpRoute,
      httpStatusCode: row.httpStatusCode
    }));
    
    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    };
  },

  findSpansByTraceId(traceId: string): Span[] {
    const allPartitions = getAllPartitionTables();
    
    for (const partition of allPartitions) {
      const spansTable = `spans_${partition}`;
      
      try {
        const spanRows = db.prepare(`SELECT * FROM ${spansTable} WHERE traceId = ? ORDER BY startTime ASC`).all(traceId) as any[];
        
        if (spanRows.length > 0) {
          return spanRows.map(row => ({
            traceId: row.traceId,
            spanId: row.spanId,
            parentSpanId: row.parentSpanId || undefined,
            name: row.name,
            serviceName: row.serviceName,
            kind: row.kind as Span['kind'],
            startTimeUnixNano: Math.round(row.startTime * 1e6),
            endTimeUnixNano: Math.round((row.startTime + row.duration) * 1e6),
            status: {
              code: row.statusCode as Span['status']['code'],
              message: row.statusMessage || undefined
            },
            attributes: row.attributes ? JSON.parse(row.attributes) : {},
            events: row.events ? JSON.parse(row.events) : undefined
          }));
        }
      } catch (e) {
        continue;
      }
    }
    
    return [];
  },

  getRecentErrorTraces(limit: number = 10): TraceSummary[] {
    const allPartitions = getAllPartitionTables();
    const results: any[] = [];
    
    for (const partition of allPartitions.slice(0, 3)) {
      const table = `traces_${partition}`;
      
      try {
        const rows = db.prepare(`
          SELECT * FROM ${table} WHERE status = 'error' ORDER BY startTime DESC LIMIT ?`).all(limit) as any[];
        results.push(...rows);
      } catch (e) {
        continue;
      }
    }
    
    return results.slice(0, limit).map(row => ({
      traceId: row.traceId,
      rootServiceName: row.rootServiceName,
      rootName: row.rootName,
      startTime: row.startTime,
      duration: row.duration,
      spanCount: row.spanCount,
      errorCount: row.errorCount,
      status: row.status,
      httpMethod: row.httpMethod,
      httpRoute: row.httpRoute,
      httpStatusCode: row.httpStatusCode
    }));
  }
};

export default traceRepository;
