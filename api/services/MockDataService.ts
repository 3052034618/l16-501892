import type { Span, Trace } from '../../shared/types';
import { traceRepository } from '../repositories/TraceRepository';

const SERVICES = [
  'api-gateway',
  'user-service',
  'order-service',
  'payment-service',
  'inventory-service',
  'notification-service',
  'auth-service',
  'search-service',
  'recommendation-service',
  'analytics-service'
];

const ENDPOINTS = [
  { method: 'GET', path: '/api/users', name: 'getUsers' },
  { method: 'GET', path: '/api/users/:id', name: 'getUserById' },
  { method: 'POST', path: '/api/users', name: 'createUser' },
  { method: 'PUT', path: '/api/users/:id', name: 'updateUser' },
  { method: 'DELETE', path: '/api/users/:id', name: 'deleteUser' },
  { method: 'GET', path: '/api/orders', name: 'getOrders' },
  { method: 'GET', path: '/api/orders/:id', name: 'getOrderById' },
  { method: 'POST', path: '/api/orders', name: 'createOrder' },
  { method: 'POST', path: '/api/payments', name: 'processPayment' },
  { method: 'GET', path: '/api/inventory', name: 'checkInventory' },
  { method: 'POST', path: '/api/notifications', name: 'sendNotification' },
  { method: 'POST', path: '/api/auth/login', name: 'login' },
  { method: 'POST', path: '/api/auth/token', name: 'refreshToken' },
  { method: 'GET', path: '/api/search', name: 'search' },
  { method: 'GET', path: '/api/recommendations', name: 'getRecommendations' },
  { method: 'GET', path: '/api/analytics', name: 'getAnalytics' }
];

function generateId(prefix: string = ''): string {
  return prefix + Math.random().toString(16).slice(2, 18).padStart(16, '0');
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateSpansForTrace(
  traceId: string,
  baseTime: number,
  endpoint: typeof ENDPOINTS[0],
  serviceCallChain: string[]
): Span[] {
  const spans: Span[] = [];
  let currentTime = baseTime;
  const hasError = Math.random() < 0.05;
  const errorSpanIndex = hasError ? randomInt(0, serviceCallChain.length - 1) : -1;
  
  for (let i = 0; i < serviceCallChain.length; i++) {
    const serviceName = serviceCallChain[i];
    const isRoot = i === 0;
    const isError = i === errorSpanIndex;
    
    const duration = isError 
      ? randomInt(500000, 10000000) 
      : randomInt(5000, 500000);
    
    const spanId = generateId();
    const parentSpanId = i > 0 ? spans[i - 1].spanId : undefined;
    
    const attributes: Record<string, any> = {
      'service.name': serviceName,
      'http.method': endpoint.method,
      'http.route': endpoint.path,
      'http.url': `http://localhost${endpoint.path}`,
      'http.scheme': 'http',
      'http.status_code': isError ? 500 : randomChoice([200, 200, 200, 201, 204]),
      'net.peer.ip': `192.168.${randomInt(1, 255)}.${randomInt(1, 255)}`,
      'net.peer.port': randomInt(1000, 65535),
      'user_agent.original': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'db.system': i > 0 ? 'postgresql' : undefined,
      'db.name': i > 0 ? `${serviceName}_db` : undefined,
      'db.statement': i > 0 ? `SELECT * FROM ${serviceName.replace('-service', '')}s WHERE id = $1` : undefined
    };
    
    const events = isError ? [{
      timeUnixNano: currentTime * 1e6 + Math.floor(duration / 2),
      name: 'exception',
      attributes: {
        'exception.type': 'InternalServerError',
        'exception.message': `Database connection timeout in ${serviceName}`,
        'exception.stacktrace': `Error: Database connection timeout\n    at ${serviceName}/src/db/connection.ts:42:15\n    at processTicksAndRejections (node:internal/process/task_queues:96:5)\n    at async ${serviceName}/src/services/DataService.ts:128:22`
      }
    }] : undefined;
    
    const span: Span = {
      traceId,
      spanId,
      parentSpanId,
      name: isRoot ? `${endpoint.method} ${endpoint.path}` : endpoint.name,
      serviceName,
      kind: isRoot ? 'SERVER' : (i === serviceCallChain.length - 1 ? 'CLIENT' : 'INTERNAL'),
      startTimeUnixNano: currentTime * 1e6,
      endTimeUnixNano: (currentTime + duration / 1000) * 1e6,
      status: {
        code: isError ? 'ERROR' : 'OK',
        message: isError ? `Database connection timeout in ${serviceName}` : undefined
      },
      attributes,
      events
    };
    
    spans.push(span);
    currentTime += duration / 1000 + randomInt(1, 10);
  }
  
  return spans;
}

function generateServiceCallChain(): string[] {
  const chain: string[] = ['api-gateway'];
  const availableServices = SERVICES.filter(s => s !== 'api-gateway');
  
  const chainLength = randomInt(2, 5);
  const shuffled = [...availableServices].sort(() => Math.random() - 0.5);
  
  for (let i = 0; i < chainLength && i < shuffled.length; i++) {
    chain.push(shuffled[i]);
  }
  
  return chain;
}

export const mockDataService = {
  generateTrace(timestamp?: number): Trace {
    const traceId = generateId();
    const baseTime = timestamp || Date.now() - randomInt(0, 3600000);
    const endpoint = randomChoice(ENDPOINTS);
    const serviceCallChain = generateServiceCallChain();
    
    const spans = generateSpansForTrace(traceId, baseTime, endpoint, serviceCallChain);
    const errorCount = spans.filter(s => s.status.code === 'ERROR').length;
    const totalDuration = spans.length > 0 
      ? (spans[spans.length - 1].endTimeUnixNano - spans[0].startTimeUnixNano) / 1e6
      : 0;
    
    return {
      traceId,
      rootServiceName: serviceCallChain[0],
      rootName: `${endpoint.method} ${endpoint.path}`,
      startTime: baseTime,
      duration: totalDuration,
      spanCount: spans.length,
      errorCount,
      status: errorCount > 0 ? 'error' : 'success',
      spans
    };
  },

  async generateBatchTraces(count: number = 100): Promise<Trace[]> {
    const traces: Trace[] = [];
    const now = Date.now();
    
    for (let i = 0; i < count; i++) {
      const timestamp = now - randomInt(0, 7 * 24 * 60 * 60 * 1000);
      const trace = this.generateTrace(timestamp);
      traces.push(trace);
      await traceRepository.insertTrace(trace, trace.spans);
    }
    
    return traces;
  },

  async generateRealtimeTrace(): Promise<Trace> {
    const trace = this.generateTrace(Date.now());
    await traceRepository.insertTrace(trace, trace.spans);
    return trace;
  },

  async generateInitialData(): Promise<void> {
    console.log('Generating initial mock data...');
    await this.generateBatchTraces(500);
    console.log('Mock data generation complete!');
  }
};

export default mockDataService;
