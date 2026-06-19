// User-configurable dashboard: which widgets to show. Stored in localStorage.

export interface Widget {
  key: string;
  label: string;
  group: "KPI" | "Chart" | "Table";
}

export const DASHBOARD_WIDGETS: Widget[] = [
  { key: "kpi_items", label: "Total items (SKUs)", group: "KPI" },
  { key: "kpi_qty", label: "Total stock on hand (units)", group: "KPI" },
  { key: "kpi_worth", label: "Total warehouse worth", group: "KPI" },
  { key: "kpi_low", label: "Low-stock items", group: "KPI" },
  { key: "kpi_incoming", label: "Total incoming value", group: "KPI" },
  { key: "kpi_outgoing", label: "Total outgoing value", group: "KPI" },
  { key: "chart_flow", label: "Incoming vs Outgoing (chart)", group: "Chart" },
  { key: "chart_category", label: "Stock value by category (chart)", group: "Chart" },
  { key: "recent", label: "Recent movements (table)", group: "Table" },
];

export type DashboardConfig = Record<string, boolean>;

const KEY = "cw.dashboard";

export function defaultConfig(): DashboardConfig {
  const cfg: DashboardConfig = {};
  for (const w of DASHBOARD_WIDGETS) cfg[w.key] = true;
  return cfg;
}

export function getDashboardConfig(): DashboardConfig {
  const base = defaultConfig();
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...base, ...stored };
  } catch {
    return base;
  }
}

export function setDashboardConfig(cfg: DashboardConfig) {
  localStorage.setItem(KEY, JSON.stringify(cfg));
}
