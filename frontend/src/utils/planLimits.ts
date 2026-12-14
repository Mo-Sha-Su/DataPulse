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

export function canUse3dCharts(plan?: string): boolean {
  return plan === 'upgrade' || plan === 'enterprise';
}