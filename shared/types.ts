export interface SpanEvent {
  timeUnixNano: number;
  name: string;
  attributes: Record<string, any>;
}

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  serviceName: string;
  kind: 'SERVER' | 'CLIENT' | 'PRODUCER' | 'CONSUMER' | 'INTERNAL';
  startTimeUnixNano: number;
  endTimeUnixNano: number;
  status: {
    code: 'OK' | 'ERROR' | 'UNSET';
    message?: string;
  };
  attributes: Record<string, any>;
  events?: SpanEvent[];
}

export interface Trace {
  traceId: string;
  rootServiceName: string;
  rootName: string;
  startTime: number;
  duration: number;
  spanCount: number;
  errorCount: number;
  status: 'success' | 'error';
  spans: Span[];
}

export interface TraceSummary {
  traceId: string;
  rootServiceName: string;
  rootName: string;
  startTime: number;
  duration: number;
  spanCount: number;
  errorCount: number;
  status: 'success' | 'error';
  httpMethod?: string;
  httpRoute?: string;
  httpStatusCode?: number;
}

export interface TopologyNode {
  id: string;
  serviceName: string;
  requestCount: number;
  errorCount: number;
  avgLatency: number;
  p99Latency: number;
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  callCount: number;
  avgLatency: number;
  errorRate: number;
}

export interface TopologyData {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

export interface MetricData {
  totalRequests: number;
  errorRate: number;
  avgLatency: number;
  p99Latency: number;
  activeServices: number;
}

export interface P99TrendPoint {
  timestamp: number;
  serviceName: string;
  p99Latency: number;
  requestCount: number;
}

export interface AlertRule {
  id: string;
  name: string;
  type: 'error_rate' | 'latency_p99' | 'latency_avg';
  serviceName?: string;
  threshold: number;
  duration: number;
  operator: 'gt' | 'lt' | 'gte' | 'lte';
  enabled: boolean;
  notificationType: 'email' | 'webhook';
  notificationTarget: string;
  createdAt: number;
}

export interface AlertHistory {
  id: string;
  ruleId: string;
  ruleName: string;
  triggeredAt: number;
  currentValue: number;
  threshold: number;
  message: string;
  status: 'firing' | 'resolved';
}

export interface DataRetentionConfig {
  id: string;
  retentionDays: number;
  partitionInterval: 'day' | 'hour';
  autoCleanup: boolean;
  cleanupSchedule: string;
}

export interface CleanupHistory {
  id: string;
  startTime: number;
  endTime?: number;
  recordsDeleted: number;
  status: 'running' | 'completed' | 'failed';
  message?: string;
}

export interface TraceFilterParams {
  serviceName?: string;
  httpRoute?: string;
  httpStatusCode?: number;
  traceId?: string;
  startTime?: number;
  endTime?: number;
  status?: 'success' | 'error';
  minDuration?: number;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
