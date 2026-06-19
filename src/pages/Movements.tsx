import { useMemo, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { api, Item, Movement, MovementView, Tag, Unit, Vendor, Labourer, Project, CustomFieldDef } from "../api";
import { Button, Card, ConfirmButton, CustomFields, Empty, Field, Modal, Row, useAsync } from "../components/ui";
import { useSession } from "../lib/session";
import { money, num, date, today, TAG_LABELS } from "../lib/format";

const TAGS: Tag[] = ["INCOMING", "INHOUSE", "OUTGOING"];

const blank = (sessionId?: string | null): Partial<Movement> => ({
  tag: "INCOMING",
  itemId: "",
  quantity: 0,
  unitPrice: 0,
  occurredAt: today(),
  referenceNo: "",
  notes: "",
  custom: {},
  sessionId: sessionId ?? null,
});

export default function Movements() {
  const { active } = useSession();
  const [tagFilter, setTagFilter] = useState<string>("");
  const list = useAsync(() => api.listMovements(tagFilter ? { tag: tagFilter } : undefined), [tagFilter]);
  const items = useAsync(() => api.listItems(), []);
  const units = useAsync(() => api.listUnits(), []);
  const vendors = useAsync(() => api.listVendors(), []);
  const labourers = useAsync(() => api.listLabourers(), []);
  const projects = useAsync(() => api.listProjects(), []);
  const defs = useAsync(() => api.listFieldDefs("movement"), []);

  const [editing, setEditing] = useState<Partial<Movement> | null>(null);

  function openNew() {
    setEditing(blank(active?.id));
  }
  function openEdit(m: MovementView) {
    setEditing({
      id: m.id,
      tag: m.tag,
      itemId: m.itemId,
      vendorId: m.vendorId,
      projectId: m.projectId,
      labourerId: m.labourerId,
      sessionId: m.sessionId,
      quantity: m.quantity,
      unitId: m.unitId,
      unitPrice: m.unitPrice,
      occurredAt: m.occurredAt,
      referenceNo: m.referenceNo,
      notes: m.notes,
      custom: {},
    });
  }

  async function remove(id: string) {
    await api.deleteMovement(id);
    list.reload();
  }

  async function exportCsv() {
    const path = await save({
      defaultPath: "movements.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (path) await api.exportMovementsCsv(path as string);
  }

  return (
    <div>
      <div className="page-head">
        <h1>Movements</h1>
        <div className="toolbar">
          <select className="search" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
            <option value="">All tags</option>
            {TAGS.map((t) => (
              <option key={t} value={t}>
                {TAG_LABELS[t]}
              </option>
            ))}
          </select>
          <Button onClick={exportCsv}>Export CSV</Button>
          <Button variant="primary" onClick={openNew}>
            + Add Movement
          </Button>
        </div>
      </div>

      <Card>
        {list.data && list.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Tag</th>
                <th>Item</th>
                <th className="num">Qty</th>
                <th className="num">Unit price</th>
                <th className="num">Value</th>
                <th>Party</th>
                <th>Ref</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((m) => (
                <tr key={m.id}>
                  <td>{date(m.occurredAt)}</td>
                  <td>
                    <span className={`tag ${m.tag}`}>{TAG_LABELS[m.tag]}</span>
                  </td>
                  <td>{m.itemName}</td>
                  <td className="num">
                    {num(m.quantity)} {m.unitSymbol}
                  </td>
                  <td className="num">{money(m.unitPrice)}</td>
                  <td className="num">{money(m.totalValue)}</td>
                  <td>{m.vendorName || m.labourerName || m.projectName || "—"}</td>
                  <td className="muted">{m.referenceNo || "—"}</td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => openEdit(m)}>
                        Edit
                      </Button>
                      <ConfirmButton onConfirm={() => remove(m.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No movements. Click “Add Movement” to record incoming, in-house or outgoing stock." />
        )}
      </Card>

      {editing && (
        <MovementForm
          value={editing}
          items={items.data ?? []}
          units={units.data ?? []}
          vendors={vendors.data ?? []}
          labourers={labourers.data ?? []}
          projects={projects.data ?? []}
          defs={defs.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function MovementForm({
  value,
  items,
  units,
  vendors,
  labourers,
  projects,
  defs,
  onClose,
  onSaved,
}: {
  value: Partial<Movement>;
  items: Item[];
  units: Unit[];
  vendors: Vendor[];
  labourers: Labourer[];
  projects: Project[];
  defs: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [m, setM] = useState<Partial<Movement>>(value);
  const [recipient, setRecipient] = useState<"project" | "labourer">(
    value.labourerId ? "labourer" : "project"
  );
  const [err, setErr] = useState<string | null>(null);
  const set = (patch: Partial<Movement>) => setM((p) => ({ ...p, ...patch }));
  const total = useMemo(() => (m.quantity || 0) * (m.unitPrice || 0), [m.quantity, m.unitPrice]);

  function pickItem(id: string) {
    const it = items.find((i) => i.id === id);
    set({ itemId: id, unitId: it?.defaultUnitId ?? m.unitId });
  }

  async function submit() {
    try {
      const payload: Partial<Movement> = { ...m };
      if (m.tag === "OUTGOING") {
        if (recipient === "labourer") payload.projectId = null;
        else payload.labourerId = null;
        payload.vendorId = null;
      } else if (m.tag === "INHOUSE") {
        payload.vendorId = null;
        payload.projectId = null;
        payload.labourerId = null;
      } else {
        payload.projectId = null;
        payload.labourerId = null;
      }
      if (m.id) await api.updateMovement(payload);
      else await api.addMovement(payload);
      onSaved();
    } catch (e) {
      setErr(String(e));
    }
  }

  return (
    <Modal title={m.id ? "Edit movement" : "Add movement"} onClose={onClose} wide>
      <Field label="Tag">
        <div className="seg">
          {TAGS.map((t) => (
            <button
              key={t}
              className={(m.tag === t ? "on " : "") + t}
              onClick={() => set({ tag: t })}
              type="button"
            >
              {TAG_LABELS[t]}
            </button>
          ))}
        </div>
      </Field>

      <Row>
        <Field label="Item">
          <select value={m.itemId} onChange={(e) => pickItem(e.target.value)}>
            <option value="">Select item…</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Unit">
          <select value={m.unitId ?? ""} onChange={(e) => set({ unitId: e.target.value })}>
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
        <Field label="Quantity">
          <input
            type="number"
            value={m.quantity ?? 0}
            onChange={(e) => set({ quantity: parseFloat(e.target.value) || 0 })}
          />
        </Field>
        <Field label="Unit price (₹)" hint={`Total: ${money(total)}`}>
          <input
            type="number"
            value={m.unitPrice ?? 0}
            onChange={(e) => set({ unitPrice: parseFloat(e.target.value) || 0 })}
          />
        </Field>
      </Row>

      {m.tag === "INCOMING" && (
        <Field label="Vendor (supplier)">
          <select value={m.vendorId ?? ""} onChange={(e) => set({ vendorId: e.target.value })}>
            <option value="">— none —</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      {m.tag === "OUTGOING" && (
        <>
          <Field label="Issue to">
            <div className="seg">
              <button
                type="button"
                className={recipient === "project" ? "on INHOUSE" : ""}
                onClick={() => setRecipient("project")}
              >
                Project / Site
              </button>
              <button
                type="button"
                className={recipient === "labourer" ? "on INHOUSE" : ""}
                onClick={() => setRecipient("labourer")}
              >
                Labourer
              </button>
            </div>
          </Field>
          {recipient === "project" ? (
            <Field label="Project / Site">
              <select value={m.projectId ?? ""} onChange={(e) => set({ projectId: e.target.value })}>
                <option value="">— none —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Labourer (recipient)">
              <select value={m.labourerId ?? ""} onChange={(e) => set({ labourerId: e.target.value })}>
                <option value="">— none —</option>
                {labourers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} {l.skill ? `(${l.skill})` : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}

      <Row>
        <Field label="Reference no.">
          <input value={m.referenceNo ?? ""} onChange={(e) => set({ referenceNo: e.target.value })} />
        </Field>
        <Field label="Date">
          <input
            type="date"
            value={(m.occurredAt ?? "").slice(0, 10)}
            onChange={(e) => set({ occurredAt: e.target.value })}
          />
        </Field>
      </Row>

      <Field label="Notes">
        <textarea rows={2} value={m.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} />
      </Field>

      <CustomFields defs={defs} value={m.custom ?? {}} onChange={(c) => set({ custom: c })} />

      {err && <div className="warn">{err}</div>}
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
