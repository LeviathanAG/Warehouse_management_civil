use crate::error::AppResult;
use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;

/// Shared application state holding the SQLite connection.
pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: PathBuf,
}

/// Resolve the on-disk database path under the OS data directory:
/// e.g. %APPDATA%\CivilWarehouse\warehouse.db on Windows.
pub fn db_path() -> AppResult<PathBuf> {
    let mut dir = dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("CivilWarehouse");
    std::fs::create_dir_all(&dir)?;
    dir.push("warehouse.db");
    Ok(dir)
}

/// Open the connection, apply pragmas, run migrations and seed defaults.
pub fn init() -> AppResult<AppState> {
    let path = db_path()?;
    let conn = Connection::open(&path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&conn)?;
    seed(&conn)?;
    Ok(AppState {
        db: Mutex::new(conn),
        db_path: path,
    })
}

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS unit_of_measure (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    symbol TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'count'
);

CREATE TABLE IF NOT EXISTS item (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    default_unit_id TEXT,
    reorder_level REAL NOT NULL DEFAULT 0,
    description TEXT NOT NULL DEFAULT '',
    custom TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS vendor (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contact_person TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    gstin TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    rating REAL NOT NULL DEFAULT 0,
    custom TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS labourer (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    skill TEXT NOT NULL DEFAULT '',
    id_proof_type TEXT NOT NULL DEFAULT '',
    id_proof_number TEXT NOT NULL DEFAULT '',
    daily_wage REAL NOT NULL DEFAULT 0,
    project_id TEXT,
    custom TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS project (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    client TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    custom TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    opened_at TEXT NOT NULL DEFAULT '',
    closed_at TEXT,
    notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS movement (
    id TEXT PRIMARY KEY,
    tag TEXT NOT NULL,
    item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
    vendor_id TEXT,
    project_id TEXT,
    labourer_id TEXT,
    session_id TEXT,
    quantity REAL NOT NULL DEFAULT 0,
    unit_id TEXT,
    unit_price REAL NOT NULL DEFAULT 0,
    total_value REAL NOT NULL DEFAULT 0,
    reference_no TEXT NOT NULL DEFAULT '',
    occurred_at TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    custom TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS custom_field_def (
    id TEXT PRIMARY KEY,
    entity TEXT NOT NULL,
    key TEXT NOT NULL,
    label TEXT NOT NULL,
    data_type TEXT NOT NULL DEFAULT 'text',
    options TEXT NOT NULL DEFAULT '[]',
    required INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_movement_item ON movement(item_id);
CREATE INDEX IF NOT EXISTS idx_movement_vendor ON movement(vendor_id);
CREATE INDEX IF NOT EXISTS idx_movement_labourer ON movement(labourer_id);
CREATE INDEX IF NOT EXISTS idx_movement_date ON movement(occurred_at);
"#;

fn migrate(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(SCHEMA)?;
    Ok(())
}

/// Insert default units, categories and an initial open session on first run.
fn seed(conn: &Connection) -> AppResult<()> {
    let unit_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM unit_of_measure", [], |r| r.get(0))?;
    if unit_count == 0 {
        let defaults = [
            ("Bags", "bags", "count"),
            ("Numbers", "nos", "count"),
            ("Kilograms", "kg", "weight"),
            ("Tonnes", "t", "weight"),
            ("Cubic metre", "m³", "volume"),
            ("Litres", "L", "volume"),
            ("Metre", "m", "length"),
            ("Square metre", "m²", "other"),
        ];
        for (name, symbol, kind) in defaults {
            conn.execute(
                "INSERT INTO unit_of_measure (id, name, symbol, kind) VALUES (?1, ?2, ?3, ?4)",
                rusqlite::params![uuid::Uuid::new_v4().to_string(), name, symbol, kind],
            )?;
        }
    }

    let session_count: i64 = conn.query_row("SELECT COUNT(*) FROM session", [], |r| r.get(0))?;
    if session_count == 0 {
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO session (id, name, status, opened_at, notes) VALUES (?1, ?2, 'open', ?3, '')",
            rusqlite::params![uuid::Uuid::new_v4().to_string(), "Default session", now],
        )?;
    }
    Ok(())
}
