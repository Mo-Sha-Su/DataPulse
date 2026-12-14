export const BASIC_PLAN_LIMITS = {
  spreadsheets: 3,
  rowsPerSpreadsheet: 100_000,
  columnsPerSpreadsheet: 10,
  fileSizeBytes: 100 * 1024 * 1024,
  dashboards: 2,
  reports: 2,
} as const;

export function isBasicPlan(plan?: string): boolean {
  return !plan || plan === 'basic';
}

export function isReportDashboard(dashboard: Record<string, any>): boolean {
  const preset = String(dashboard.canvas?.presetName || '').toLowerCase();
  return dashboard.type === 'report' || /report|a3|a4|letter/.test(preset);
}

export function has3dWidget(widgets: unknown): boolean {
  return Array.isArray(widgets) && widgets.some((widget: any) =>
    widget?.category === '3d' || String(widget?.type || '').toLowerCase().endsWith('3d')
  );
}