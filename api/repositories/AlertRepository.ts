import { db } from '../db/database';
import type { AlertRule, AlertHistory } from '../../shared/types';

export const alertRepository = {
  findAll(): AlertRule[] {
    const rows = db.prepare('SELECT * FROM alert_rules ORDER BY createdAt DESC').all() as any[];
    return rows.map(row => ({
      ...row,
      enabled: row.enabled === 1
    }));
  },

  findById(id: string): AlertRule | null {
    const row = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      ...row,
      enabled: row.enabled === 1
    };
  },

  create(rule: Omit<AlertRule, 'id' | 'createdAt'>): AlertRule {
    const id = `alert_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const createdAt = Date.now();
    
    db.prepare(`
      INSERT INTO alert_rules (id, name, type, serviceName, threshold, duration, operator, enabled, notificationType, notificationTarget, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      rule.name,
      rule.type,
      rule.serviceName || null,
      rule.threshold,
      rule.duration,
      rule.operator,
      rule.enabled ? 1 : 0,
      rule.notificationType,
      rule.notificationTarget,
      createdAt
    );
    
    return { ...rule, id, createdAt };
  },

  update(id: string, rule: Partial<AlertRule>): AlertRule | null {
    const existing = this.findById(id);
    if (!existing) return null;
    
    const updated = { ...existing, ...rule };
    
    db.prepare(`
      UPDATE alert_rules 
      SET name = ?, type = ?, serviceName = ?, threshold = ?, duration = ?, 
          operator = ?, enabled = ?, notificationType = ?, notificationTarget = ?
      WHERE id = ?
    `).run(
      updated.name,
      updated.type,
      updated.serviceName || null,
      updated.threshold,
      updated.duration,
      updated.operator,
      updated.enabled ? 1 : 0,
      updated.notificationType,
      updated.notificationTarget,
      id
    );
    
    return this.findById(id);
  },

  delete(id: string): boolean {
    const result = db.prepare('DELETE FROM alert_rules WHERE id = ?').run(id);
    return result.changes > 0;
  },

  toggle(id: string): AlertRule | null {
    const rule = this.findById(id);
    if (!rule) return null;
    
    db.prepare('UPDATE alert_rules SET enabled = ? WHERE id = ?').run(
      rule.enabled ? 0 : 1,
      id
    );
    
    return this.findById(id);
  },

  findEnabledRules(): AlertRule[] {
    return this.findAll().filter(r => r.enabled);
  },

  addAlertHistory(history: Omit<AlertHistory, 'id'>): AlertHistory {
    const id = `history_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    
    db.prepare(`
      INSERT INTO alert_history (id, ruleId, ruleName, triggeredAt, currentValue, threshold, message, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      history.ruleId,
      history.ruleName,
      history.triggeredAt,
      history.currentValue,
      history.threshold,
      history.message,
      history.status
    );
    
    return { ...history, id };
  },

  getAlertHistory(ruleId?: string, limit: number = 50): AlertHistory[] {
    let query = 'SELECT * FROM alert_history';
    const params: any[] = [];
    
    if (ruleId) {
      query += ' WHERE ruleId = ?';
      params.push(ruleId);
    }
    
    query += ' ORDER BY triggeredAt DESC LIMIT ?';
    params.push(limit);
    
    const rows = db.prepare(query).all(...params) as any[];
    return rows;
  },

  resolveAlert(id: string): boolean {
    const result = db.prepare(`
      UPDATE alert_history SET status = 'resolved' WHERE id = ? AND status = 'firing'
    `).run(id);
    return result.changes > 0;
  }
};

export default alertRepository;
