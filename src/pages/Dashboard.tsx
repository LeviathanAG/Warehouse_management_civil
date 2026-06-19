import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api";
import { Card, Empty, Kpi, useAsync } from "../components/ui";
import { money, num, date, TAG_COLORS, TAG_LABELS } from "../lib/format";
import { getDashboardConfig } from "../lib/dashboardConfig";

const PIE = ["#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#06b6d4", "#84cc16", "#ef4444"];

export default function Dashboard() {
  const cfg = getDashboardConfig();
  const stats = useAsync(() => api.getDashboardStats(), []);
  const flow = useAsync(() => api.reportMonthlyFlow(), []);
  const byCat = useAsync(() => api.reportValueByCategory(), []);
  const recent = useAsync(() => api.listMovements({ limit: 8 }), []);
  const s = stats.data;

  const kpis = [
    { key: "kpi_items", label: "Total items (SKUs)", value: num(s?.totalItems ?? 0), accent: "#3b82f6" },
    { key: "kpi_qty", label: "Total stock on hand", value: num(s?.totalQty ?? 0), accent: "#22c55e" },
    { key: "kpi_worth", label: "Total warehouse worth", value: money(s?.totalWorth ?? 0), accent: "#a855f7" },
    { key: "kpi_low", label: "Low-stock items", value: num(s?.lowStockCount ?? 0), accent: "#f59e0b" },
    { key: "kpi_incoming", label: "Total incoming value", value: money(s?.incomingValue ?? 0), accent: "#22c55e" },
    { key: "kpi_outgoing", label: "Total outgoing value", value: money(s?.outgoingValue ?? 0), accent: "#f59e0b" },
  ].filter((k) => cfg[k.key]);

  const showFlow = cfg.chart_flow;
  const showCat = cfg.chart_category;
  const showRecent = cfg.recent;

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        <Link to="/settings" className="muted-link">
          Configure dashboard →
        </Link>
      </div>

      {kpis.length > 0 && (
        <div className="grid grid-4" style={{ marginBottom: 16 }}>
          {kpis.map((k) => (
            <Kpi key={k.key} label={k.label} value={k.value} accent={k.accent} />
          ))}
        </div>
      )}

      {(showFlow || showCat) && (
        <div className={showFlow && showCat ? "grid grid-2" : "grid"}>
          {showFlow && (
            <Card title="Incoming vs Outgoing value (monthly)">
              {flow.data && flow.data.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={flow.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#8884" />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: number) => money(v)} contentStyle={tooltipStyle} />
                    <Legend />
                    <Bar dataKey="incoming" name="Incoming" fill={TAG_COLORS.INCOMING} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="outgoing" name="Outgoing" fill={TAG_COLORS.OUTGOING} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="No movements yet — add some on the Movements page." />
              )}
            </Card>
          )}

          {showCat && (
            <Card title="Stock value by category">
              {byCat.data && byCat.data.some((d) => d.value > 0) ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={byCat.data} dataKey="value" nameKey="label" outerRadius={95} label>
                      {byCat.data.map((_, i) => (
                        <Cell key={i} fill={PIE[i % PIE.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => money(v)} contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="No valued stock yet." />
              )}
            </Card>
          )}
        </div>
      )}

      {showRecent && (
        <Card title="Recent movements" actions={<Link to="/movements">View all →</Link>}>
          {recent.data && recent.data.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Tag</th>
                  <th>Item</th>
                  <th className="num">Qty</th>
                  <th>Party</th>
                  <th className="num">Value</th>
                </tr>
              </thead>
              <tbody>
                {recent.data.map((m) => (
                  <tr key={m.id}>
                    <td>{date(m.occurredAt)}</td>
                    <td>
                      <span className={`tag ${m.tag}`}>{TAG_LABELS[m.tag]}</span>
                    </td>
                    <td>{m.itemName}</td>
                    <td className="num">
                      {num(m.quantity)} {m.unitSymbol}
                    </td>
                    <td>{m.vendorName || m.labourerName || m.projectName || "—"}</td>
                    <td className="num">{money(m.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text="No movements recorded yet." />
          )}
        </Card>
      )}

      {kpis.length === 0 && !showFlow && !showCat && !showRecent && (
        <Empty text="No dashboard widgets enabled. Turn some on in Settings → Dashboard." />
      )}
    </div>
  );
}

const tooltipStyle = {
  background: "var(--panel)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--text)",
};
