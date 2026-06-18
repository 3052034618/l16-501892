import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'tracing.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('cache_size = -20000');
db.pragma('foreign_keys = ON');

export function getDatePartition(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function ensurePartitionTables(partition: string): void {
  const tracesTable = `traces_${partition}`;
  const spansTable = `spans_${partition}`;

  db.exec(`
    CREATE TABLE IF NOT EXISTS ${tracesTable} (
      traceId TEXT PRIMARY KEY,
      rootServiceName TEXT NOT NULL,
      rootName TEXT NOT NULL,
      startTime INTEGER NOT NULL,
      duration INTEGER NOT NULL,
      spanCount INTEGER NOT NULL DEFAULT 0,
      errorCount INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      httpMethod TEXT,
      httpRoute TEXT,
      httpStatusCode INTEGER,
      datePartition TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_${tracesTable}_startTime ON ${tracesTable}(startTime);
    CREATE INDEX IF NOT EXISTS idx_${tracesTable}_service ON ${tracesTable}(rootServiceName);
    CREATE INDEX IF NOT EXISTS idx_${tracesTable}_status ON ${tracesTable}(status);
    CREATE INDEX IF NOT EXISTS idx_${tracesTable}_route ON ${tracesTable}(httpRoute);

    CREATE TABLE IF NOT EXISTS ${spansTable} (
      spanId TEXT PRIMARY KEY,
      traceId TEXT NOT NULL,
      parentSpanId TEXT,
      name TEXT NOT NULL,
      serviceName TEXT NOT NULL,
      kind TEXT NOT NULL,
      startTime INTEGER NOT NULL,
      duration INTEGER NOT NULL,
      statusCode TEXT NOT NULL,
      statusMessage TEXT,
      attributes TEXT,
      events TEXT,
      datePartition TEXT NOT NULL,
      FOREIGN KEY (traceId) REFERENCES ${tracesTable}(traceId) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_${spansTable}_traceId ON ${spansTable}(traceId);
    CREATE INDEX IF NOT EXISTS idx_${spansTable}_service ON ${spansTable}(serviceName);
    CREATE INDEX IF NOT EXISTS idx_${spansTable}_parent ON ${spansTable}(parentSpanId);
    CREATE INDEX IF NOT EXISTS idx_${spansTable}_startTime ON ${spansTable}(startTime);
  `);
}

export function getAllPartitionTables(): string[] {
  const rows = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' AND name LIKE 'traces_%'
    ORDER BY name DESC
  `).all() as { name: string }[];
  
  return rows.map(r => r.name.replace('traces_', ''));
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS alert_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      serviceName TEXT,
      threshold REAL NOT NULL,
      duration INTEGER NOT NULL,
      operator TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      notificationType TEXT NOT NULL,
      notificationTarget TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_history (
      id TEXT PRIMARY KEY,
      ruleId TEXT NOT NULL,
      ruleName TEXT NOT NULL,
      triggeredAt INTEGER NOT NULL,
      currentValue REAL NOT NULL,
      threshold REAL NOT NULL,
      message TEXT,
      status TEXT NOT NULL,
      FOREIGN KEY (ruleId) REFERENCES alert_rules(id)
    );

    CREATE INDEX IF NOT EXISTS idx_alert_history_triggeredAt ON alert_history(triggeredAt);
    CREATE INDEX IF NOT EXISTS idx_alert_history_ruleId ON alert_history(ruleId);

    CREATE TABLE IF NOT EXISTS data_retention_config (
      id TEXT PRIMARY KEY,
      retentionDays INTEGER NOT NULL DEFAULT 7,
      partitionInterval TEXT NOT NULL DEFAULT 'day',
      autoCleanup INTEGER NOT NULL DEFAULT 1,
      cleanupSchedule TEXT NOT NULL DEFAULT '0 0 * * *'
    );

    CREATE TABLE IF NOT EXISTS cleanup_history (
      id TEXT PRIMARY KEY,
      startTime INTEGER NOT NULL,
      endTime INTEGER,
      recordsDeleted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      message TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_cleanup_history_startTime ON cleanup_history(startTime);

    INSERT OR IGNORE INTO data_retention_config (id, retentionDays, partitionInterval, autoCleanup, cleanupSchedule)
    VALUES ('default', 7, 'day', 1, '0 0 * * *');
  `);

  const today = getDatePartition(Date.now());
  ensurePartitionTables(today);
}
