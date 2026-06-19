import { useState } from "react";
import { api, Project, CustomFieldDef } from "../api";
import { Button, Card, ConfirmButton, CustomFields, Empty, Field, Modal, Row, StatusBadge, useAsync } from "../components/ui";

export default function Projects() {
  const list = useAsync(() => api.listProjects(), []);
  const defs = useAsync(() => api.listFieldDefs("project"), []);
  const [editing, setEditing] = useState<Partial<Project> | null>(null);

  async function remove(id: string) {
    await api.deleteProject(id);
    list.reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Projects / Sites</h1>
        <Button variant="primary" onClick={() => setEditing({ custom: {}, status: "open" })}>
          + Add Project
        </Button>
      </div>

      <Card>
        {list.data && list.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Location</th>
                <th>Client</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.location || "—"}</td>
                  <td>{p.client || "—"}</td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => setEditing(p)}>
                        Edit
                      </Button>
                      <ConfirmButton onConfirm={() => remove(p.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No projects yet. Add sites that consume material." />
        )}
      </Card>

      {editing && (
        <ProjectForm
          value={editing}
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

function ProjectForm({
  value,
  defs,
  onClose,
  onSaved,
}: {
  value: Partial<Project>;
  defs: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [p, setP] = useState<Partial<Project>>(value);
  const set = (x: Partial<Project>) => setP((o) => ({ ...o, ...x }));
  async function submit() {
    if (!p.name) return;
    await api.upsertProject(p);
    onSaved();
  }
  return (
    <Modal title={p.id ? "Edit project" : "Add project"} onClose={onClose} wide>
      <Row>
        <Field label="Name">
          <input value={p.name ?? ""} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Status">
          <select value={p.status ?? "open"} onChange={(e) => set({ status: e.target.value })}>
            <option value="open">open</option>
            <option value="on-hold">on-hold</option>
            <option value="closed">closed</option>
          </select>
        </Field>
      </Row>
      <Row>
        <Field label="Location">
          <input value={p.location ?? ""} onChange={(e) => set({ location: e.target.value })} />
        </Field>
        <Field label="Client">
          <input value={p.client ?? ""} onChange={(e) => set({ client: e.target.value })} />
        </Field>
      </Row>
      <CustomFields defs={defs} value={p.custom ?? {}} onChange={(c) => set({ custom: c })} />
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
