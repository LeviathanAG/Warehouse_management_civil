# Civil Warehouse — Inventory Management System
### Architecture & Design Document

**Status:** Draft v1
**Target platform:** Windows desktop (single `.exe` / `.msi` installer)
**Stack:** Tauri (Rust core) + React + TypeScript (UI) + SQLite (local DB)
**Mode:** Offline-first, single-machine. Multi-user / sync is a future phase.

---

## 1. Purpose & Scope

A desktop application to track civil-engineering warehouse materials (cement,
steel/TMT, sand, aggregate, bricks, pipes, fittings, etc.) through three
lifecycle states and to report on stock levels, value, and vendor activity.

### 1.1 Core requirements (from brief)

| # | Requirement | How it's met |
|---|-------------|--------------|
| R1 | 3 tags: **Incoming, In-house, Outgoing** | `tag` enum on every stock movement |
| R2 | Detailed stats | Dashboard + Reports module (KPIs, charts, time-series) |
| R3 | Vendor details | `vendor` entity, fully editable |
| R4 | Which vendor supplied which stock | `movement.vendor_id` → vendor↔item reports |
| R5 | Inputs in units / weight / numbers / etc. | `unit_of_measure` table (configurable) |
| R6 | Session management, saving, exporting | `session` entity + export/import (JSON/CSV/Excel/PDF) |
| R7 | Allow inputs for **any kind of data** | Custom fields (JSON columns) on items/vendors/movements |
| R8 | Vendor data fully configurable | Custom field definitions per entity |
| R9 | Total items left, total worth displayable | Derived `inventory_balance` view + dashboard KPIs |
| R10 | Windows `.exe` | `tauri build` → NSIS `.exe` + `.msi` |
| R11 | **Labourer identity** + what material went to them | `labourer` entity + `movement.labourer_id` → labourer↔item reports |
| R12 | **All data editable** | Every record (items, vendors, labourers, movements…) is editable; changes recorded in `audit_log` |

### 1.2 The three tags — what they mean

- **INCOMING** — material received *into* the warehouse (usually from a vendor; a purchase/GRN). Increases stock.
- **IN-HOUSE** — material currently held / internal adjustments and transfers (stock-take corrections, damage write-offs, relocation between racks/sites). Net-neutral or corrective.
- **OUTGOING** — material issued *out* of the warehouse to a project/site, or **to a labourer**. Decreases stock.

> Current quantity of an item = Σ(INCOMING qty) ± Σ(IN-HOUSE adjustments) − Σ(OUTGOING qty).

---

## 2. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Tauri Window (WebView2)                     │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  FRONTEND  (React + TypeScript + Vite)                  │  │
│  │   • Pages: Dashboard, Inventory, Movements, Vendors,   │  │
│  │     Reports, Sessions, Settings                        │  │
│  │   • State: Zustand (UI) + TanStack Query (data cache)  │  │
│  │   • UI kit: shadcn/ui + Tailwind                       │  │
│  │   • Charts: Recharts                                    │  │
│  │   • Forms: react-hook-form + zod validation            │  │
│  └───────────────▲────────────────────────────────────────┘  │
│                  │  Tauri IPC (invoke / commands)             │
│  ┌───────────────▼────────────────────────────────────────┐  │
│  │  CORE  (Rust)                                           │  │
│  │   • Commands (use-cases): add_movement, list_items...  │  │
│  │   • Domain services: stock calc, valuation, reports    │  │
│  │   • Repositories (sqlx) → SQLite                        │  │
│  │   • Export/Import service (CSV/JSON/XLSX/PDF)           │  │
│  │   • Migrations (refinery / sqlx migrate)               │  │
│  └───────────────▲────────────────────────────────────────┘  │
└──────────────────┼────────────────────────────────────────────┘
                   │
          ┌────────▼─────────┐
          │  SQLite file      │  %APPDATA%\CivilWarehouse\warehouse.db
          │  (+ WAL journal)  │  auto-backups: \backups\*.db
          └───────────────────┘
