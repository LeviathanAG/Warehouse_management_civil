import { useState } from "react";
import { Link } from "react-router-dom";
import { api, Vendor, CustomFieldDef } from "../api";
import { Button, Card, ConfirmButton, CustomFields, Empty, Field, Modal, Row, useAsync } from "../components/ui";

export default function Vendors() {
  const list = useAsync(() => api.listVendors(), []);
  const defs = useAsync(() => api.listFieldDefs("vendor"), []);
  const [editing, setEditing] = useState<Partial<Vendor> | null>(null);

  async function remove(id: string) {
    await api.deleteVendor(id);
    list.reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Vendors</h1>
        <Button variant="primary" onClick={() => setEditing({ custom: {}, rating: 0 })}>
          + Add Vendor
        </Button>
      </div>

      <Card>
        {list.data && list.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Phone</th>
                <th>GSTIN</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link to={`/vendors/${v.id}`}>{v.name}</Link>
                  </td>
                  <td>{v.contactPerson || "—"}</td>
                  <td>{v.phone || "—"}</td>
                  <td className="muted">{v.gstin || "—"}</td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => setEditing(v)}>
                        Edit
                      </Button>
                      <ConfirmButton onConfirm={() => remove(v.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No vendors yet. Add your material suppliers here." />
        )}
      </Card>

      {editing && (
        <VendorForm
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

function VendorForm({
  value,
  defs,
  onClose,
  onSaved,
}: {
  value: Partial<Vendor>;
  defs: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState<Partial<Vendor>>(value);
  const set = (p: Partial<Vendor>) => setV((x) => ({ ...x, ...p }));
  async function submit() {
    if (!v.name) return;
    await api.upsertVendor(v);
    onSaved();
  }
  return (
    <Modal title={v.id ? "Edit vendor" : "Add vendor"} onClose={onClose} wide>
      <Row>
        <Field label="Name">
          <input value={v.name ?? ""} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Contact person">
          <input value={v.contactPerson ?? ""} onChange={(e) => set({ contactPerson: e.target.value })} />
        </Field>
      </Row>
      <Row>
        <Field label="Phone">
          <input value={v.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="Email">
          <input value={v.email ?? ""} onChange={(e) => set({ email: e.target.value })} />
        </Field>
      </Row>
      <Row>
        <Field label="GSTIN / Tax ID">
          <input value={v.gstin ?? ""} onChange={(e) => set({ gstin: e.target.value })} />
        </Field>
        <Field label="Rating (0–5)">
          <input
            type="number"
            min={0}
            max={5}
            value={v.rating ?? 0}
            onChange={(e) => set({ rating: parseFloat(e.target.value) || 0 })}
          />
        </Field>
      </Row>
      <Field label="Address">
        <textarea rows={2} value={v.address ?? ""} onChange={(e) => set({ address: e.target.value })} />
      </Field>
      <CustomFields defs={defs} value={v.custom ?? {}} onChange={(c) => set({ custom: c })} />
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
