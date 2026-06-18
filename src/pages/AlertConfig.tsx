import React, { useEffect, useState } from 'react';
import {
  Bell,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Edit,
  X,
  Check,
  AlertTriangle,
  Clock,
  Activity,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Mail,
  Webhook
} from 'lucide-react';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { AlertRule, AlertHistory } from '../../shared/types';
import { cn } from '@/lib/utils';

interface RuleFormData {
  name: string;
  type: 'error_rate' | 'latency_p99' | 'latency_avg';
  serviceName: string;
  threshold: number;
  duration: number;
  operator: 'gt' | 'lt' | 'gte' | 'lte';
  notificationType: 'email' | 'webhook';
  notificationTarget: string;
}

const defaultFormData: RuleFormData = {
  name: '',
  type: 'error_rate',
  serviceName: '',
  threshold: 5,
  duration: 5,
  operator: 'gt',
  notificationType: 'email',
  notificationTarget: ''
};

const typeLabels: Record<RuleFormData['type'], string> = {
  error_rate: '异常率',
  latency_p99: 'P99 延迟',
  latency_avg: '平均延迟'
};

const typeUnits: Record<RuleFormData['type'], string> = {
  error_rate: '%',
  latency_p99: 'ms',
  latency_avg: 'ms'
};

const operatorLabels: Record<RuleFormData['operator'], string> = {
  gt: '>',
  lt: '<',
  gte: '≥',
  lte: '≤'
};

