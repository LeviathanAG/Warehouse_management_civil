import { invoke } from "@tauri-apps/api/core";

// ---- Types (mirror Rust models, camelCase) ----------------------------------

export type Json = Record<string, any>;

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  kind: string;
}

export interface Item {
  id: string;
  code: string;
  name: string;
  category: string;
  defaultUnitId?: string | null;
  reorderLevel: number;
  description: string;
  custom: Json;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  rating: number;
  custom: Json;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Labourer {
  id: string;
  name: string;
  phone: string;
  skill: string;
  idProofType: string;
  idProofNumber: string;
  dailyWage: number;
  projectId?: string | null;
  custom: Json;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  location: string;
  client: string;
  status: string;
  custom: Json;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Tag = "INCOMING" | "INHOUSE" | "OUTGOING";

export interface Movement {
  id: string;
  tag: Tag;
  itemId: string;
  vendorId?: string | null;
  projectId?: string | null;
  labourerId?: string | null;
  sessionId?: string | null;
  quantity: number;
  unitId?: string | null;
  unitPrice: number;
  totalValue: number;
  referenceNo: string;
  occurredAt: string;
  notes: string;
  custom: Json;
  createdAt: string;
}

export interface MovementView {
  id: string;
  tag: Tag;
  itemId: string;
  itemName: string;
  vendorId?: string | null;
  vendorName?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  labourerId?: string | null;
  labourerName?: string | null;
  sessionId?: string | null;
  quantity: number;
  unitId?: string | null;
  unitSymbol: string;
  unitPrice: number;
  totalValue: number;
  referenceNo: string;
  occurredAt: string;
  notes: string;
}

export interface Session {
  id: string;
  name: string;
  status: string;
  openedAt: string;
  closedAt?: string | null;
  notes: string;
}

export interface CustomFieldDef {
  id: string;
  entity: string;
  key: string;
  label: string;
  dataType: "text" | "number" | "date" | "bool" | "select";
  options: any[];
  required: boolean;
  sortOrder: number;
}

export interface Balance {
  itemId: string;
  name: string;
  category: string;
  unitSymbol: string;
  currentQty: number;
  avgUnitCost: number;
  value: number;
  reorderLevel: number;
  lowStock: boolean;
}

export interface DashboardStats {
  totalItems: number;
  totalQty: number;
  totalWorth: number;
  lowStockCount: number;
  incomingValue: number;
  outgoingValue: number;
}

export interface ChartPoint {
  label: string;
  value: number;
}
export interface MonthlyFlow {
  label: string;
  incoming: number;
  outgoing: number;
}
export interface SupplyLine {
  itemId: string;
  itemName: string;
  totalQty: number;
  unitSymbol: string;
  lastDate: string;
  totalValue: number;
}

// ---- Command wrappers -------------------------------------------------------

export const api = {
  // units
  listUnits: () => invoke<Unit[]>("list_units"),
  upsertUnit: (unit: Partial<Unit>) => invoke<Unit>("upsert_unit", { unit }),
  deleteUnit: (id: string) => invoke<void>("delete_unit", { id }),

  // items
  listItems: () => invoke<Item[]>("list_items"),
  upsertItem: (item: Partial<Item>) => invoke<Item>("upsert_item", { item }),
  deleteItem: (id: string) => invoke<void>("delete_item", { id }),

  // vendors
  listVendors: () => invoke<Vendor[]>("list_vendors"),
  getVendor: (id: string) => invoke<Vendor>("get_vendor", { id }),
  upsertVendor: (vendor: Partial<Vendor>) => invoke<Vendor>("upsert_vendor", { vendor }),
  deleteVendor: (id: string) => invoke<void>("delete_vendor", { id }),
  getVendorSupplies: (id: string) => invoke<SupplyLine[]>("get_vendor_supplies", { id }),

  // labourers
  listLabourers: () => invoke<Labourer[]>("list_labourers"),
  getLabourer: (id: string) => invoke<Labourer>("get_labourer", { id }),
  upsertLabourer: (lab: Partial<Labourer>) => invoke<Labourer>("upsert_labourer", { lab }),
  deleteLabourer: (id: string) => invoke<void>("delete_labourer", { id }),
  getLabourerMaterials: (id: string) => invoke<SupplyLine[]>("get_labourer_materials", { id }),

  // projects
  listProjects: () => invoke<Project[]>("list_projects"),
  upsertProject: (p: Partial<Project>) => invoke<Project>("upsert_project", { p }),
  deleteProject: (id: string) => invoke<void>("delete_project", { id }),

  // movements
  listMovements: (filter?: { tag?: string; itemId?: string; sessionId?: string; limit?: number }) =>
    invoke<MovementView[]>("list_movements", { filter: filter ?? null }),
  addMovement: (m: Partial<Movement>) => invoke<Movement>("add_movement", { m }),
  updateMovement: (m: Partial<Movement>) => invoke<Movement>("update_movement", { m }),
  deleteMovement: (id: string) => invoke<void>("delete_movement", { id }),

  // inventory + dashboard
  getBalances: () => invoke<Balance[]>("get_balances"),
  getDashboardStats: () => invoke<DashboardStats>("get_dashboard_stats"),

  // reports
  reportMonthlyFlow: () => invoke<MonthlyFlow[]>("report_monthly_flow"),
  reportSpendByVendor: () => invoke<ChartPoint[]>("report_spend_by_vendor"),
  reportValueByCategory: () => invoke<ChartPoint[]>("report_value_by_category"),

  // sessions
  listSessions: () => invoke<Session[]>("list_sessions"),
  upsertSession: (s: Partial<Session>) => invoke<Session>("upsert_session", { s }),
  closeSession: (id: string) => invoke<void>("close_session", { id }),
  deleteSession: (id: string) => invoke<void>("delete_session", { id }),

  // custom fields
  listFieldDefs: (entity?: string) =>
    invoke<CustomFieldDef[]>("list_field_defs", { entity: entity ?? null }),
  upsertFieldDef: (def: Partial<CustomFieldDef>) => invoke<CustomFieldDef>("upsert_field_def", { def }),
  deleteFieldDef: (id: string) => invoke<void>("delete_field_def", { id }),

  // export / backup
  exportMovementsCsv: (path: string, sessionId?: string) =>
    invoke<string>("export_movements_csv", { path, sessionId: sessionId ?? null }),
  exportBalancesCsv: (path: string) => invoke<string>("export_balances_csv", { path }),
  exportDatabase: (path: string) => invoke<string>("export_database", { path }),
  dbLocation: () => invoke<string>("db_location"),
};
