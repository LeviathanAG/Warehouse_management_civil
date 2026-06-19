import { useState } from "react";
import { Link } from "react-router-dom";
import { api, Labourer, Project, CustomFieldDef } from "../api";
import { Button, Card, ConfirmButton, CustomFields, Empty, Field, Modal, Row, useAsync } from "../components/ui";
import { money } from "../lib/format";

export default function Labourers() {
  const list = useAsync(() => api.listLabourers(), []);
  const projects = useAsync(() => api.listProjects(), []);
  const defs = useAsync(() => api.listFieldDefs("labourer"), []);
  const [editing, setEditing] = useState<Partial<Labourer> | null>(null);

  async function remove(id: string) {
    await api.deleteLabourer(id);
    list.reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Labourers</h1>
        <Button variant="primary" onClick={() => setEditing({ custom: {}, dailyWage: 0 })}>
          + Add Labourer
        </Button>
      </div>

      <Card>
        {list.data && list.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Skill</th>
                <th>Phone</th>
                <th>ID proof</th>
                <th className="num">Daily wage</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link to={`/labourers/${l.id}`}>{l.name}</Link>
                  </td>
                  <td>{l.skill || "—"}</td>
                  <td>{l.phone || "—"}</td>
                  <td className="muted">
                    {l.idProofType ? `${l.idProofType} ${l.idProofNumber}` : "—"}
                  </td>
                  <td className="num">{l.dailyWage ? money(l.dailyWage) : "—"}</td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => setEditing(l)}>
                        Edit
                      </Button>
                      <ConfirmButton onConfirm={() => remove(l.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No labourers yet. Add workers who receive material here." />
        )}
      </Card>

      {editing && (
        <LabourerForm
          value={editing}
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

function LabourerForm({
  value,
  projects,
  defs,
  onClose,
  onSaved,
}: {
  value: Partial<Labourer>;
  projects: Project[];
  defs: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [l, setL] = useState<Partial<Labourer>>(value);
  const set = (p: Partial<Labourer>) => setL((x) => ({ ...x, ...p }));
  async function submit() {
    if (!l.name) return;
    await api.upsertLabourer(l);
    onSaved();
  }
  return (
    <Modal title={l.id ? "Edit labourer" : "Add labourer"} onClose={onClose} wide>
      <Row>
        <Field label="Name">
          <input value={l.name ?? ""} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Skill / role">
          <input
            value={l.skill ?? ""}
            onChange={(e) => set({ skill: e.target.value })}
            placeholder="Mason / Helper / Carpenter…"
          />
        </Field>
      </Row>
      <Row>
        <Field label="Phone">
          <input value={l.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="Daily wage (₹)">
          <input
            type="number"
            value={l.dailyWage ?? 0}
            onChange={(e) => set({ dailyWage: parseFloat(e.target.value) || 0 })}
          />
        </Field>
      </Row>
      <Row>
        <Field label="ID proof type">
          <input
            value={l.idProofType ?? ""}
            onChange={(e) => set({ idProofType: e.target.value })}
            placeholder="Aadhaar / PAN / Voter ID"
          />
        </Field>
        <Field label="ID proof number">
          <input value={l.idProofNumber ?? ""} onChange={(e) => set({ idProofNumber: e.target.value })} />
        </Field>
      </Row>
      <Field label="Current project / site">
        <select value={l.projectId ?? ""} onChange={(e) => set({ projectId: e.target.value })}>
          <option value="">—</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <CustomFields defs={defs} value={l.custom ?? {}} onChange={(c) => set({ custom: c })} />
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
