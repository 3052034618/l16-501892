import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Clock,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { TraceSummary, TraceFilterParams } from '../../shared/types';
import { cn } from '@/lib/utils';

const TraceList: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setLoading, loading, services, setServices, endpoints, setEndpoints } = useAppStore();
  
  const [traces, setTraces] = useState<TraceSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1'));
  const [pageSize] = useState(20);
  
  const [filters, setFilters] = useState<TraceFilterParams>({
    serviceName: searchParams.get('serviceName') || undefined,
    httpRoute: searchParams.get('httpRoute') || undefined,
    httpStatusCode: searchParams.get('httpStatusCode') ? parseInt(searchParams.get('httpStatusCode')!) : undefined,
    traceId: searchParams.get('traceId') || undefined,
    status: searchParams.get('status') as 'success' | 'error' || undefined,
    startTime: searchParams.get('startTime') ? parseInt(searchParams.get('startTime')!) : undefined,
    endTime: searchParams.get('endTime') ? parseInt(searchParams.get('endTime')!) : undefined,
    minDuration: searchParams.get('minDuration') ? parseInt(searchParams.get('minDuration')!) : undefined
  });

  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const fetchMetadata = async () => {
      const [servicesData, endpointsData] = await Promise.all([
        apiClient.metrics.services(),
        apiClient.metrics.endpoints()
      ]);
      setServices(servicesData);
      setEndpoints(endpointsData);
    };
    fetchMetadata();
  }, [setServices, setEndpoints]);

  const fetchTraces = useCallback(async () => {
    setLoading('traces', true);
    try {
      const params: TraceFilterParams = {
        ...filters,
        page,
        pageSize
      };
      const response = await apiClient.traces.list(params);
      setTraces(response.data);
      setTotal(response.total);
    } catch (error) {
      console.error('Failed to fetch traces:', error);
    } finally {
      setLoading('traces', false);
    }
  }, [filters, page, pageSize, setLoading]);

  useEffect(() => {
    fetchTraces();
    const interval = setInterval(fetchTraces, 10000);
    return () => clearInterval(interval);
  }, [fetchTraces]);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (filters.serviceName) params.serviceName = filters.serviceName;
    if (filters.httpRoute) params.httpRoute = filters.httpRoute;
    if (filters.httpStatusCode) params.httpStatusCode = String(filters.httpStatusCode);
    if (filters.traceId) params.traceId = filters.traceId;
    if (filters.status) params.status = filters.status;
    if (page > 1) params.page = String(page);
    setSearchParams(params);
  }, [filters, page, setSearchParams]);

  const totalPages = Math.ceil(total / pageSize);

  const formatDuration = (ms: number): string => {
    if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
    if (ms < 1000) return `${ms.toFixed(2)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const updateFilter = (key: keyof TraceFilterParams, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value || undefined }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({});
    setPage(1);
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== undefined && v !== '');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Trace 列表</h2>
          <p className="text-sm text-slate-400 mt-1">共 {total.toLocaleString()} 条调用链</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchTraces}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 rounded-lg transition-colors"
          >
            <RefreshCw className={cn('w-5 h-5', loading.traces && 'animate-spin')} />
          </button>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg transition-colors',
              showFilters || hasActiveFilters
                ? 'bg-sky-500 text-white'
                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            )}
          >
            <Filter className="w-4 h-4" />
            <span>筛选</span>
            {hasActiveFilters && (
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs">
                {Object.values(filters).filter(v => v !== undefined && v !== '').length}
              </span>
            )}
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6 animate-slideDown">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">服务名</label>
              <select
                value={filters.serviceName || ''}
                onChange={(e) => updateFilter('serviceName', e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500"
              >
                <option value="">全部服务</option>
                {services.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">接口路径</label>
              <select
                value={filters.httpRoute || ''}
                onChange={(e) => updateFilter('httpRoute', e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500"
              >
                <option value="">全部接口</option>
                {endpoints.map(e => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">状态码</label>
              <select
                value={filters.httpStatusCode || ''}
                onChange={(e) => updateFilter('httpStatusCode', e.target.value ? parseInt(e.target.value) : undefined)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500"
              >
                <option value="">全部状态</option>
                <option value="200">200 OK</option>
                <option value="201">201 Created</option>
                <option value="400">400 Bad Request</option>
                <option value="401">401 Unauthorized</option>
                <option value="403">403 Forbidden</option>
                <option value="404">404 Not Found</option>
                <option value="500">500 Internal Error</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">调用状态</label>
              <select
                value={filters.status || ''}
                onChange={(e) => updateFilter('status', e.target.value || undefined)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500"
              >
                <option value="">全部状态</option>
                <option value="success">成功</option>
                <option value="error">异常</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Trace ID</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={filters.traceId || ''}
                  onChange={(e) => updateFilter('traceId', e.target.value)}
                  placeholder="输入 Trace ID 搜索"
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-10 pr-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">最小耗时 (ms)</label>
              <input
                type="number"
                value={filters.minDuration || ''}
                onChange={(e) => updateFilter('minDuration', e.target.value ? parseInt(e.target.value) : undefined)}
                placeholder="例如: 100"
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
          
          {hasActiveFilters && (
            <div className="mt-4 flex justify-end">
              <button
                onClick={clearFilters}
                className="text-sm text-slate-400 hover:text-slate-200 transition-colors"
              >
                清除所有筛选条件
              </button>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-700 bg-slate-800/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-800/80">
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">状态</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">Trace ID</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">接口</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">服务</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">耗时</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">Span</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-slate-400">时间</th>
              </tr>
            </thead>
            <tbody>
              {loading.traces ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin opacity-50" />
                    <p>加载中...</p>
                  </td>
                </tr>
              ) : traces.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <GitBranch className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>暂无数据</p>
                  </td>
                </tr>
              ) : (
                traces.map((trace, index) => (
                  <tr
                    key={trace.traceId}
                    onClick={() => navigate(`/traces/${trace.traceId}`)}
                    className={cn(
                      'border-b border-slate-700/50 cursor-pointer transition-colors hover:bg-slate-700/30',
                      index % 2 === 0 ? 'bg-slate-800/20' : 'bg-slate-800/40'
                    )}
                  >
                    <td className="px-4 py-3">
                      {trace.status === 'error' ? (
                        <AlertCircle className="w-5 h-5 text-red-400" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm text-sky-400">
                        {trace.traceId.slice(0, 8)}...
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          'px-2 py-0.5 rounded text-xs font-medium',
                          trace.httpMethod === 'GET' && 'bg-sky-500/20 text-sky-400',
                          trace.httpMethod === 'POST' && 'bg-emerald-500/20 text-emerald-400',
                          trace.httpMethod === 'PUT' && 'bg-amber-500/20 text-amber-400',
                          trace.httpMethod === 'DELETE' && 'bg-red-500/20 text-red-400'
                        )}>
                          {trace.httpMethod}
                        </span>
                        <span className="text-slate-200 text-sm truncate max-w-xs">
                          {trace.httpRoute || trace.rootName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-slate-300 text-sm">{trace.rootServiceName}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-slate-500" />
                        <span className={cn(
                          'text-sm font-medium tabular-nums',
                          trace.duration > 1000 ? 'text-amber-400' : 'text-slate-300'
                        )}>
                          {formatDuration(trace.duration)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-slate-300">{trace.spanCount}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-slate-400">{formatTime(trace.startTime)}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700">
            <span className="text-sm text-slate-400">
              第 {page} / {totalPages} 页，共 {total.toLocaleString()} 条
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TraceList;