```

### 2.1 Why this split

- **Rust core owns all data integrity** — stock math, valuation, and DB writes
  happen in one place, so the UI can't corrupt balances. It's also where heavy
  exports/reports run without freezing the window.
- **React owns presentation** — fast iteration on forms, tables, charts.
- **SQLite** — zero-install embedded DB, single portable file, trivially
  backed up/exported, ACID-safe. Perfect for an offline single-site warehouse.

### 2.2 Layering inside the Rust core

```
commands/        thin Tauri entry points (validate input, map errors → UI)
  └─ services/   business logic (StockService, ValuationService, ReportService,
     │           SessionService, ExportService, CustomFieldService)
     └─ repos/   data access (ItemRepo, VendorRepo, MovementRepo, ...) via sqlx
        └─ db/   connection pool, migrations, models
```

Dependencies point downward only. Services never touch Tauri types; commands
adapt between the two. This keeps the domain testable with plain `cargo test`.

---

## 3. Data Model

### 3.1 Entity-relationship overview

```
unit_of_measure ──< movement >── item ──< inventory_balance (view)
                       │
                  vendor   (nullable, set on INCOMING)
                       │
                  session  (each movement belongs to a session)
                       │
       recipient of OUTGOING (nullable, choose one):
         ├─ project/site
         └─ labourer        ← who received the material (R11)

custom_field_def ── applies to → item | vendor | labourer | movement | project
                    values stored inline as JSON on each row
```

### 3.2 Tables

**`item`** — a material/SKU
| col | type | notes |
|-----|------|-------|
| id | TEXT (uuid) PK | |
| code | TEXT UNIQUE | e.g. `CEM-OPC-53` |
| name | TEXT | "OPC 53 Grade Cement" |
| category | TEXT | Cement / Steel / Aggregate / ... |
| default_unit_id | TEXT FK → unit_of_measure | |
| reorder_level | REAL | low-stock threshold |
| description | TEXT | |
| custom | JSON | user-defined fields (R7) |
| is_active | INTEGER (bool) | soft delete |
| created_at / updated_at | TEXT (ISO8601) | |

**`unit_of_measure`** — configurable units (R5)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| name | TEXT | "Bags", "kg", "Tonnes", "Nos", "m³", "m", "Litres" |
| symbol | TEXT | "kg", "t", "nos", "m3" |
| kind | TEXT enum | `weight` / `count` / `volume` / `length` / `other` |
| base_factor | REAL | optional: convert to a base unit within kind |

**`vendor`** — supplier (R3, R8)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| name | TEXT | |
| contact_person / phone / email | TEXT | |
| gstin / tax_id | TEXT | |
| address | TEXT | |
| rating | REAL | optional |
| custom | JSON | fully configurable extra fields (R8) |
| is_active | INTEGER | |
| created_at / updated_at | TEXT | |

**`movement`** — the heart of the system (R1, R4)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| tag | TEXT enum | `INCOMING` / `INHOUSE` / `OUTGOING` |
| item_id | TEXT FK → item | |
| vendor_id | TEXT FK → vendor | nullable (set on INCOMING) |
| project_id | TEXT FK → project | nullable (OUTGOING recipient) |
| labourer_id | TEXT FK → labourer | nullable (OUTGOING recipient — who got the material, R11) |
| session_id | TEXT FK → session | |
| quantity | REAL | always positive; sign derived from tag |
| unit_id | TEXT FK → unit_of_measure | |
| unit_price | REAL | per-unit cost/value |
| total_value | REAL | = quantity × unit_price (stored for audit) |
| reference_no | TEXT | invoice / challan / GRN no. |
| occurred_at | TEXT | when it physically happened |
| notes | TEXT | |
| custom | JSON | per-movement extra fields (R7) |
| created_at | TEXT | |

**`session`** — work sessions (R6)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| name | TEXT | "June 2026 stock-take", "Project Alpha intake" |
| status | TEXT enum | `open` / `closed` |
| opened_at / closed_at | TEXT | |
| snapshot | JSON | optional frozen balances at close |
| notes | TEXT | |

**`labourer`** — worker identity + what material went to them (R11)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| name | TEXT | |
| phone | TEXT | |
| skill / role | TEXT | Mason / Helper / Carpenter / Bar-bender / Operator … (configurable) |
| id_proof_type | TEXT | Aadhaar / PAN / Voter ID … |
| id_proof_number | TEXT | |
| daily_wage | REAL | optional |
| project_id | TEXT FK → project | nullable (current site) |
| custom | JSON | any extra fields (R7/R8) |
| is_active | INTEGER | |
| created_at / updated_at | TEXT | |

> A labourer's "what material went to them" is **not stored on the labourer
> row** — it's derived from `movement` rows where `tag='OUTGOING'` and
> `labourer_id = ?`. The Labourer detail page aggregates these (items, qty,
> value, timeline), exactly like the Vendor supplies view.

**`project`** — destination for OUTGOING (optional, civil sites)
| id, name, location, client, status, custom (JSON) |

**`custom_field_def`** — makes "any data" configurable (R7, R8)
| col | type | notes |
|-----|------|-------|
| id | TEXT PK | |
| entity | TEXT enum | `item` / `vendor` / `labourer` / `movement` / `project` |
| key | TEXT | machine name, e.g. `grade` |
| label | TEXT | "Grade" |
| data_type | TEXT enum | `text` / `number` / `date` / `bool` / `select` |
| options | JSON | for `select` |
| required | INTEGER | |
| sort_order | INTEGER | |

> **Design note — custom fields.** We use **JSON columns** (`item.custom`,
> `vendor.custom`, …) governed by `custom_field_def` rows, rather than a generic
> EAV table. SQLite's `json_extract()` lets us filter/report on custom keys while
> keeping queries and the schema simple. This satisfies R7/R8 ("any kind of
> data", "fully configurable") without an over-engineered EAV model.

**`audit_log`** — append-only trail (who/what/when) for every create/update/delete.

### 3.3 Derived views

**`inventory_balance`** (R9) — current quantity & value per item:
```sql
CREATE VIEW inventory_balance AS
SELECT
  i.id AS item_id,
  i.name,
  i.category,
  COALESCE(SUM(CASE m.tag
     WHEN 'INCOMING' THEN  m.quantity
     WHEN 'OUTGOING' THEN -m.quantity
     WHEN 'INHOUSE'  THEN  m.quantity   -- signed adjustment qty
  END), 0)                              AS current_qty,
  -- weighted-average cost from incoming movements:
  COALESCE(SUM(CASE WHEN m.tag='INCOMING' THEN m.total_value END)
         / NULLIF(SUM(CASE WHEN m.tag='INCOMING' THEN m.quantity END),0),0)
                                        AS avg_unit_cost
