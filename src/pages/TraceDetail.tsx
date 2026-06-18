import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  AlertTriangle,
  GitBranch,
  Server,
  Tag,
  RefreshCw
} from 'lucide-react';
import GanttChart from '@/components/GanttChart';
import SpanDetail from '@/components/SpanDetail';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { Trace, Span } from '../../shared/types';
import { cn } from '@/lib/utils';

const TraceDetail: React.FC = () => {
  const { traceId } = useParams<{ traceId: string }>();
  const navigate = useNavigate();
  const { setLoading, loading } = useAppStore();
  const [trace, setTrace] = useState<Trace | null>(null);
  const [spans, setSpans] = useState<Span[]>([]);
  const [selectedSpan, setSelectedSpan] = useState<Span | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!traceId) return;

    const fetchTrace = async () => {
      setLoading('traceDetail', true);
      setError(null);
      try {
        const [traceData, spansData] = await Promise.all([
          apiClient.traces.get(traceId),
          apiClient.traces.spans(traceId)
        ]);
        setTrace(traceData);
        setSpans(spansData);
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载失败');
      } finally {
        setLoading('traceDetail', false);
      }
    };

    fetchTrace();
  }, [traceId, setLoading]);

  const handleRefresh = async () => {
    if (!traceId) return;
    try {
      const [traceData, spansData] = await Promise.all([
        apiClient.traces.get(traceId),
        apiClient.traces.spans(traceId)
      ]);
      setTrace(traceData);
      setSpans(spansData);
    } catch (err) {
      console.error('Refresh failed:', err);
    }
  };

  const formatDuration = (ms: number): string => {
    if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
    if (ms < 1000) return `${ms.toFixed(2)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const base = date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const ms = Math.floor(timestamp % 1000).toString().padStart(3, '0');
    return `${base}.${ms}`;
  };

  const errorCount = spans.filter(s => s.status.code === 'ERROR').length;
  const serviceCount = new Set(spans.map(s => s.serviceName)).size;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400">
        <AlertTriangle className="w-16 h-16 mb-4 text-red-400" />
        <p className="text-lg mb-2">加载 Trace 失败</p>
        <p className="text-sm mb-4">{error}</p>
        <button
          onClick={() => navigate('/traces')}
          className="px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 transition-colors"
        >
          返回列表
        </button>
      </div>
    );
  }

  if (loading.traceDetail || !trace) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate('/traces')}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-100">Trace 详情</h2>
            <span
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium',
                trace.status === 'error'
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-emerald-500/20 text-emerald-400'
              )}
            >
              {trace.status === 'error' ? '失败' : '成功'}
            </span>
          </div>
          <p className="text-sm text-slate-500 font-mono mt-1">{traceId}</p>
        </div>
        <button
          onClick={handleRefresh}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <RefreshCw className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Clock className="w-4 h-4" />
            <span>总耗时</span>
          </div>
          <p className="text-2xl font-bold text-sky-400">
            {formatDuration(trace.duration)}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <GitBranch className="w-4 h-4" />
            <span>Span 数量</span>
          </div>
          <p className="text-2xl font-bold text-slate-100">{spans.length}</p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Server className="w-4 h-4" />
            <span>涉及服务</span>
          </div>
          <p className="text-2xl font-bold text-amber-400">{serviceCount}</p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <AlertTriangle className="w-4 h-4" />
            <span>错误数量</span>
          </div>
          <p
            className={cn(
              'text-2xl font-bold',
              errorCount > 0 ? 'text-red-400' : 'text-emerald-400'
            )}
          >
            {errorCount}
          </p>
        </div>
      </div>

      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-slate-500">入口服务</span>
            <p className="text-slate-200 mt-1 flex items-center gap-2">
              <Tag className="w-4 h-4 text-sky-400" />
              {trace.rootServiceName}
            </p>
          </div>
          <div>
            <span className="text-slate-500">入口操作</span>
            <p className="text-slate-200 mt-1">{trace.rootName}</p>
          </div>
          <div>
            <span className="text-slate-500">开始时间</span>
            <p className="text-slate-200 mt-1 font-mono text-xs">
              {formatTime(trace.startTime)}
            </p>
          </div>
          <div>
            <span className="text-slate-500">HTTP 状态码</span>
            <p
              className={cn(
                'mt-1 font-mono',
                (trace as any).httpStatusCode >= 400 ? 'text-red-400' : 'text-emerald-400'
              )}
            >
              {(trace as any).httpStatusCode || '-'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className={cn(
          'flex flex-col transition-all duration-300',
          selectedSpan ? 'flex-[2]' : 'flex-1'
        )}>
          <h3 className="text-lg font-semibold text-slate-100 mb-4">调用链甘特图</h3>
          <GanttChart
            spans={spans}
            onSpanClick={setSelectedSpan}
            selectedSpanId={selectedSpan?.spanId}
          />
        </div>

        {selectedSpan && (
          <div className="w-96 ml-6 flex-shrink-0">
            <SpanDetail span={selectedSpan} onClose={() => setSelectedSpan(null)} />
          </div>
        )}
      </div>
    </div>
  );
};

export default TraceDetail;
