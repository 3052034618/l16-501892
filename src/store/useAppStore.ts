import { create } from 'zustand';
import type {
  MetricData,
  TraceSummary,
  AlertRule,
  AlertHistory,
  DataRetentionConfig,
  CleanupHistory
} from '../../shared/types';

interface AppState {
  sidebarCollapsed: boolean;
  metrics: MetricData | null;
  recentErrors: TraceSummary[];
  alertRules: AlertRule[];
  alertHistory: AlertHistory[];
  dataConfig: DataRetentionConfig | null;
  cleanupHistory: CleanupHistory[];
  services: string[];
  endpoints: string[];
  loading: Record<string, boolean>;
  error: string | null;
  
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMetrics: (metrics: MetricData) => void;
  setRecentErrors: (errors: TraceSummary[]) => void;
  setAlertRules: (rules: AlertRule[]) => void;
  setAlertHistory: (history: AlertHistory[]) => void;
  setDataConfig: (config: DataRetentionConfig) => void;
  setCleanupHistory: (history: CleanupHistory[]) => void;
  setServices: (services: string[]) => void;
  setEndpoints: (endpoints: string[]) => void;
  setLoading: (key: string, value: boolean) => void;
  setError: (error: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  sidebarCollapsed: false,
  metrics: null,
  recentErrors: [],
  alertRules: [],
  alertHistory: [],
  dataConfig: null,
  cleanupHistory: [],
  services: [],
  endpoints: [],
  loading: {},
  error: null,
  
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setMetrics: (metrics) => set({ metrics }),
  setRecentErrors: (errors) => set({ recentErrors: errors }),
  setAlertRules: (rules) => set({ alertRules: rules }),
  setAlertHistory: (history) => set({ alertHistory: history }),
  setDataConfig: (config) => set({ dataConfig: config }),
  setCleanupHistory: (history) => set({ cleanupHistory: history }),
  setServices: (services) => set({ services }),
  setEndpoints: (endpoints) => set({ endpoints }),
  setLoading: (key, value) => set((state) => ({
    loading: { ...state.loading, [key]: value }
  })),
  setError: (error) => set({ error })
}));

export default useAppStore;
