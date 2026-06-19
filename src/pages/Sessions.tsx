import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { api } from "../api";
import { Button, Card, ConfirmButton, Empty, Field, Modal, StatusBadge, useAsync } from "../components/ui";
import { useSession } from "../lib/session";
import { date } from "../lib/format";

export default function Sessions() {
  const list = useAsync(() => api.listSessions(), []);
  const { active, setActive, refresh } = useSession();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);

  async function create() {
    if (!name.trim()) return;
    const s = await api.upsertSession({ name: name.trim(), status: "open" });
    setName("");
    setAdding(false);
    await refresh();
    list.reload();
    setActive(s.id);
  }
  async function close(id: string) {
    await api.closeSession(id);
    await refresh();
    list.reload();
  }
  async function remove(id: string) {
    await api.deleteSession(id);
    await refresh();
    list.reload();
  }
  async function exportSession(id: string) {
    const path = await save({
      defaultPath: "session.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (path) await api.exportMovementsCsv(path as string, id);
  }

  return (
    <div>
      <div className="page-head">
        <h1>Sessions</h1>
        <Button variant="primary" onClick={() => setAdding(true)}>
          + New Session
        </Button>
      </div>

      <Card>
        {list.data && list.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Opened</th>
                <th>Closed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.name}{" "}
                    {active?.id === s.id && <span className="badge blue">active</span>}
                  </td>
                  <td>
                    <StatusBadge status={s.status} />
                  </td>
                  <td>{date(s.openedAt)}</td>
                  <td>{s.closedAt ? date(s.closedAt) : "—"}</td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => setActive(s.id)}>
                        Set active
                      </Button>
                      <Button variant="ghost" onClick={() => exportSession(s.id)}>
                        Export
                      </Button>
                      {s.status === "open" && (
                        <Button variant="ghost" onClick={() => close(s.id)}>
                          Close
                        </Button>
                      )}
                      <ConfirmButton onConfirm={() => remove(s.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No sessions." />
        )}
      </Card>

      {adding && (
        <Modal title="New session" onClose={() => setAdding(false)}>
          <Field label="Session name" hint="e.g. “June 2026 intake”, “Project Alpha stock-take”">
            <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <div className="modal-foot">
            <Button onClick={() => setAdding(false)}>Cancel</Button>
            <Button variant="primary" onClick={create}>
              Create
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
