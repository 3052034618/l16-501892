import React, { useEffect, useState } from 'react';
import {
  Database,
  HardDrive,
  Trash2,
  Clock,
  RefreshCw,
  Play,
  CheckCircle,
  AlertCircle,
  Settings,
  Calendar,
  Activity,
  ChevronDown,
  ChevronUp,
  Save
} from 'lucide-react';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { DataRetentionConfig, CleanupHistory } from '../../shared/types';
import { cn } from '@/lib/utils';

const DataManagement: React.FC = () => {
  const { setLoading, loading } = useAppStore();
  const [config, setConfig] = useState<DataRetentionConfig | null>(null);
  const [editConfig, setEditConfig] = useState<DataRetentionConfig | null>(null);
  const [stats, setStats] = useState<{
    totalTraces: number;
    totalSpans: number;
    partitionCount: number;
    oldestPartition: string | null;
    newestPartition: string | null;
  } | null>(null);
  const [cleanupStatus, setCleanupStatus] = useState<CleanupHistory | null>(null);
  const [cleanupHistory, setCleanupHistory] = useState<CleanupHistory[]>([]);
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading('data', true);
      try {
        const [configData, statsData, statusData, historyData] = await Promise.all([
          apiClient.data.getConfig(),
          apiClient.data.getStats(),
          apiClient.data.getCleanupStatus(),
          apiClient.data.getCleanupHistory(20)
        ]);
        setConfig(configData);
        setEditConfig(configData);
        setStats(statsData);
        setCleanupStatus(statusData);
        setCleanupHistory(historyData);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading('data', false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [setLoading]);

  const handleSaveConfig = async () => {
    if (!editConfig) return;
    try {
      const updated = await apiClient.data.updateConfig(editConfig);
      setConfig(updated);
      setEditConfig(updated);
      setShowConfigForm(false);
    } catch (error) {
      console.error('Failed to update config:', error);
    }
  };

  const handleTriggerCleanup = async () => {
    if (!confirm('确定要立即执行数据清理吗？这将删除超出保留期限的数据。')) return;
    try {
      await apiClient.data.triggerCleanup();
      const [statusData, historyData, statsData] = await Promise.all([
        apiClient.data.getCleanupStatus(),
        apiClient.data.getCleanupHistory(20),
        apiClient.data.getStats()
      ]);
      setCleanupStatus(statusData);
      setCleanupHistory(historyData);
      setStats(statsData);
    } catch (error) {
      console.error('Failed to trigger cleanup:', error);
    }
  };

  const handleRefresh = async () => {
    try {
      const [configData, statsData, statusData, historyData] = await Promise.all([
        apiClient.data.getConfig(),
        apiClient.data.getStats(),
        apiClient.data.getCleanupStatus(),
        apiClient.data.getCleanupHistory(20)
      ]);
      setConfig(configData);
      setStats(statsData);
      setCleanupStatus(statusData);
      setCleanupHistory(historyData);
    } catch (error) {
      console.error('Refresh failed:', error);
    }
  };

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  };

  const estimatedSize = stats ? (stats.totalSpans * 500) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100">数据管理</h2>
          <p className="text-sm text-slate-400 mt-1">配置数据保留策略和自动清理</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <RefreshCw className={cn(
              'w-5 h-5 text-slate-400',
              loading.data && 'animate-spin'
            )} />
          </button>
          <button
            onClick={handleTriggerCleanup}
            disabled={cleanupStatus?.status === 'running'}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg transition-colors',
              cleanupStatus?.status === 'running'
                ? 'bg-slate-600 text-slate-400 cursor-not-allowed'
                : 'bg-red-500 text-white hover:bg-red-600'
            )}
          >
            {cleanupStatus?.status === 'running' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>清理中...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>立即清理</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Activity className="w-4 h-4" />
            <span>Trace 总数</span>
          </div>
          <p className="text-2xl font-bold text-sky-400">
            {stats?.totalTraces.toLocaleString() || 0}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Database className="w-4 h-4" />
            <span>Span 总数</span>
          </div>
          <p className="text-2xl font-bold text-emerald-400">
            {stats?.totalSpans.toLocaleString() || 0}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <HardDrive className="w-4 h-4" />
            <span>分区数量</span>
          </div>
          <p className="text-2xl font-bold text-amber-400">
            {stats?.partitionCount || 0}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <HardDrive className="w-4 h-4" />
            <span>预估存储</span>
          </div>
          <p className="text-2xl font-bold text-purple-400">
            {formatBytes(estimatedSize)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-700 bg-slate-800/50">
          <div className="p-6 border-b border-slate-700 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-100">数据保留配置</h3>
              <p className="text-sm text-slate-400 mt-1">配置 Trace 数据的保留策略</p>
            </div>
            <button
              onClick={() => {
                setShowConfigForm(!showConfigForm);
                if (config) setEditConfig(config);
              }}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Settings className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          {showConfigForm && editConfig ? (
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  数据保留天数
                </label>
                <input
                  type="number"
                  value={editConfig.retentionDays}
                  onChange={(e) => setEditConfig({ ...editConfig, retentionDays: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  min="1"
                  max="365"
                />
                <p className="text-xs text-slate-500 mt-1">Trace 数据将在 {editConfig.retentionDays} 天后自动清理</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  分区间隔
                </label>
                <select
                  value={editConfig.partitionInterval}
                  onChange={(e) => setEditConfig({ ...editConfig, partitionInterval: e.target.value as 'day' | 'hour' })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                >
                  <option value="day">按天分区</option>
                  <option value="hour">按小时分区</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                <div>
                  <p className="font-medium text-slate-200">自动清理</p>
                  <p className="text-sm text-slate-500">定时清理超出保留期限的数据</p>
                </div>
                <button
                  onClick={() => setEditConfig({ ...editConfig, autoCleanup: !editConfig.autoCleanup })}
                  className={cn(
                    'relative w-12 h-6 rounded-full transition-colors',
                    editConfig.autoCleanup ? 'bg-sky-500' : 'bg-slate-600'
                  )}
                >
                  <div
                    className={cn(
                      'absolute top-1 w-4 h-4 bg-white rounded-full transition-transform',
                      editConfig.autoCleanup ? 'translate-x-7' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>

              {editConfig.autoCleanup && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    清理调度 (Cron 表达式)
                  </label>
                  <input
                    type="text"
                    value={editConfig.cleanupSchedule}
                    onChange={(e) => setEditConfig({ ...editConfig, cleanupSchedule: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                    placeholder="0 0 * * *"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    {editConfig.cleanupSchedule === '0 0 * * *' && '每天凌晨 00:00 执行'}
                    {editConfig.cleanupSchedule === '0 * * * *' && '每小时整点执行'}
                    {editConfig.cleanupSchedule === '*/5 * * * *' && '每 5 分钟执行'}
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowConfigForm(false);
                    if (config) setEditConfig(config);
                  }}
                  className="flex-1 px-4 py-2.5 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSaveConfig}
                  className="flex-1 px-4 py-2.5 bg-sky-500 text-white rounded-lg hover:bg-sky-600 transition-colors flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  保存配置
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-sky-500/20 rounded-lg">
                    <Calendar className="w-5 h-5 text-sky-400" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">保留期限</p>
                    <p className="text-lg font-semibold text-slate-100">
                      {config?.retentionDays || 7} 天
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 rounded-lg">
                    <Database className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">分区间隔</p>
                    <p className="text-lg font-semibold text-slate-100">
                      {config?.partitionInterval === 'day' ? '按天分区' : '按小时分区'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    'p-2 rounded-lg',
                    config?.autoCleanup ? 'bg-emerald-500/20' : 'bg-slate-600/50'
                  )}>
                    <Clock className={cn(
                      'w-5 h-5',
                      config?.autoCleanup ? 'text-emerald-400' : 'text-slate-500'
                    )} />
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">自动清理</p>
                    <p className="text-lg font-semibold text-slate-100">
                      {config?.autoCleanup ? '已启用' : '已禁用'}
                    </p>
                  </div>
                </div>
                <div className={cn(
                  'px-3 py-1 rounded-full text-sm',
                  config?.autoCleanup
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-slate-600/50 text-slate-500'
                )}>
                  {config?.autoCleanup ? '运行中' : '已停止'}
                </div>
              </div>

              {config?.autoCleanup && (
                <div className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-500/20 rounded-lg">
                      <Settings className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-400">调度表达式</p>
                      <p className="text-lg font-semibold text-slate-100 font-mono">
                        {config.cleanupSchedule}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {stats && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-700">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">最早分区</p>
                    <p className="text-sm text-slate-300 font-mono">
                      {stats.oldestPartition || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">最新分区</p>
                    <p className="text-sm text-slate-300 font-mono">
                      {stats.newestPartition || '-'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-800/50">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-semibold text-slate-100">清理状态</h3>
            <p className="text-sm text-slate-400 mt-1">最近的清理任务执行情况</p>
          </div>

          {cleanupStatus && cleanupStatus.status === 'running' ? (
            <div className="p-6">
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                <div className="flex items-center gap-3 mb-3">
                  <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
                  <div>
                    <p className="font-medium text-amber-400">清理进行中</p>
                    <p className="text-sm text-slate-400">正在清理过期数据...</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Clock className="w-4 h-4" />
                  <span>开始时间: {formatTime(cleanupStatus.startTime)}</span>
                </div>
              </div>
            </div>
          ) : cleanupStatus && cleanupStatus.status === 'completed' ? (
            <div className="p-6">
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                <div className="flex items-center gap-3 mb-3">
                  <CheckCircle className="w-6 h-6 text-emerald-400" />
                  <div>
                    <p className="font-medium text-emerald-400">上次清理成功</p>
                    <p className="text-sm text-slate-400">
                      清理了 {cleanupStatus.recordsDeleted.toLocaleString()} 条记录
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Clock className="w-4 h-4" />
                    <span>开始: {formatTime(cleanupStatus.startTime)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <Clock className="w-4 h-4" />
                    <span>
                      耗时: {cleanupStatus.endTime
                        ? formatDuration(cleanupStatus.endTime - cleanupStatus.startTime)
                        : '-'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : cleanupStatus && cleanupStatus.status === 'failed' ? (
            <div className="p-6">
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                <div className="flex items-center gap-3 mb-3">
                  <AlertCircle className="w-6 h-6 text-red-400" />
                  <div>
                    <p className="font-medium text-red-400">上次清理失败</p>
                    <p className="text-sm text-slate-400">{cleanupStatus.message}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Clock className="w-4 h-4" />
                  <span>开始时间: {formatTime(cleanupStatus.startTime)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500">
              <Database className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>暂无清理记录</p>
            </div>
          )}

          <div className="p-6 border-t border-slate-700">
            <h4 className="font-medium text-slate-200 mb-4">清理历史</h4>
            <div className="space-y-3 max-h-[300px] overflow-auto">
              {cleanupHistory.length === 0 ? (
                <p className="text-center text-slate-500 py-4">暂无历史记录</p>
              ) : (
                cleanupHistory.map((record) => (
                  <div
                    key={record.id}
                    className="p-3 bg-slate-700/30 rounded-lg hover:bg-slate-700/50 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {record.status === 'completed' ? (
                          <CheckCircle className="w-4 h-4 text-emerald-400" />
                        ) : record.status === 'running' ? (
                          <RefreshCw className="w-4 h-4 text-amber-400 animate-spin" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-red-400" />
                        )}
                        <span className={cn(
                          'text-sm font-medium',
                          record.status === 'completed' ? 'text-emerald-400' :
                          record.status === 'running' ? 'text-amber-400' : 'text-red-400'
                        )}>
                          {record.status === 'completed' ? '成功' :
                           record.status === 'running' ? '进行中' : '失败'}
                        </span>
                      </div>
                      <button
                        onClick={() => setExpandedHistory(expandedHistory === record.id ? null : record.id)}
                        className="p-1 hover:bg-slate-600 rounded"
                      >
                        {expandedHistory === record.id ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{formatTime(record.startTime)}</span>
                      <span>
                        删除 {record.recordsDeleted.toLocaleString()} 条
                      </span>
                    </div>
                    {expandedHistory === record.id && (
                      <div className="mt-3 pt-3 border-t border-slate-600/50 text-xs space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-slate-500">任务 ID</span>
                            <p className="text-slate-300 font-mono">{record.id}</p>
                          </div>
                          <div>
                            <span className="text-slate-500">结束时间</span>
                            <p className="text-slate-300">
                              {record.endTime ? formatTime(record.endTime) : '-'}
                            </p>
                          </div>
                        </div>
                        {record.message && (
                          <div>
                            <span className="text-slate-500">消息</span>
                            <p className="text-slate-300 mt-1">{record.message}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataManagement;