FROM item i
LEFT JOIN movement m ON m.item_id = i.id
GROUP BY i.id;
```
**Total warehouse worth** = `SUM(current_qty * avg_unit_cost)` over the view.

> Valuation method is **weighted average cost** by default; FIFO is a future
> option. The chosen method is stored in app settings so reports stay consistent.

---

## 4. Feature Modules

### 4.1 Dashboard (R2, R9)
KPI cards + charts answering "what's in the warehouse and what's it worth".

### 4.2 Inventory
Live table of current balances (qty + value per item), low-stock highlighting
(qty ≤ reorder_level), filter by category/tag, drill into an item's full history.

### 4.3 Movements
The data-entry workhorse. One unified "Add Movement" form switches fields based
on the selected tag (vendor for INCOMING, project for OUTGOING). Bulk import from
CSV/Excel for big intakes.

### 4.4 Vendors (R3, R4, R8)
Vendor list + detail page. Detail shows **everything this vendor supplied**
(items, quantities, total value, timeline) — directly answers R4. All vendor
fields plus any custom fields are editable.

### 4.4b Labourers (R11)
Labourer list + detail page. The detail page shows **what material went to this
labourer** (items, quantities, total value, timeline) — derived from their
OUTGOING movements. All identity fields plus custom fields are editable.

### 4.5 Reports & Stats (R2)
- Stock value over time (line)
- Incoming vs Outgoing by month (bar)
- Top items by value / by movement volume
- Spend by vendor / by category (pie/bar)
- Consumption by project
- Slow-moving / dead stock
- Every report exportable (CSV / Excel / PDF).

### 4.6 Sessions (R6)
Create/open/close named sessions; every movement is stamped with its session.
Close = optional frozen snapshot of balances. Save/export/import a full session
or the whole database.

### 4.7 Settings (R5, R7, R8)
Units of measure, categories, custom field definitions, valuation method,
backup location, theme, company profile (for PDF headers).

---

## 5. UI / UX Design

### 5.1 Visual language
- **Layout:** left sidebar nav + top bar (active session, search, quick-add) +
  main content. Desktop-density tables.
- **Look:** clean, professional, light/dark. shadcn/ui + Tailwind. Rounded cards,
  subtle borders, color-coded tags:
  - 🟢 **INCOMING** = green
  - 🔵 **IN-HOUSE** = blue
  - 🟠 **OUTGOING** = amber
- **Fonts:** Inter (UI), tabular numerals for quantities/money.

### 5.2 Navigation map
```
┌ Sidebar ─────────────┐
│ 📊 Dashboard         │
│ 📦 Inventory         │
│ 🔁 Movements         │
│ 🏭 Vendors           │
│ 👷 Labourers         │
│ 🏗  Projects          │
│ 📈 Reports           │
│ 🗂  Sessions          │
│ ⚙️  Settings          │
└──────────────────────┘
```

### 5.3 Dashboard wireframe
```
┌─────────────────────────────────────────────────────────────────────────┐
│  Civil Warehouse        🔎 Search…        Session: ⬤ June-2026   [+ Add ▾]│
├──────────┬────────────────────────────────────────────────────────────── │
│ 📊 Dash  │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐        │
│ 📦 Inv   │  │ TOTAL ITEMS   │ │ STOCK ON HAND │ │ TOTAL WORTH   │        │
│ 🔁 Move  │  │     142 SKUs  │ │  38,420 units │ │ ₹ 64,20,500   │        │
│ 🏭 Vend  │  └───────────────┘ └───────────────┘ └───────────────┘        │
│ 🏗 Proj  │  ┌───────────────┐ ┌───────────────────────────────────────┐  │
│ 📈 Rep   │  │ LOW STOCK  ⚠️7 │ │  Stock Value Over Time      [▁▃▅▆▇▆▅] │  │
│ 🗂 Sess  │  └───────────────┘ │                                       │  │
│ ⚙️ Set   │  ┌───────────────────────────────┐ └───────────────────────┘  │
│          │  │ Incoming vs Outgoing (monthly)│ ┌───────────────────────┐  │
│          │  │   🟢▇  🟠▅   🟢▆  🟠▃  ...     │ │ Spend by Vendor  (pie)│  │
│          │  └───────────────────────────────┘ └───────────────────────┘  │
│          │  Recent movements                                              │
│          │  ┌──────────────────────────────────────────────────────────┐ │
│          │  │ 🟢 INCOMING  Cement OPC53  500 bags  ACC Ltd   ₹1,75,000  │ │
│          │  │ 🟠 OUTGOING  TMT 16mm      2.0 t     Site-Alpha ₹1,30,000 │ │
│          │  │ 🔵 INHOUSE   Sand          -1.5 m³   (damage)   —         │ │
│          │  └──────────────────────────────────────────────────────────┘ │
└──────────┴────────────────────────────────────────────────────────────────┘
```

### 5.4 Add Movement form (tag-aware)
```
┌ Add Movement ───────────────────────────────────────────┐
│  Tag:  ( ●INCOMING ) ( ○IN-HOUSE ) ( ○OUTGOING )         │
│                                                          │
│  Item    [ OPC 53 Cement            ▾ ]  + new           │
│  Quantity[ 500           ]  Unit [ Bags ▾ ]              │
│  Unit price ₹[ 350.00 ]   →  Total ₹ 1,75,000  (auto)   │
│  Vendor  [ ACC Ltd                  ▾ ]   ← INCOMING only│
│  ── OUTGOING shows recipient picker instead: ───────────  │
│     Issue to ( ●Project ) ( ○Labourer )                  │
│        Project  [ Site-Alpha ▾ ]   OR                     │
│        Labourer [ Ramesh (Mason) ▾ ] + new               │
│  (all fields on this form are editable later — R12)       │
│  Ref no. [ INV-2291 ]   Date [ 2026-06-19 ]             │
│  Notes   [ ............................................ ]│
│  ── Custom fields (from definitions) ──                  │
│  Grade   [ 53 ▾ ]    Batch [ B-7741 ]                    │
│                                            [Cancel][Save]│
└──────────────────────────────────────────────────────────┘
```

### 5.5 Vendor detail (answers "which vendor supplied which stock")
```
┌ ACC Ltd ────────────────────────────────[Edit][Export]┐
│ Contact: R. Kumar · 98xxxxxx · acc@x.com               │
│ GSTIN: 29ABCDE…  · Rating ★★★★☆  · Custom: {…}         │
├────────────────────────────────────────────────────────┤
│  Supplied to warehouse                                  │
│  Item            Total Qty   Last supply   Total value  │
│  Cement OPC53    4,200 bags  2026-06-19    ₹14,70,000   │
│  Cement PPC      1,000 bags  2026-05-02    ₹ 3,20,000   │
│  ─────────────────────────────────────────────────────  │
│  Lifetime spend: ₹17,90,000   ·  Movements: 23          │
└────────────────────────────────────────────────────────┘
```

### 5.5b Labourer detail (answers "what material went to them" — R11)
```
┌ Ramesh — Mason ─────────────────────────[Edit][Export]┐
│ Phone: 98xxxxxx · ID: Aadhaar 5612… · Site: Site-Alpha │
│ Daily wage: ₹850 · Custom: { gang: "G-3" }            │
├────────────────────────────────────────────────────────┤
│  Material issued to this labourer                       │
│  Item            Total Qty   Last issued   Total value  │
│  Cement OPC53    40 bags     2026-06-18    ₹14,000      │
│  TMT 12mm        0.8 t       2026-06-15    ₹49,600      │
│  ─────────────────────────────────────────────────────  │
│  Lifetime issued value: ₹63,600  ·  Issues: 9           │
└────────────────────────────────────────────────────────┘
```

### 5.6 Inventory table
```
Inventory   [Category ▾][Tag ▾][🔎]                 [Export ▾]
┌────────────────────────────────────────────────────────────┐
│ Item            Cat      On hand     Unit  Avg cost  Value  │
│ Cement OPC53    Cement   1,250  ⚠️    bags  ₹350    ₹4,37,500│
│ TMT 16mm        Steel       18.4      t     ₹62k    ₹11,40k │
│ River Sand      Aggregate  640        m³    ₹1.6k   ₹10,24k │
└────────────────────────────────────────────────────────────┘
⚠️ = at/below reorder level
```

---

## 6. Sessions, Saving & Export (R6)

| Action | Behavior |
|--------|----------|
| New session | Prompts name; becomes active; all new movements tagged to it |
| Auto-save | Every write commits to SQLite immediately (no "lost work") |
| Close session | Optional balance snapshot frozen into `session.snapshot` |
| Export session | JSON (full fidelity) / CSV / Excel of that session's movements |
| Export DB | Copy of `warehouse.db` ("Save As…") = portable backup |
| Import | Load a `.db` or merge a session JSON/CSV |
| Auto-backup | Timestamped copy to `\backups\` on app close (keep last N) |
| Reports export | CSV / Excel (calc) / PDF (print-ready with company header) |

**Export libraries (Rust):** `csv`, `serde_json`, `rust_xlsxwriter` (Excel),
`printpdf` or HTML→PDF for reports.

---

## 7. Packaging → Windows `.exe` (R10)

1. **Build:** `npm run build` (Vite) → `cargo tauri build`.
2. **Output:** `src-tauri/target/release/bundle/`
   - `nsis/CivilWarehouse_x64-setup.exe` (installer)
   - `msi/CivilWarehouse_x64.msi` (enterprise install)
3. **Runtime:** Tauri uses the WebView2 runtime (preinstalled on Win 10/11;
   bundle the evergreen bootstrapper for older machines).
4. **Icon/branding:** `tauri.conf.json` → `bundle.icon`, product name, version.
5. **Signing (optional, recommended):** Authenticode cert removes SmartScreen
   warnings. Config via `tauri.conf.json` `windows.certificateThumbprint`.
6. **Auto-update (optional):** Tauri updater plugin + a static release JSON.

Result: a ~5–10 MB installer producing a single native window. No Node/Python
runtime to ship.

---

## 8. Project Structure

```
civil-warehouse/
├─ src/                      # React frontend
│  ├─ pages/                 # Dashboard, Inventory, Movements, Vendors, ...
│  ├─ components/            # tables, KPI cards, charts, forms
│  ├─ lib/                   # ipc.ts (typed invoke wrappers), formatters
│  ├─ store/                 # Zustand stores
│  └─ types/                 # shared TS types (mirror Rust DTOs)
├─ src-tauri/                # Rust core
│  ├─ src/
│  │  ├─ commands/           # add_movement.rs, list_items.rs, reports.rs ...
│  │  ├─ services/           # stock.rs, valuation.rs, report.rs, export.rs
│  │  ├─ repos/              # item.rs, vendor.rs, movement.rs, session.rs
│  │  ├─ db/                 # pool.rs, models.rs
│  │  └─ main.rs             # register commands, run app
│  ├─ migrations/            # 0001_init.sql, 0002_custom_fields.sql ...
│  └─ tauri.conf.json
├─ docs/ARCHITECTURE.md      # this file
└─ package.json
```

### 8.1 Suggested Tauri commands (IPC surface)
```
items:      list_items, get_item, upsert_item, deactivate_item
units:      list_units, upsert_unit
vendors:    list_vendors, get_vendor, get_vendor_supplies, upsert_vendor, delete_vendor
labourers:  list_labourers, get_labourer, get_labourer_materials, upsert_labourer, delete_labourer
movements:  add_movement, list_movements, update_movement, delete_movement
inventory:  get_balances, get_low_stock, get_total_worth
reports:    stock_over_time, in_vs_out, spend_by_vendor, spend_by_category
sessions:   new_session, list_sessions, set_active, close_session
custom:     list_field_defs, upsert_field_def
io:         export_csv, export_xlsx, export_pdf, export_db, import_file
```

---

## 9. Non-Functional Concerns

- **Data integrity & editability (R12):** all writes go through Rust services
  with SQLite FK constraints ON. **Every record is fully editable and
  deletable** — items, vendors, labourers, projects, units, and movements.
  Editing/deleting a movement recomputes balances automatically (balances are a
  derived view, so they always reflect current data). Every change is captured
  in `audit_log` (before/after JSON, timestamp) so edits remain traceable.
  Deletes are soft (`is_active=0`) for master data and hard for movements (with
  an audit entry).
- **Performance:** SQLite with WAL + indexes on `movement(item_id)`,
  `movement(vendor_id)`, `movement(occurred_at)`; balances via the SQL view
  (materialize only if >100k movements).
- **Backups:** auto-backup on close + manual "Save As…"; keep last N.
- **Validation:** zod on the form, re-validated in Rust commands.
- **Localization/currency:** currency symbol & number format in Settings
  (defaults to ₹). Dates ISO-8601 in DB, locale-formatted in UI.
- **Testing:** `cargo test` for services (stock math, valuation); Vitest +
  React Testing Library for UI; a seeded fixtures DB for manual QA.

---

## 10. Roadmap / Milestones

| Phase | Deliverable |
|-------|-------------|
| **M0** | Scaffold Tauri+React+SQLite; migrations; empty shell builds to `.exe` |
| **M1** | Items, Units, Vendors CRUD + Settings (units/categories) |
| **M2** | Movements (3 tags) + inventory_balance + Dashboard KPIs |
| **M3** | Vendor supplies view, **Labourers + material-issued view**, low-stock, custom fields, full edit/delete on all records |
| **M4** | Reports + charts + CSV/Excel/PDF export |
| **M5** | Sessions, DB export/import, auto-backup |
| **M6** | Polish, signing, installer, auto-update |

```
```
