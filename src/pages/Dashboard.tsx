import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Zap,
  Server,
  ChevronRight,
  GitBranch
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import MetricCard from '@/components/MetricCard';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { MetricData, P99TrendPoint, TraceSummary } from '../../shared/types';
import { cn } from '@/lib/utils';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { setLoading, loading } = useAppStore();
  const [metrics, setMetrics] = useState<MetricData | null>(null);
  const [p99Trend, setP99Trend] = useState<P99TrendPoint[]>([]);
  const [recentErrors, setRecentErrors] = useState<TraceSummary[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading('dashboard', true);
      try {
        const [metricsData, trendData, errorsData] = await Promise.all([
          apiClient.metrics.get(),
          apiClient.metrics.p99Trend(),
          apiClient.traces.recentErrors(5)
        ]);
        setMetrics(metricsData);
        setP99Trend(trendData);
        setRecentErrors(errorsData);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading('dashboard', false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [setLoading]);

  const chartData = React.useMemo(() => {
    if (p99Trend.length === 0) return [];

    const grouped = new Map<number, Record<string, number>>();
    const services = new Set<string>();

    p99Trend.forEach(point => {
      services.add(point.serviceName);
      if (!grouped.has(point.timestamp)) {
        grouped.set(point.timestamp, {});
      }
      grouped.get(point.timestamp)![point.serviceName] = point.p99Latency;
    });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a - b)
      .map(([timestamp, values]) => ({
        timestamp: new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        ...values
      }));
  }, [p99Trend]);

  const serviceColors = [
    '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', 
    '#EC4899', '#06B6D4', '#6366F1', '#84CC16'
  ];

  const services = React.useMemo(() => 
    Array.from(new Set(p99Trend.map(p => p.serviceName))).slice(0, 5),
    [p99Trend]
  );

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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="请求总量"
          value={metrics?.totalRequests.toLocaleString() || 0}
          icon={Zap}
          color="blue"
          trend={{ value: 12.5, isPositive: true }}
          loading={loading.dashboard}
        />
        <MetricCard
          title="错误率"
          value={`${metrics?.errorRate.toFixed(2) || '0.00'}%`}
          icon={AlertTriangle}
          color={metrics && metrics.errorRate > 5 ? 'red' : 'green'}
          trend={{ value: 2.3, isPositive: false }}
          loading={loading.dashboard}
        />
        <MetricCard
          title="平均延迟"
          value={formatDuration(metrics?.avgLatency || 0)}
          icon={Clock}
          color="amber"
          trend={{ value: 5.2, isPositive: false }}
          loading={loading.dashboard}
        />
        <MetricCard
          title="P99 延迟"
          value={formatDuration(metrics?.p99Latency || 0)}
          icon={Activity}
          color="purple"
          trend={{ value: 8.1, isPositive: false }}
          loading={loading.dashboard}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-700 bg-slate-800/50 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-100">P99 延迟趋势</h3>
              <p className="text-sm text-slate-400 mt-1">各服务接口 P99 延迟随时间变化</p>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Server className="w-4 h-4" />
              <span>{metrics?.activeServices || 0} 个活跃服务</span>
            </div>
          </div>
          
          <div className="h-80">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="timestamp" 
                    stroke="#64748B" 
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis 
                    stroke="#64748B" 
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    tickFormatter={(value) => `${value.toFixed(0)}ms`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1E293B',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#F1F5F9'
                    }}
                    formatter={(value: number) => [`${value.toFixed(2)}ms`, 'P99 延迟']}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                    formatter={(value) => <span className="text-slate-300 text-sm">{value}</span>}
                  />
                  {services.map((service, index) => (
                    <Line
                      key={service}
                      type="monotone"
                      dataKey={service}
                      stroke={serviceColors[index % serviceColors.length]}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 6 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500">
                <p>暂无数据</p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-100">最近异常</h3>
              <p className="text-sm text-slate-400 mt-1">最新的错误调用链</p>
            </div>
            <button
              onClick={() => navigate('/traces?status=error')}
              className="text-sm text-sky-400 hover:text-sky-300 flex items-center gap-1 transition-colors"
            >
              查看全部 <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {recentErrors.length > 0 ? (
              recentErrors.map((trace) => (
                <button
                  key={trace.traceId}
                  onClick={() => navigate(`/traces/${trace.traceId}`)}
                  className={cn(
                    'w-full p-4 rounded-lg border transition-all text-left',
                    'border-red-500/30 bg-red-500/10 hover:bg-red-500/20 hover:border-red-500/50'
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                      <span className="text-sm font-medium text-red-400">
                        {trace.httpStatusCode || 'ERROR'}
                      </span>
                    </div>
                    <GitBranch className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  </div>
                  <p className="text-sm text-slate-200 font-medium truncate mb-1">
                    {trace.httpMethod} {trace.httpRoute || trace.rootName}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{trace.rootServiceName}</span>
                    <span>•</span>
                    <span>{formatDuration(trace.duration)}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    {formatTime(trace.startTime)}
                  </p>
                </button>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Activity className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>暂无异常数据</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