const AlertConfig: React.FC = () => {
  const { setLoading, loading } = useAppStore();
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [history, setHistory] = useState<AlertHistory[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [formData, setFormData] = useState<RuleFormData>(defaultFormData);
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
  const [services, setServices] = useState<string[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading('alerts', true);
      try {
        const [rulesData, historyData, servicesData] = await Promise.all([
          apiClient.alerts.list(),
          apiClient.alerts.history(undefined, 20),
          apiClient.metrics.services()
        ]);
        setRules(rulesData);
        setHistory(historyData);
        setServices(servicesData);
      } catch (error) {
        console.error('Failed to fetch alerts:', error);
      } finally {
        setLoading('alerts', false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [setLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRule) {
        await apiClient.alerts.update(editingRule.id, formData);
      } else {
        await apiClient.alerts.create({ ...formData, enabled: true });
      }
      const rulesData = await apiClient.alerts.list();
      setRules(rulesData);
      setShowForm(false);
      setEditingRule(null);
      setFormData(defaultFormData);
    } catch (error) {
      console.error('Failed to save rule:', error);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      const updated = await apiClient.alerts.toggle(id);
      setRules(rules.map(r => r.id === id ? updated : r));
    } catch (error) {
      console.error('Failed to toggle rule:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这条告警规则吗？')) return;
    try {
      await apiClient.alerts.delete(id);
      setRules(rules.filter(r => r.id !== id));
    } catch (error) {
      console.error('Failed to delete rule:', error);
    }
  };

  const handleEdit = (rule: AlertRule) => {
    setEditingRule(rule);
    setFormData({
      name: rule.name,
      type: rule.type,
      serviceName: rule.serviceName || '',
      threshold: rule.threshold,
      duration: rule.duration,
      operator: rule.operator,
      notificationType: rule.notificationType,
      notificationTarget: rule.notificationTarget
    });
    setShowForm(true);
  };

  const handleResolve = async (id: string) => {
    try {
      await apiClient.alerts.resolve(id);
      const historyData = await apiClient.alerts.history(undefined, 20);
      setHistory(historyData);
    } catch (error) {
      console.error('Failed to resolve alert:', error);
    }
  };

  const handleRefresh = async () => {
    try {
      const [rulesData, historyData] = await Promise.all([
        apiClient.alerts.list(),
        apiClient.alerts.history(undefined, 20)
      ]);
      setRules(rulesData);
      setHistory(historyData);
    } catch (error) {
      console.error('Refresh failed:', error);
    }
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

  const firingCount = history.filter(h => h.status === 'firing').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100">告警配置</h2>
          <p className="text-sm text-slate-400 mt-1">管理异常率和延迟告警规则</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <RefreshCw className={cn(
              'w-5 h-5 text-slate-400',
              loading.alerts && 'animate-spin'
            )} />
          </button>
          <button
            onClick={() => {
              setShowForm(true);
              setEditingRule(null);
              setFormData(defaultFormData);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>新建规则</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Bell className="w-4 h-4" />
            <span>规则总数</span>
          </div>
          <p className="text-2xl font-bold text-sky-400">{rules.length}</p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Check className="w-4 h-4" />
            <span>已启用</span>
          </div>
          <p className="text-2xl font-bold text-emerald-400">
            {rules.filter(r => r.enabled).length}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <AlertTriangle className="w-4 h-4" />
            <span>告警中</span>
          </div>
          <p className={cn(
            'text-2xl font-bold',
            firingCount > 0 ? 'text-red-400' : 'text-emerald-400'
          )}>
            {firingCount}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Clock className="w-4 h-4" />
            <span>今日触发</span>
          </div>
          <p className="text-2xl font-bold text-amber-400">
            {history.filter(h => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              return h.triggeredAt >= today.getTime();
            }).length}
          </p>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-lg max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-700">
              <h3 className="text-lg font-semibold text-slate-100">
                {editingRule ? '编辑告警规则' : '新建告警规则'}
              </h3>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingRule(null);
                }}
                className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  规则名称
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  placeholder="例如：用户服务异常率过高"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  告警类型
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as RuleFormData['type'] })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                >
                  <option value="error_rate">异常率 (%)</option>
                  <option value="latency_p99">P99 延迟 (ms)</option>
                  <option value="latency_avg">平均延迟 (ms)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  服务名 (可选)
                </label>
                <select
                  value={formData.serviceName}
                  onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                >
                  <option value="">全部服务</option>
                  {services.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    条件
                  </label>
                  <select
                    value={formData.operator}
                    onChange={(e) => setFormData({ ...formData, operator: e.target.value as RuleFormData['operator'] })}
                    className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  >
                    <option value="gt">大于 (&gt;)</option>
                    <option value="lt">小于 (&lt;)</option>
                    <option value="gte">大于等于 (≥)</option>
                    <option value="lte">小于等于 (≤)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    阈值 ({typeUnits[formData.type]})
                  </label>
                  <input
                    type="number"
                    value={formData.threshold}
                    onChange={(e) => setFormData({ ...formData, threshold: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                    min="0"
                    step="0.1"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  持续时间 (分钟)
                </label>
                <input
                  type="number"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  min="1"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  通知方式
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="notificationType"
                      value="email"
                      checked={formData.notificationType === 'email'}
                      onChange={(e) => setFormData({ ...formData, notificationType: e.target.value as 'email' | 'webhook' })}
                      className="w-4 h-4 text-sky-500"
                    />
                    <Mail className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-300">邮件</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="notificationType"
                      value="webhook"
                      checked={formData.notificationType === 'webhook'}
                      onChange={(e) => setFormData({ ...formData, notificationType: e.target.value as 'email' | 'webhook' })}
                      className="w-4 h-4 text-sky-500"
                    />
                    <Webhook className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-300">Webhook</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {formData.notificationType === 'email' ? '邮箱地址' : 'Webhook URL'}
                </label>
                <input
                  type={formData.notificationType === 'email' ? 'email' : 'url'}
                  value={formData.notificationTarget}
                  onChange={(e) => setFormData({ ...formData, notificationTarget: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  placeholder={formData.notificationType === 'email' ? 'admin@example.com' : 'https://example.com/webhook'}
                  required
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingRule(null);
                  }}
                  className="flex-1 px-4 py-2.5 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-sky-500 text-white rounded-lg hover:bg-sky-600 transition-colors"
                >
                  {editingRule ? '保存修改' : '创建规则'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-700 bg-slate-800/50">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-semibold text-slate-100">告警规则</h3>
            <p className="text-sm text-slate-400 mt-1">点击开关启用/禁用规则</p>
          </div>
          <div className="divide-y divide-slate-700">
            {rules.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <Bell className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>暂无告警规则</p>
              </div>
            ) : (
              rules.map(rule => (
                <div key={rule.id} className="p-4 hover:bg-slate-700/30 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-slate-100">{rule.name}</h4>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-xs font-medium',
                            rule.type === 'error_rate'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-amber-500/20 text-amber-400'
                          )}
                        >
                          {typeLabels[rule.type]}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400 mb-2">
                        {rule.serviceName ? `${rule.serviceName} - ` : ''}
                        {typeLabels[rule.type]} {operatorLabels[rule.operator]} {rule.threshold}{typeUnits[rule.type]}
                        <span className="text-slate-500"> 持续 {rule.duration} 分钟</span>
                      </p>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          {rule.notificationType === 'email' ? (
                            <Mail className="w-3 h-3" />
                          ) : (
                            <Webhook className="w-3 h-3" />
                          )}
                          {rule.notificationTarget}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => handleEdit(rule)}
                        className="p-2 hover:bg-slate-600 rounded-lg transition-colors"
                      >
                        <Edit className="w-4 h-4 text-slate-400" />
                      </button>
                      <button
                        onClick={() => handleDelete(rule.id)}
                        className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                      <button
                        onClick={() => handleToggle(rule.id)}
                        className="p-1 hover:bg-slate-600 rounded-lg transition-colors"
                      >
                        {rule.enabled ? (
                          <ToggleRight className="w-8 h-8 text-sky-400" />
                        ) : (
                          <ToggleLeft className="w-8 h-8 text-slate-500" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-800/50">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-semibold text-slate-100">告警历史</h3>
            <p className="text-sm text-slate-400 mt-1">最近的告警触发记录</p>
          </div>
          <div className="divide-y divide-slate-700 max-h-[600px] overflow-auto">
            {history.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <Activity className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>暂无告警历史</p>
              </div>
            ) : (
              history.map(record => (
                <div key={record.id} className="p-4 hover:bg-slate-700/30 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {record.status === 'firing' ? (
                        <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />
                      ) : (
                        <Check className="w-4 h-4 text-emerald-400" />
                      )}
                      <span className="font-medium text-slate-100">{record.ruleName}</span>
                    </div>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-xs font-medium',
                        record.status === 'firing'
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      )}
                    >
                      {record.status === 'firing' ? '告警中' : '已恢复'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 mb-2">{record.message}</p>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-500">
                      当前值: <span className="text-slate-300">{record.currentValue}</span>
                      <span className="mx-2">/</span>
                      阈值: <span className="text-slate-300">{record.threshold}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {formatTime(record.triggeredAt)}
                      </span>
                      {record.status === 'firing' && (
                        <button
                          onClick={() => handleResolve(record.id)}
                          className="px-2 py-1 text-xs bg-emerald-500/20 text-emerald-400 rounded hover:bg-emerald-500/30 transition-colors"
                        >
                          标记恢复
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setExpandedHistory(expandedHistory === record.id ? null : record.id)}
                    className="mt-2 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300"
                  >
                    {expandedHistory === record.id ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                    详情
                  </button>
                  {expandedHistory === record.id && (
                    <div className="mt-3 p-3 bg-slate-900/50 rounded-lg text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-slate-500">规则 ID</span>
                          <p className="text-slate-300 font-mono">{record.ruleId}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">记录 ID</span>
                          <p className="text-slate-300 font-mono">{record.id}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlertConfig;
