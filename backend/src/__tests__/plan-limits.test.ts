import { describe, expect, it } from 'vitest';
import { has3dWidget, isBasicPlan, isReportDashboard } from '../lib/planLimits';

describe('Basic plan limit helpers', () => {
  it('treats missing plan values as Basic', () => {
    expect(isBasicPlan(undefined)).toBe(true);
    expect(isBasicPlan('basic')).toBe(true);
    expect(isBasicPlan('upgrade')).toBe(false);
  });

  it('recognizes report dashboards by type or report canvas preset', () => {
    expect(isReportDashboard({ type: 'report' })).toBe(true);
    expect(isReportDashboard({ canvas: { presetName: 'A4 Report Portrait' } })).toBe(true);
    expect(isReportDashboard({ type: 'dashboard', canvas: { presetName: '1920x1080' } })).toBe(false);
  });

  it('detects 3D widgets from category or widget type', () => {
    expect(has3dWidget([{ type: 'scatter', category: '3d' }])).toBe(true);
    expect(has3dWidget([{ type: 'scatter3d' }])).toBe(true);
    expect(has3dWidget([{ type: 'bar', category: 'charts' }])).toBe(false);
  });
});
