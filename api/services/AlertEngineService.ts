import cron from 'node-cron';
import { alertRepository } from '../repositories/AlertRepository';
import { metricRepository } from '../repositories/MetricRepository';
import type { AlertRule, AlertHistory } from '../../shared/types';

const alertState = new Map<string, {
  ruleId: string;
  thresholdBreached: boolean;
  breachStartTime: number | null;
  currentValue: number;
}>();

function evaluateCondition(
  value: number,
  operator: string,
  threshold: number
): boolean {
  switch (operator) {
    case 'gt': return value > threshold;
    case 'lt': return value < threshold;
    case 'gte': return value >= threshold;
    case 'lte': return value <= threshold;
    default: return false;
  }
}

function getOperatorLabel(operator: string): string {
  switch (operator) {
    case 'gt': return '>';
    case 'lt': return '<';
    case 'gte': return '>=';
    case 'lte': return '<=';
    default: return operator;
  }
}

async function sendNotification(
  type: 'email' | 'webhook',
  target: string,
  message: string
): Promise<void> {
  console.log(`[ALERT NOTIFICATION] ${type} -> ${target}: ${message}`);
  
  if (type === 'webhook' && target.startsWith('http')) {
    try {
      await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, timestamp: new Date().toISOString() })
      });
    } catch (e) {
      console.error('Failed to send webhook notification:', e);
    }
  }
}

async function evaluateRule(rule: AlertRule): Promise<void> {
  const endTime = Date.now();
  const startTime = endTime - rule.duration * 60 * 1000;
  
  const metrics = metricRepository.getMetrics(startTime, endTime);
  
  let currentValue: number;
  let metricLabel: string;
  
  switch (rule.type) {
    case 'error_rate':
      currentValue = metrics.errorRate;
      metricLabel = 'Error Rate';
      break;
    case 'latency_p99':
      currentValue = metrics.p99Latency;
      metricLabel = 'P99 Latency';
      break;
    case 'latency_avg':
      currentValue = metrics.avgLatency;
      metricLabel = 'Average Latency';
      break;
    default:
      return;
  }
  
  const isBreached = evaluateCondition(currentValue, rule.operator, rule.threshold);
  const state = alertState.get(rule.id) || {
    ruleId: rule.id,
    thresholdBreached: false,
    breachStartTime: null,
    currentValue: 0
  };
  
  state.currentValue = currentValue;
  
  if (isBreached) {
    if (!state.thresholdBreached) {
      state.thresholdBreached = true;
      state.breachStartTime = endTime;
    }
    
    const breachDuration = endTime - (state.breachStartTime || endTime);
    
    if (breachDuration >= rule.duration * 60 * 1000) {
      const existingFiring = alertRepository.getAlertHistory(rule.id, 1)
        .find(h => h.status === 'firing');
      
      if (!existingFiring) {
        const message = `[ALERT] ${rule.name}: ${metricLabel} ${currentValue.toFixed(2)} ${getOperatorLabel(rule.operator)} ${rule.threshold}`;
        
        const history: Omit<AlertHistory, 'id'> = {
          ruleId: rule.id,
          ruleName: rule.name,
          triggeredAt: endTime,
          currentValue,
          threshold: rule.threshold,
          message,
          status: 'firing'
        };
        
        alertRepository.addAlertHistory(history);
        await sendNotification(rule.notificationType, rule.notificationTarget, message);
      }
    }
  } else {
    if (state.thresholdBreached) {
      const firingAlerts = alertRepository.getAlertHistory(rule.id, 10)
        .filter(h => h.status === 'firing');
      
      for (const alert of firingAlerts) {
        alertRepository.resolveAlert(alert.id);
        
        const message = `[RESOLVED] ${rule.name}: ${metricLabel} is now ${currentValue.toFixed(2)}, threshold was ${rule.threshold}`;
        await sendNotification(rule.notificationType, rule.notificationTarget, message);
      }
      
      state.thresholdBreached = false;
      state.breachStartTime = null;
    }
  }
  
  alertState.set(rule.id, state);
}

function evaluateAllRules(): void {
  const rules = alertRepository.findEnabledRules();
  rules.forEach(rule => evaluateRule(rule));
}

export const alertEngineService = {
  start(): void {
    console.log('Starting alert engine...');
    
    cron.schedule('* * * * *', () => {
      evaluateAllRules();
    });
    
    setTimeout(() => evaluateAllRules(), 5000);
  },

  getAlertState(): Map<string, {
    ruleId: string;
    thresholdBreached: boolean;
    breachStartTime: number | null;
    currentValue: number;
  }> {
    return alertState;
  },

  createDefaultRules(): void {
    const existingRules = alertRepository.findAll();
    if (existingRules.length > 0) return;
    
    const defaultRules = [
      {
        name: 'High Error Rate',
        type: 'error_rate' as const,
        threshold: 5,
        duration: 5,
        operator: 'gt' as const,
        enabled: true,
        notificationType: 'email' as const,
        notificationTarget: 'admin@example.com'
      },
      {
        name: 'High P99 Latency',
        type: 'latency_p99' as const,
        threshold: 2000,
        duration: 5,
        operator: 'gt' as const,
        enabled: true,
        notificationType: 'email' as const,
        notificationTarget: 'admin@example.com'
      },
      {
        name: 'High Average Latency',
        type: 'latency_avg' as const,
        threshold: 500,
        duration: 10,
        operator: 'gt' as const,
        enabled: true,
        notificationType: 'webhook' as const,
        notificationTarget: 'https://hooks.example.com/alert'
      }
    ];
    
    defaultRules.forEach(rule => alertRepository.create(rule));
    console.log('Default alert rules created.');
  }
};

export default alertEngineService;
