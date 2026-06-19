import { ReactNode, useEffect, useState } from "react";
import { CustomFieldDef, Json } from "../api";
import { statusColor } from "../lib/format";

// ---- Colored status badge ---------------------------------------------------
export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusColor(status)}`}>{status}</span>;
}

// ---- Modal ------------------------------------------------------------------
export function Modal({
  title,
  children,
  onClose,
  wide,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: wide ? 760 : 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

// ---- Form field -------------------------------------------------------------
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="form-row">{children}</div>;
}

// ---- Buttons ----------------------------------------------------------------
export function Button({
  children,
  variant = "default",
  ...rest
}: { children: ReactNode; variant?: "primary" | "default" | "danger" | "ghost" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`btn btn-${variant}`} {...rest}>
      {children}
    </button>
  );
}

export function ConfirmButton({ onConfirm, label = "Delete" }: { onConfirm: () => void; label?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      variant={armed ? "danger" : "ghost"}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
    >
      {armed ? "Confirm?" : label}
    </Button>
  );
}

// ---- Card / KPI -------------------------------------------------------------
export function Card({ children, title, actions }: { children: ReactNode; title?: string; actions?: ReactNode }) {
  return (
    <div className="card">
      {(title || actions) && (
        <div className="card-head">
          {title && <h3>{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function Kpi({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="kpi" style={accent ? { borderTopColor: accent } : undefined}>
      <div className="kpi-value">{value}</div>
      <div className="kpi-label">{label}</div>
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

// ---- Dynamic custom fields --------------------------------------------------
export function CustomFields({
  defs,
  value,
  onChange,
}: {
  defs: CustomFieldDef[];
  value: Json;
  onChange: (v: Json) => void;
}) {
  if (defs.length === 0) return null;
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  return (
    <>
      <div className="section-sep">Custom fields</div>
      {defs.map((d) => (
        <Field key={d.id} label={d.label + (d.required ? " *" : "")}>
          {d.dataType === "bool" ? (
            <input
              type="checkbox"
              checked={!!value[d.key]}
              onChange={(e) => set(d.key, e.target.checked)}
            />
          ) : d.dataType === "select" ? (
            <select value={value[d.key] ?? ""} onChange={(e) => set(d.key, e.target.value)}>
              <option value="">—</option>
              {(d.options || []).map((o: any) => (
                <option key={String(o)} value={String(o)}>
                  {String(o)}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={d.dataType === "number" ? "number" : d.dataType === "date" ? "date" : "text"}
              value={value[d.key] ?? ""}
              onChange={(e) =>
                set(d.key, d.dataType === "number" ? parseFloat(e.target.value) || 0 : e.target.value)
              }
            />
          )}
        </Field>
      ))}
    </>
  );
}

// ---- async data hook --------------------------------------------------------
export function useAsync<T>(fn: () => Promise<T>, deps: any[] = []): {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fn()
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(String(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, loading, error, reload: () => setTick((t) => t + 1) };
}
