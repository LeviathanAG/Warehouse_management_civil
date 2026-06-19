import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Card, Empty, useAsync } from "../components/ui";
import { money, num, date } from "../lib/format";

export default function VendorDetail() {
  const { id } = useParams<{ id: string }>();
  const vendor = useAsync(() => api.getVendor(id!), [id]);
  const supplies = useAsync(() => api.getVendorSupplies(id!), [id]);
  const v = vendor.data;

  const totalValue = (supplies.data ?? []).reduce((s, l) => s + l.totalValue, 0);
  const custom = v?.custom && Object.keys(v.custom).length > 0 ? v.custom : null;

  return (
    <div>
      <div className="page-head">
        <h1>{v?.name ?? "Vendor"}</h1>
        <Link to="/vendors">← Back to vendors</Link>
      </div>

      {v && (
        <Card title="Details">
          <div className="kv">
            <span className="k">Contact</span>
            <span>{v.contactPerson || "—"}</span>
            <span className="k">Phone</span>
            <span>{v.phone || "—"}</span>
            <span className="k">Email</span>
            <span>{v.email || "—"}</span>
            <span className="k">GSTIN</span>
            <span>{v.gstin || "—"}</span>
            <span className="k">Rating</span>
            <span>{v.rating ? `${v.rating} / 5` : "—"}</span>
            <span className="k">Address</span>
            <span>{v.address || "—"}</span>
            {custom &&
              Object.entries(custom).map(([k, val]) => (
                <Fragmentish key={k} k={k} v={String(val)} />
              ))}
          </div>
        </Card>
      )}

      <Card title="Supplied to warehouse">
        {supplies.data && supplies.data.length > 0 ? (
          <>
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">Total qty</th>
                  <th>Last supply</th>
                  <th className="num">Total value</th>
                </tr>
              </thead>
              <tbody>
                {supplies.data.map((l) => (
                  <tr key={l.itemId}>
                    <td>{l.itemName}</td>
                    <td className="num">
                      {num(l.totalQty)} {l.unitSymbol}
                    </td>
                    <td>{date(l.lastDate)}</td>
                    <td className="num">{money(l.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="total-strip">
              <span>{supplies.data.length} items</span>
              <span>Lifetime spend: {money(totalValue)}</span>
            </div>
          </>
        ) : (
          <Empty text="No incoming stock recorded from this vendor yet." />
        )}
      </Card>
    </div>
  );
}

function Fragmentish({ k, v }: { k: string; v: string }) {
  return (
    <>
      <span className="k">{k}</span>
      <span>{v}</span>
    </>
  );
}
