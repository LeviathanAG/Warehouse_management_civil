import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api";
import { Card, Empty, useAsync } from "../components/ui";
import { money, TAG_COLORS } from "../lib/format";

export default function Reports() {
  const flow = useAsync(() => api.reportMonthlyFlow(), []);
  const byVendor = useAsync(() => api.reportSpendByVendor(), []);
  const byCat = useAsync(() => api.reportValueByCategory(), []);

  return (
    <div>
      <div className="page-head">
        <h1>Reports &amp; Stats</h1>
      </div>

      <Card title="Stock value flow over time">
        {flow.data && flow.data.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={flow.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#8883" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v: number) => money(v)} />
              <Legend />
              <Line type="monotone" dataKey="incoming" name="Incoming" stroke={TAG_COLORS.INCOMING} strokeWidth={2} />
              <Line type="monotone" dataKey="outgoing" name="Outgoing" stroke={TAG_COLORS.OUTGOING} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <Empty text="No data yet." />
        )}
      </Card>

      <div className="grid grid-2">
        <Card title="Spend by vendor (incoming)">
          {byVendor.data && byVendor.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byVendor.data} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#8883" />
                <XAxis type="number" fontSize={12} />
                <YAxis type="category" dataKey="label" width={110} fontSize={12} />
                <Tooltip formatter={(v: number) => money(v)} />
                <Bar dataKey="value" name="Spend" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty text="No vendor spend yet." />
          )}
        </Card>

        <Card title="Stock value by category">
          {byCat.data && byCat.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byCat.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#8883" />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: number) => money(v)} />
                <Bar dataKey="value" name="Value" radius={[4, 4, 0, 0]}>
                  {byCat.data.map((_, i) => (
                    <Cell key={i} fill={["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#db2777"][i % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty text="No valued stock yet." />
          )}
        </Card>
      </div>
    </div>
  );
}
