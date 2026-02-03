export interface Dashboard {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  isDefault: boolean;
  isShared: boolean;

  layout: DashboardLayout;

  widgets: DashboardWidget[];

  filters: DashboardFilter[];

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardLayout {
  columns: number;
  rowHeight: number;
}

export interface DashboardWidget {
  id: string;
  type: WidgetType;
  title: string;

  position: {
    x: number;
    y: number;
    width: number;
    height: number;
  };

  config: WidgetConfig;

  refreshInterval?: number;
}

export type WidgetType =
  | 'metric'
  | 'chart'
  | 'table'
  | 'list'
  | 'progress'
  | 'leaderboard';

export interface WidgetConfig {
  dataSource: DataSource;
  visualization?: VisualizationConfig;
  thresholds?: Threshold[];
}

export interface DataSource {
  type: 'billing' | 'time' | 'tasks' | 'clients' | 'documents' | 'custom';
  metric?: string;
  aggregation?: 'sum' | 'count' | 'average' | 'min' | 'max';
  groupBy?: string;
  filters?: Array<{
    field: string;
    operator: string;
    value: unknown;
  }>;
  dateRange?: 'today' | 'this_week' | 'this_month' | 'this_quarter' | 'this_year' | 'custom';
  comparison?: 'previous_period' | 'previous_year';
}

export interface VisualizationConfig {
  chartType?: 'line' | 'bar' | 'pie' | 'donut' | 'area';
  colors?: string[];
  showLegend?: boolean;
  showLabels?: boolean;
  stacked?: boolean;
}

export interface Threshold {
  value: number;
  color: string;
  label?: string;
}

export interface DashboardFilter {
  id: string;
  field: string;
  label: string;
  type: 'select' | 'multiselect' | 'date_range' | 'search';
  options?: Array<{ value: string; label: string }>;
  defaultValue?: unknown;
}

export interface Report {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  type: ReportType;

  config: ReportConfig;

  schedule?: ReportSchedule;

  lastRunAt?: Date;
  lastRunStatus?: 'success' | 'failed';

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ReportType =
  | 'billing_summary'
  | 'time_by_client'
  | 'time_by_user'
  | 'ar_aging'
  | 'revenue_by_service'
  | 'task_completion'
  | 'client_activity'
  | 'custom';

export interface ReportConfig {
  columns: ReportColumn[];
  filters: Array<{
    field: string;
    operator: string;
    value: unknown;
  }>;
  groupBy?: string[];
  sortBy?: Array<{
    field: string;
    direction: 'asc' | 'desc';
  }>;
  dateRange: {
    type: 'relative' | 'absolute';
    relative?: string;
    start?: Date;
    end?: Date;
  };
}

export interface ReportColumn {
  field: string;
  label: string;
  type: 'string' | 'number' | 'currency' | 'date' | 'duration';
  aggregation?: 'sum' | 'count' | 'average';
  format?: string;
}

export interface ReportSchedule {
  frequency: 'daily' | 'weekly' | 'monthly';
  dayOfWeek?: number;
  dayOfMonth?: number;
  time: string;
  timezone: string;
  recipients: string[];
  format: 'pdf' | 'csv' | 'excel';
}

export interface ReportExecution {
  id: string;
  reportId: string;

  status: 'pending' | 'running' | 'completed' | 'failed';

  startedAt: Date;
  completedAt?: Date;

  rowCount?: number;
  fileUrl?: string;
  fileSize?: number;

  error?: string;
}

export interface Alert {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  type: AlertType;

  condition: AlertCondition;

  actions: AlertAction[];

  isActive: boolean;

  lastTriggeredAt?: Date;
  triggerCount: number;

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AlertType =
  | 'ar_threshold'
  | 'budget_exceeded'
  | 'task_overdue'
  | 'payment_failed'
  | 'utilization_low'
  | 'custom';

export interface AlertCondition {
  metric: string;
  operator: 'greater_than' | 'less_than' | 'equals' | 'greater_than_or_equals' | 'less_than_or_equals';
  value: number;
  duration?: number;
  durationUnit?: 'minutes' | 'hours' | 'days';
}

export interface AlertAction {
  type: 'email' | 'notification' | 'webhook';
  config: {
    recipients?: string[];
    webhookUrl?: string;
    message?: string;
  };
}

export interface AlertEvent {
  id: string;
  alertId: string;

  triggeredAt: Date;

  currentValue: number;
  thresholdValue: number;

  actionsExecuted: Array<{
    type: string;
    status: 'success' | 'failed';
    error?: string;
  }>;
}

export interface NLQueryRequest {
  query: string;
  context?: {
    clientId?: string;
    dateRange?: { start: Date; end: Date };
  };
}

export interface NLQueryResponse {
  query: string;
  interpretation: string;
  sql?: string;
  results: unknown[];
  summary: string;
  visualizationSuggestion?: {
    type: WidgetType;
    config: WidgetConfig;
  };
}

export interface MetricSnapshot {
  firmId: string;
  date: Date;

  metrics: {
    totalRevenue: number;
    totalHours: number;
    billableHours: number;
    utilizationRate: number;
    realizationRate: number;
    collectionRate: number;
    arBalance: number;
    dso: number;
    activeClients: number;
    activeTasks: number;
    overdueTasks: number;
  };
}

export interface CreateDashboardInput {
  name: string;
  description?: string;
  isShared?: boolean;
  layout?: DashboardLayout;
  widgets?: Omit<DashboardWidget, 'id'>[];
}

export interface CreateReportInput {
  name: string;
  description?: string;
  type: ReportType;
  config: ReportConfig;
  schedule?: ReportSchedule;
}

export interface CreateAlertInput {
  name: string;
  description?: string;
  type: AlertType;
  condition: AlertCondition;
  actions: AlertAction[];
}
