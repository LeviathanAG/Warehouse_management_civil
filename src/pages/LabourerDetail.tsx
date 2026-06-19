import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Card, Empty, useAsync } from "../components/ui";
import { money, num, date } from "../lib/format";

export default function LabourerDetail() {
  const { id } = useParams<{ id: string }>();
  const labourer = useAsync(() => api.getLabourer(id!), [id]);
  const materials = useAsync(() => api.getLabourerMaterials(id!), [id]);
  const l = labourer.data;

  const totalValue = (materials.data ?? []).reduce((s, x) => s + x.totalValue, 0);
  const custom = l?.custom && Object.keys(l.custom).length > 0 ? l.custom : null;

  return (
    <div>
      <div className="page-head">
        <h1>
          {l?.name ?? "Labourer"} {l?.skill ? <span className="pill">{l.skill}</span> : null}
        </h1>
        <Link to="/labourers">← Back to labourers</Link>
      </div>

      {l && (
        <Card title="Identity">
          <div className="kv">
            <span className="k">Phone</span>
            <span>{l.phone || "—"}</span>
            <span className="k">ID proof</span>
            <span>{l.idProofType ? `${l.idProofType} — ${l.idProofNumber}` : "—"}</span>
            <span className="k">Daily wage</span>
            <span>{l.dailyWage ? money(l.dailyWage) : "—"}</span>
            {custom &&
              Object.entries(custom).map(([k, val]) => (
                <KV key={k} k={k} v={String(val)} />
              ))}
          </div>
        </Card>
      )}

      <Card title="Material issued to this labourer">
        {materials.data && materials.data.length > 0 ? (
          <>
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">Total qty</th>
                  <th>Last issued</th>
                  <th className="num">Total value</th>
                </tr>
              </thead>
              <tbody>
                {materials.data.map((x) => (
                  <tr key={x.itemId}>
                    <td>{x.itemName}</td>
                    <td className="num">
                      {num(x.totalQty)} {x.unitSymbol}
                    </td>
                    <td>{date(x.lastDate)}</td>
                    <td className="num">{money(x.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="total-strip">
              <span>{materials.data.length} items</span>
              <span>Lifetime issued value: {money(totalValue)}</span>
            </div>
          </>
        ) : (
          <Empty text="No material issued to this labourer yet (record an OUTGOING movement to them)." />
        )}
      </Card>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <span className="k">{k}</span>
      <span>{v}</span>
    </>
  );
}
