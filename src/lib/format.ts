export function money(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);
}

export function num(n: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n || 0);
}

export function date(s?: string | null): string {
  if (!s) return "—";
  const d = new Date(s.length <= 10 ? s + "T00:00:00" : s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export const TAG_COLORS: Record<string, string> = {
  INCOMING: "#16a34a",
  INHOUSE: "#2563eb",
  OUTGOING: "#d97706",
};

export const TAG_LABELS: Record<string, string> = {
  INCOMING: "Incoming",
  INHOUSE: "In-house",
  OUTGOING: "Outgoing",
};

// Map a status string to a badge color class.
export function statusColor(status: string): "green" | "amber" | "red" | "gray" | "blue" {
  switch ((status || "").toLowerCase()) {
    case "open":
    case "active":
      return "green";
    case "on-hold":
    case "paused":
      return "amber";
    case "closed":
      return "gray";
    case "cancelled":
      return "red";
    default:
      return "blue";
  }
}
