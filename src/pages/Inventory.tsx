import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { api, Item, Unit, CustomFieldDef } from "../api";
import { Button, Card, ConfirmButton, CustomFields, Empty, Field, Modal, Row, useAsync } from "../components/ui";
import { money, num } from "../lib/format";

export default function Inventory() {
  const balances = useAsync(() => api.getBalances(), []);
  const items = useAsync(() => api.listItems(), []);
  const units = useAsync(() => api.listUnits(), []);
  const defs = useAsync(() => api.listFieldDefs("item"), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Partial<Item> | null>(null);

  const rows = (balances.data ?? []).filter(
    (b) =>
      b.name.toLowerCase().includes(q.toLowerCase()) ||
      b.category.toLowerCase().includes(q.toLowerCase())
  );
  const totalWorth = rows.reduce((s, b) => s + b.value, 0);

  function editItem(itemId: string) {
    const it = items.data?.find((i) => i.id === itemId);
    if (it) setEditing(it);
  }
  async function remove(itemId: string) {
    await api.deleteItem(itemId);
    balances.reload();
    items.reload();
  }
  async function exportCsv() {
    const path = await save({
      defaultPath: "inventory.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (path) await api.exportBalancesCsv(path as string);
  }

  return (
    <div>
      <div className="page-head">
        <h1>Inventory</h1>
        <div className="toolbar">
          <input
            className="search"
            placeholder="Search items…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button onClick={exportCsv}>Export CSV</Button>
          <Button variant="primary" onClick={() => setEditing({ custom: {}, reorderLevel: 0 })}>
            + Add Item
          </Button>
        </div>
      </div>

      <Card>
        {rows.length > 0 ? (
          <>
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th className="num">On hand</th>
                  <th className="num">Avg cost</th>
                  <th className="num">Value</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.itemId}>
                    <td>
                      {b.name} {b.lowStock && <span className="warn">⚠ low</span>}
                    </td>
                    <td>{b.category || "—"}</td>
                    <td className="num">
                      {num(b.currentQty)} {b.unitSymbol}
                    </td>
                    <td className="num">{money(b.avgUnitCost)}</td>
                    <td className="num">{money(b.value)}</td>
                    <td>
                      <div className="row-actions">
                        <Button variant="ghost" onClick={() => editItem(b.itemId)}>
                          Edit
                        </Button>
                        <ConfirmButton onConfirm={() => remove(b.itemId)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="total-strip">
              <span>{rows.length} items</span>
              <span>Total worth: {money(totalWorth)}</span>
            </div>
          </>
        ) : (
          <Empty text="No items yet. Add your first material (e.g. OPC 53 Cement)." />
        )}
      </Card>

      {editing && (
        <ItemForm
          value={editing}
          units={units.data ?? []}
          defs={defs.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            items.reload();
            balances.reload();
          }}
        />
      )}
    </div>
  );
}

function ItemForm({
  value,
  units,
  defs,
  onClose,
  onSaved,
}: {
  value: Partial<Item>;
  units: Unit[];
  defs: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [it, setIt] = useState<Partial<Item>>(value);
  const set = (p: Partial<Item>) => setIt((x) => ({ ...x, ...p }));
  async function submit() {
    if (!it.name) return;
    await api.upsertItem(it);
    onSaved();
  }
  return (
    <Modal title={it.id ? "Edit item" : "Add item"} onClose={onClose} wide>
      <Row>
        <Field label="Name">
          <input value={it.name ?? ""} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Code">
          <input value={it.code ?? ""} onChange={(e) => set({ code: e.target.value })} />
        </Field>
      </Row>
      <Row>
        <Field label="Category">
          <input
            value={it.category ?? ""}
            onChange={(e) => set({ category: e.target.value })}
            placeholder="Cement / Steel / Aggregate…"
          />
        </Field>
        <Field label="Default unit">
          <select value={it.defaultUnitId ?? ""} onChange={(e) => set({ defaultUnitId: e.target.value })}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.symbol})
              </option>
            ))}
          </select>
        </Field>
      </Row>
      <Row>
        <Field label="Reorder level" hint="Flag as low stock at/below this qty">
          <input
            type="number"
            value={it.reorderLevel ?? 0}
            onChange={(e) => set({ reorderLevel: parseFloat(e.target.value) || 0 })}
          />
        </Field>
        <div />
      </Row>
      <Field label="Description">
        <textarea rows={2} value={it.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <CustomFields defs={defs} value={it.custom ?? {}} onChange={(c) => set({ custom: c })} />
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
