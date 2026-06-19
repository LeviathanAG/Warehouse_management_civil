import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { api, CustomFieldDef, Unit } from "../api";
import { Button, Card, ConfirmButton, Empty, Field, Modal, Row, useAsync } from "../components/ui";
import {
  DASHBOARD_WIDGETS,
  DashboardConfig,
  getDashboardConfig,
  setDashboardConfig,
} from "../lib/dashboardConfig";

const ENTITIES = ["item", "vendor", "labourer", "movement", "project"];
const TYPES = ["text", "number", "date", "bool", "select"];

export default function Settings() {
  return (
    <div>
      <div className="page-head">
        <h1>Settings</h1>
      </div>
      <DashboardCard />
      <UnitsCard />
      <CustomFieldsCard />
      <DatabaseCard />
    </div>
  );
}

function DashboardCard() {
  const [cfg, setCfg] = useState<DashboardConfig>(getDashboardConfig());
  function toggle(key: string) {
    const next = { ...cfg, [key]: !cfg[key] };
    setCfg(next);
    setDashboardConfig(next);
  }
  const groups = ["KPI", "Chart", "Table"] as const;
  return (
    <Card title="Dashboard">
      <p className="muted" style={{ marginTop: 0 }}>
        Choose what the Dashboard shows. Changes apply when you open the Dashboard.
      </p>
      {groups.map((g) => (
        <div key={g}>
          <div className="section-sep">{g === "KPI" ? "Stat cards" : g + "s"}</div>
          <div className="toggle-grid">
            {DASHBOARD_WIDGETS.filter((w) => w.group === g).map((w) => (
              <label key={w.key} className="toggle-row">
                <input type="checkbox" checked={!!cfg[w.key]} onChange={() => toggle(w.key)} />
                <span>{w.label}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}

function UnitsCard() {
  const list = useAsync(() => api.listUnits(), []);
  const [editing, setEditing] = useState<Partial<Unit> | null>(null);

  async function remove(id: string) {
    await api.deleteUnit(id);
    list.reload();
  }
  return (
    <Card
      title="Units of measure"
      actions={
        <Button variant="primary" onClick={() => setEditing({ kind: "count" })}>
          + Add Unit
        </Button>
      }
    >
      {list.data && list.data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Symbol</th>
              <th>Kind</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.symbol}</td>
                <td>
                  <span className="pill">{u.kind}</span>
                </td>
                <td>
                  <div className="row-actions">
                    <Button variant="ghost" onClick={() => setEditing(u)}>
                      Edit
                    </Button>
                    <ConfirmButton onConfirm={() => remove(u.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty text="No units." />
      )}

      {editing && (
        <Modal title={editing.id ? "Edit unit" : "Add unit"} onClose={() => setEditing(null)}>
          <Row>
            <Field label="Name">
              <input
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </Field>
            <Field label="Symbol">
              <input
                value={editing.symbol ?? ""}
                onChange={(e) => setEditing({ ...editing, symbol: e.target.value })}
              />
            </Field>
          </Row>
          <Field label="Kind">
            <select
              value={editing.kind ?? "count"}
              onChange={(e) => setEditing({ ...editing, kind: e.target.value })}
            >
              {["count", "weight", "volume", "length", "other"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
          <div className="modal-foot">
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={async () => {
                if (!editing.name) return;
                await api.upsertUnit(editing);
                setEditing(null);
                list.reload();
              }}
            >
              Save
            </Button>
          </div>
        </Modal>
      )}
    </Card>
  );
}

function CustomFieldsCard() {
  const list = useAsync(() => api.listFieldDefs(), []);
  const [editing, setEditing] = useState<Partial<CustomFieldDef> | null>(null);

  async function remove(id: string) {
    await api.deleteFieldDef(id);
    list.reload();
  }
  return (
    <Card
      title="Custom fields (configurable data)"
      actions={
        <Button
          variant="primary"
          onClick={() => setEditing({ entity: "item", dataType: "text", options: [], required: false })}
        >
          + Add Field
        </Button>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        Define extra fields for any entity — they appear automatically on that entity's form.
      </p>
      {list.data && list.data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Entity</th>
              <th>Label</th>
              <th>Key</th>
              <th>Type</th>
              <th>Required</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((d) => (
              <tr key={d.id}>
                <td>
                  <span className="pill">{d.entity}</span>
                </td>
                <td>{d.label}</td>
                <td className="muted">{d.key}</td>
                <td>{d.dataType}</td>
                <td>{d.required ? "yes" : "—"}</td>
                <td>
                  <div className="row-actions">
                    <Button variant="ghost" onClick={() => setEditing(d)}>
                      Edit
                    </Button>
                    <ConfirmButton onConfirm={() => remove(d.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty text="No custom fields defined yet." />
      )}

      {editing && (
        <FieldDefForm
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
    </Card>
  );
}

function FieldDefForm({
  value,
  onClose,
  onSaved,
}: {
  value: Partial<CustomFieldDef>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [d, setD] = useState<Partial<CustomFieldDef>>(value);
  const [optionsText, setOptionsText] = useState((value.options ?? []).join(", "));
  const set = (p: Partial<CustomFieldDef>) => setD((x) => ({ ...x, ...p }));

  async function submit() {
    if (!d.label || !d.key) return;
    const payload = {
      ...d,
      options: d.dataType === "select" ? optionsText.split(",").map((s) => s.trim()).filter(Boolean) : [],
    };
    await api.upsertFieldDef(payload);
    onSaved();
  }
  return (
    <Modal title={d.id ? "Edit field" : "Add custom field"} onClose={onClose}>
      <Row>
        <Field label="Applies to">
          <select value={d.entity} onChange={(e) => set({ entity: e.target.value })}>
            {ENTITIES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Type">
          <select value={d.dataType} onChange={(e) => set({ dataType: e.target.value as any })}>
            {TYPES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </Row>
      <Row>
        <Field label="Label" hint="Shown on the form">
          <input value={d.label ?? ""} onChange={(e) => set({ label: e.target.value })} />
        </Field>
        <Field label="Key" hint="machine name, e.g. grade">
          <input value={d.key ?? ""} onChange={(e) => set({ key: e.target.value })} />
        </Field>
      </Row>
      {d.dataType === "select" && (
        <Field label="Options (comma separated)">
          <input value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
        </Field>
      )}
      <Field label="Required">
        <input type="checkbox" checked={!!d.required} onChange={(e) => set({ required: e.target.checked })} />
      </Field>
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}

function DatabaseCard() {
  const loc = useAsync(() => api.dbLocation(), []);
  const [msg, setMsg] = useState("");

  async function backup() {
    const path = await save({
      defaultPath: "warehouse-backup.db",
      filters: [{ name: "SQLite DB", extensions: ["db"] }],
    });
    if (path) {
      await api.exportDatabase(path as string);
      setMsg("Backup saved to " + path);
    }
  }
  return (
    <Card title="Database & backup">
      <div className="kv">
        <span className="k">Data file</span>
        <span className="muted">{loc.data ?? "…"}</span>
      </div>
      <p className="muted">
        All data is stored locally in this single SQLite file. Copy it to back up or move the app to
        another machine.
      </p>
      <Button variant="primary" onClick={backup}>
        Save a backup copy…
      </Button>
      {msg && <p className="muted">{msg}</p>}
    </Card>
  );
}
