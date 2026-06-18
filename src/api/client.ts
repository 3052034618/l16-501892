import type {
  Trace,
  TraceSummary,
  TraceFilterParams,
  PaginatedResponse,
  Span,
  TopologyData,
  MetricData,
  P99TrendPoint,
  AlertRule,
  AlertHistory,
  DataRetentionConfig,
  CleanupHistory
} from '../../shared/types';

const API_BASE = '/api/v1';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  
  return response.json();
}

export const apiClient = {
  traces: {
    list: (params: TraceFilterParams = {}): Promise<PaginatedResponse<TraceSummary>> => {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          query.append(key, String(value));
        }
      });
      return request<PaginatedResponse<TraceSummary>>(`/traces?${query.toString()}`);
    },
    
    get: (traceId: string): Promise<Trace> => {
      return request<Trace>(`/traces/${traceId}`);
    },
    
    spans: (traceId: string): Promise<Span[]> => {
      return request<Span[]>(`/spans?traceId=${traceId}`);
    },
    
    recentErrors: (limit: number = 10): Promise<TraceSummary[]> => {
      return request<TraceSummary[]>(`/errors/recent?limit=${limit}`);
    },
    
    create: (trace: Trace): Promise<{ success: boolean; traceId: string }> => {
      return request<{ success: boolean; traceId: string }>('/traces', {
        method: 'POST',
        body: JSON.stringify(trace)
      });
    }
  },
  
  metrics: {
    get: (startTime?: number, endTime?: number): Promise<MetricData> => {
      const query = new URLSearchParams();
      if (startTime) query.append('startTime', String(startTime));
      if (endTime) query.append('endTime', String(endTime));
      return request<MetricData>(`/metrics?${query.toString()}`);
    },
    
    p99Trend: (startTime?: number, endTime?: number, interval?: number): Promise<P99TrendPoint[]> => {
      const query = new URLSearchParams();
      if (startTime) query.append('startTime', String(startTime));
      if (endTime) query.append('endTime', String(endTime));
      if (interval) query.append('interval', String(interval));
      return request<P99TrendPoint[]>(`/metrics/p99?${query.toString()}`);
    },
    
    services: (): Promise<string[]> => {
      return request<string[]>('/services');
    },
    
    endpoints: (): Promise<string[]> => {
      return request<string[]>('/endpoints');
    }
  },
  
  topology: {
    get: (startTime?: number, endTime?: number): Promise<TopologyData> => {
      const query = new URLSearchParams();
      if (startTime) query.append('startTime', String(startTime));
      if (endTime) query.append('endTime', String(endTime));
      return request<TopologyData>(`/topology?${query.toString()}`);
    }
  },
  
  alerts: {
    list: (): Promise<AlertRule[]> => {
      return request<AlertRule[]>('/alerts');
    },
    
    get: (id: string): Promise<AlertRule> => {
      return request<AlertRule>(`/alerts/${id}`);
    },
    
    create: (rule: Omit<AlertRule, 'id' | 'createdAt'>): Promise<AlertRule> => {
      return request<AlertRule>('/alerts', {
        method: 'POST',
        body: JSON.stringify(rule)
      });
    },
    
    update: (id: string, rule: Partial<AlertRule>): Promise<AlertRule> => {
      return request<AlertRule>(`/alerts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(rule)
      });
    },
    
    delete: (id: string): Promise<{ success: boolean }> => {
      return request<{ success: boolean }>(`/alerts/${id}`, {
        method: 'DELETE'
      });
    },
    
    toggle: (id: string): Promise<AlertRule> => {
      return request<AlertRule>(`/alerts/${id}/toggle`, {
        method: 'POST'
      });
    },
    
    history: (ruleId?: string, limit?: number): Promise<AlertHistory[]> => {
      const query = new URLSearchParams();
      if (ruleId) query.append('ruleId', ruleId);
      if (limit) query.append('limit', String(limit));
      return request<AlertHistory[]>(`/alerts/history?${query.toString()}`);
    },
    
    resolve: (id: string): Promise<{ success: boolean }> => {
      return request<{ success: boolean }>(`/alerts/history/${id}/resolve`, {
        method: 'POST'
      });
    }
  },
  
  data: {
    getConfig: (): Promise<DataRetentionConfig> => {
      return request<DataRetentionConfig>('/data/config');
    },
    
    updateConfig: (config: Partial<DataRetentionConfig>): Promise<DataRetentionConfig> => {
      return request<DataRetentionConfig>('/data/config', {
        method: 'PUT',
        body: JSON.stringify(config)
      });
    },
    
    triggerCleanup: (): Promise<{ recordsDeleted: number; partitionsDropped: string[] }> => {
      return request<{ recordsDeleted: number; partitionsDropped: string[] }>('/data/cleanup', {
        method: 'POST'
      });
    },
    
    getCleanupStatus: (): Promise<CleanupHistory | null> => {
      return request<CleanupHistory | null>('/data/cleanup/status');
    },
    
    getCleanupHistory: (limit?: number): Promise<CleanupHistory[]> => {
      const query = limit ? `?limit=${limit}` : '';
      return request<CleanupHistory[]>(`/data/cleanup/history${query}`);
    },
    
    getStats: (): Promise<{
      totalTraces: number;
      totalSpans: number;
      partitionCount: number;
      oldestPartition: string | null;
      newestPartition: string | null;
    }> => {
      return request('/data/stats');
    }
  }
};

export default apiClient;
