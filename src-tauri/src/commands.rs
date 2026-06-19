use crate::db::AppState;
use crate::error::{AppError, AppResult};
use crate::models::*;
use rusqlite::{params, Connection, Row};
use serde::Serialize;
use serde_json::Value;
use tauri::State;
use uuid::Uuid;

// ----------------------------------------------------------------------------
// helpers
// ----------------------------------------------------------------------------

fn now() -> String {
    chrono::Utc::now().to_rfc3339()
}
fn new_id() -> String {
    Uuid::new_v4().to_string()
}
fn json_str(v: &Value) -> String {
    serde_json::to_string(v).unwrap_or_else(|_| "{}".into())
}
fn parse_json(s: String) -> Value {
    serde_json::from_str(&s).unwrap_or(Value::Null)
}
fn audit(conn: &Connection, entity: &str, id: &str, action: &str, detail: &str) {
    let _ = conn.execute(
        "INSERT INTO audit_log (id, entity, entity_id, action, detail, at) VALUES (?1,?2,?3,?4,?5,?6)",
        params![new_id(), entity, id, action, detail, now()],
    );
}

// ----------------------------------------------------------------------------
// units
// ----------------------------------------------------------------------------

fn map_unit(r: &Row) -> rusqlite::Result<Unit> {
    Ok(Unit {
        id: r.get(0)?,
        name: r.get(1)?,
        symbol: r.get(2)?,
        kind: r.get(3)?,
    })
}

#[tauri::command]
pub fn list_units(state: State<AppState>) -> AppResult<Vec<Unit>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare("SELECT id,name,symbol,kind FROM unit_of_measure ORDER BY name")?;
    let rows = stmt.query_map([], map_unit)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn upsert_unit(state: State<AppState>, mut unit: Unit) -> AppResult<Unit> {
    let conn = state.db.lock().unwrap();
    if unit.id.is_empty() {
        unit.id = new_id();
        conn.execute(
            "INSERT INTO unit_of_measure (id,name,symbol,kind) VALUES (?1,?2,?3,?4)",
            params![unit.id, unit.name, unit.symbol, unit.kind],
        )?;
    } else {
        conn.execute(
            "UPDATE unit_of_measure SET name=?2,symbol=?3,kind=?4 WHERE id=?1",
            params![unit.id, unit.name, unit.symbol, unit.kind],
        )?;
    }
    Ok(unit)
}

#[tauri::command]
pub fn delete_unit(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("DELETE FROM unit_of_measure WHERE id=?1", params![id])?;
    Ok(())
}

// ----------------------------------------------------------------------------
// items
// ----------------------------------------------------------------------------

fn map_item(r: &Row) -> rusqlite::Result<Item> {
    Ok(Item {
        id: r.get(0)?,
        code: r.get(1)?,
        name: r.get(2)?,
        category: r.get(3)?,
        default_unit_id: r.get(4)?,
        reorder_level: r.get(5)?,
        description: r.get(6)?,
        custom: parse_json(r.get(7)?),
        is_active: r.get::<_, i64>(8)? != 0,
        created_at: r.get(9)?,
        updated_at: r.get(10)?,
    })
}

const ITEM_COLS: &str =
    "id,code,name,category,default_unit_id,reorder_level,description,custom,is_active,created_at,updated_at";

#[tauri::command]
pub fn list_items(state: State<AppState>) -> AppResult<Vec<Item>> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {ITEM_COLS} FROM item WHERE is_active=1 ORDER BY name");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_item)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn upsert_item(state: State<AppState>, mut item: Item) -> AppResult<Item> {
    let conn = state.db.lock().unwrap();
    let custom = json_str(&item.custom);
    if item.id.is_empty() {
        item.id = new_id();
        item.created_at = now();
        item.updated_at = item.created_at.clone();
        conn.execute(
            "INSERT INTO item (id,code,name,category,default_unit_id,reorder_level,description,custom,is_active,created_at,updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,1,?9,?10)",
            params![item.id, item.code, item.name, item.category, item.default_unit_id,
                    item.reorder_level, item.description, custom, item.created_at, item.updated_at],
        )?;
        audit(&conn, "item", &item.id, "create", &item.name);
    } else {
        item.updated_at = now();
        conn.execute(
            "UPDATE item SET code=?2,name=?3,category=?4,default_unit_id=?5,reorder_level=?6,
             description=?7,custom=?8,updated_at=?9 WHERE id=?1",
            params![item.id, item.code, item.name, item.category, item.default_unit_id,
                    item.reorder_level, item.description, custom, item.updated_at],
        )?;
        audit(&conn, "item", &item.id, "update", &item.name);
    }
    Ok(item)
}

#[tauri::command]
pub fn delete_item(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("UPDATE item SET is_active=0 WHERE id=?1", params![id])?;
    audit(&conn, "item", &id, "delete", "");
    Ok(())
}

// ----------------------------------------------------------------------------
// vendors
// ----------------------------------------------------------------------------

fn map_vendor(r: &Row) -> rusqlite::Result<Vendor> {
    Ok(Vendor {
        id: r.get(0)?,
        name: r.get(1)?,
        contact_person: r.get(2)?,
        phone: r.get(3)?,
        email: r.get(4)?,
        gstin: r.get(5)?,
        address: r.get(6)?,
        rating: r.get(7)?,
        custom: parse_json(r.get(8)?),
        is_active: r.get::<_, i64>(9)? != 0,
        created_at: r.get(10)?,
        updated_at: r.get(11)?,
    })
}

const VENDOR_COLS: &str =
    "id,name,contact_person,phone,email,gstin,address,rating,custom,is_active,created_at,updated_at";

#[tauri::command]
pub fn list_vendors(state: State<AppState>) -> AppResult<Vec<Vendor>> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {VENDOR_COLS} FROM vendor WHERE is_active=1 ORDER BY name");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_vendor)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn get_vendor(state: State<AppState>, id: String) -> AppResult<Vendor> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {VENDOR_COLS} FROM vendor WHERE id=?1");
    Ok(conn.query_row(&sql, params![id], map_vendor)?)
}

#[tauri::command]
pub fn upsert_vendor(state: State<AppState>, mut vendor: Vendor) -> AppResult<Vendor> {
    let conn = state.db.lock().unwrap();
    let custom = json_str(&vendor.custom);
    if vendor.id.is_empty() {
        vendor.id = new_id();
        vendor.created_at = now();
        vendor.updated_at = vendor.created_at.clone();
        conn.execute(
            "INSERT INTO vendor (id,name,contact_person,phone,email,gstin,address,rating,custom,is_active,created_at,updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,1,?10,?11)",
            params![vendor.id, vendor.name, vendor.contact_person, vendor.phone, vendor.email,
                    vendor.gstin, vendor.address, vendor.rating, custom, vendor.created_at, vendor.updated_at],
        )?;
        audit(&conn, "vendor", &vendor.id, "create", &vendor.name);
    } else {
        vendor.updated_at = now();
        conn.execute(
            "UPDATE vendor SET name=?2,contact_person=?3,phone=?4,email=?5,gstin=?6,address=?7,
             rating=?8,custom=?9,updated_at=?10 WHERE id=?1",
            params![vendor.id, vendor.name, vendor.contact_person, vendor.phone, vendor.email,
                    vendor.gstin, vendor.address, vendor.rating, custom, vendor.updated_at],
        )?;
        audit(&conn, "vendor", &vendor.id, "update", &vendor.name);
    }
    Ok(vendor)
}

#[tauri::command]
pub fn delete_vendor(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("UPDATE vendor SET is_active=0 WHERE id=?1", params![id])?;
    audit(&conn, "vendor", &id, "delete", "");
    Ok(())
}

/// What this vendor supplied (INCOMING movements aggregated by item).
#[tauri::command]
pub fn get_vendor_supplies(state: State<AppState>, id: String) -> AppResult<Vec<SupplyLine>> {
    let conn = state.db.lock().unwrap();
    supplies_for(&conn, "vendor_id", "INCOMING", &id)
}

// ----------------------------------------------------------------------------
// labourers
// ----------------------------------------------------------------------------

fn map_labourer(r: &Row) -> rusqlite::Result<Labourer> {
    Ok(Labourer {
        id: r.get(0)?,
        name: r.get(1)?,
        phone: r.get(2)?,
        skill: r.get(3)?,
        id_proof_type: r.get(4)?,
        id_proof_number: r.get(5)?,
        daily_wage: r.get(6)?,
        project_id: r.get(7)?,
        custom: parse_json(r.get(8)?),
        is_active: r.get::<_, i64>(9)? != 0,
        created_at: r.get(10)?,
        updated_at: r.get(11)?,
    })
}

const LAB_COLS: &str =
    "id,name,phone,skill,id_proof_type,id_proof_number,daily_wage,project_id,custom,is_active,created_at,updated_at";

#[tauri::command]
pub fn list_labourers(state: State<AppState>) -> AppResult<Vec<Labourer>> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {LAB_COLS} FROM labourer WHERE is_active=1 ORDER BY name");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_labourer)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn get_labourer(state: State<AppState>, id: String) -> AppResult<Labourer> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {LAB_COLS} FROM labourer WHERE id=?1");
    Ok(conn.query_row(&sql, params![id], map_labourer)?)
}

#[tauri::command]
pub fn upsert_labourer(state: State<AppState>, mut lab: Labourer) -> AppResult<Labourer> {
    let conn = state.db.lock().unwrap();
    let custom = json_str(&lab.custom);
    if lab.id.is_empty() {
        lab.id = new_id();
        lab.created_at = now();
        lab.updated_at = lab.created_at.clone();
        conn.execute(
            "INSERT INTO labourer (id,name,phone,skill,id_proof_type,id_proof_number,daily_wage,project_id,custom,is_active,created_at,updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,1,?10,?11)",
            params![lab.id, lab.name, lab.phone, lab.skill, lab.id_proof_type, lab.id_proof_number,
                    lab.daily_wage, lab.project_id, custom, lab.created_at, lab.updated_at],
        )?;
        audit(&conn, "labourer", &lab.id, "create", &lab.name);
    } else {
        lab.updated_at = now();
        conn.execute(
            "UPDATE labourer SET name=?2,phone=?3,skill=?4,id_proof_type=?5,id_proof_number=?6,
             daily_wage=?7,project_id=?8,custom=?9,updated_at=?10 WHERE id=?1",
            params![lab.id, lab.name, lab.phone, lab.skill, lab.id_proof_type, lab.id_proof_number,
                    lab.daily_wage, lab.project_id, custom, lab.updated_at],
        )?;
        audit(&conn, "labourer", &lab.id, "update", &lab.name);
    }
    Ok(lab)
}

#[tauri::command]
pub fn delete_labourer(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("UPDATE labourer SET is_active=0 WHERE id=?1", params![id])?;
    audit(&conn, "labourer", &id, "delete", "");
    Ok(())
}

/// What material went to this labourer (OUTGOING movements aggregated by item).
#[tauri::command]
pub fn get_labourer_materials(state: State<AppState>, id: String) -> AppResult<Vec<SupplyLine>> {
    let conn = state.db.lock().unwrap();
    supplies_for(&conn, "labourer_id", "OUTGOING", &id)
}

/// Shared aggregation for vendor supplies / labourer materials.
fn supplies_for(conn: &Connection, col: &str, tag: &str, id: &str) -> AppResult<Vec<SupplyLine>> {
    let sql = format!(
        "SELECT m.item_id, i.name,
                COALESCE(SUM(m.quantity),0),
                COALESCE(MAX(u.symbol),''),
                COALESCE(MAX(m.occurred_at),''),
                COALESCE(SUM(m.total_value),0)
         FROM movement m
         JOIN item i ON i.id=m.item_id
         LEFT JOIN unit_of_measure u ON u.id=m.unit_id
         WHERE m.{col}=?1 AND m.tag=?2
         GROUP BY m.item_id, i.name
         ORDER BY SUM(m.total_value) DESC",
        col = col
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![id, tag], |r| {
        Ok(SupplyLine {
            item_id: r.get(0)?,
            item_name: r.get(1)?,
            total_qty: r.get(2)?,
            unit_symbol: r.get(3)?,
            last_date: r.get(4)?,
            total_value: r.get(5)?,
        })
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

// ----------------------------------------------------------------------------
// projects
// ----------------------------------------------------------------------------

fn map_project(r: &Row) -> rusqlite::Result<Project> {
    Ok(Project {
        id: r.get(0)?,
        name: r.get(1)?,
        location: r.get(2)?,
        client: r.get(3)?,
        status: r.get(4)?,
        custom: parse_json(r.get(5)?),
        is_active: r.get::<_, i64>(6)? != 0,
        created_at: r.get(7)?,
        updated_at: r.get(8)?,
    })
}

const PROJ_COLS: &str = "id,name,location,client,status,custom,is_active,created_at,updated_at";

#[tauri::command]
pub fn list_projects(state: State<AppState>) -> AppResult<Vec<Project>> {
    let conn = state.db.lock().unwrap();
    let sql = format!("SELECT {PROJ_COLS} FROM project WHERE is_active=1 ORDER BY name");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_project)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn upsert_project(state: State<AppState>, mut p: Project) -> AppResult<Project> {
    let conn = state.db.lock().unwrap();
    let custom = json_str(&p.custom);
    if p.id.is_empty() {
        p.id = new_id();
        p.created_at = now();
        p.updated_at = p.created_at.clone();
        conn.execute(
            "INSERT INTO project (id,name,location,client,status,custom,is_active,created_at,updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,1,?7,?8)",
            params![p.id, p.name, p.location, p.client, p.status, custom, p.created_at, p.updated_at],
        )?;
        audit(&conn, "project", &p.id, "create", &p.name);
    } else {
        p.updated_at = now();
        conn.execute(
            "UPDATE project SET name=?2,location=?3,client=?4,status=?5,custom=?6,updated_at=?7 WHERE id=?1",
            params![p.id, p.name, p.location, p.client, p.status, custom, p.updated_at],
        )?;
        audit(&conn, "project", &p.id, "update", &p.name);
    }
    Ok(p)
}

#[tauri::command]
pub fn delete_project(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("UPDATE project SET is_active=0 WHERE id=?1", params![id])?;
    audit(&conn, "project", &id, "delete", "");
    Ok(())
}

// ----------------------------------------------------------------------------
// movements
// ----------------------------------------------------------------------------

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementFilter {
    #[serde(default)]
    pub tag: Option<String>,
    #[serde(default)]
    pub item_id: Option<String>,
    #[serde(default)]
    pub session_id: Option<String>,
    #[serde(default)]
    pub limit: Option<i64>,
}

#[tauri::command]
pub fn list_movements(
    state: State<AppState>,
    filter: Option<MovementFilter>,
) -> AppResult<Vec<MovementView>> {
    let conn = state.db.lock().unwrap();
    let f = filter.unwrap_or(MovementFilter {
        tag: None,
        item_id: None,
        session_id: None,
        limit: None,
    });
    let mut sql = String::from(
        "SELECT m.id,m.tag,m.item_id,i.name,
                m.vendor_id,v.name,m.project_id,p.name,m.labourer_id,l.name,
                m.session_id,m.quantity,m.unit_id,COALESCE(u.symbol,''),
                m.unit_price,m.total_value,m.reference_no,m.occurred_at,m.notes
         FROM movement m
         JOIN item i ON i.id=m.item_id
         LEFT JOIN vendor v ON v.id=m.vendor_id
         LEFT JOIN project p ON p.id=m.project_id
         LEFT JOIN labourer l ON l.id=m.labourer_id
         LEFT JOIN unit_of_measure u ON u.id=m.unit_id
         WHERE 1=1",
    );
    let mut args: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();
    if let Some(t) = &f.tag {
        sql.push_str(" AND m.tag=?");
        args.push(Box::new(t.clone()));
    }
    if let Some(i) = &f.item_id {
        sql.push_str(" AND m.item_id=?");
        args.push(Box::new(i.clone()));
    }
    if let Some(s) = &f.session_id {
        sql.push_str(" AND m.session_id=?");
        args.push(Box::new(s.clone()));
    }
    sql.push_str(" ORDER BY m.occurred_at DESC, m.created_at DESC");
    if let Some(l) = f.limit {
        sql.push_str(&format!(" LIMIT {}", l));
    }
    let mut stmt = conn.prepare(&sql)?;
    let params_ref: Vec<&dyn rusqlite::ToSql> = args.iter().map(|b| b.as_ref()).collect();
    let rows = stmt.query_map(params_ref.as_slice(), |r| {
        Ok(MovementView {
            id: r.get(0)?,
            tag: r.get(1)?,
            item_id: r.get(2)?,
            item_name: r.get(3)?,
            vendor_id: r.get(4)?,
            vendor_name: r.get(5)?,
            project_id: r.get(6)?,
            project_name: r.get(7)?,
            labourer_id: r.get(8)?,
            labourer_name: r.get(9)?,
            session_id: r.get(10)?,
            quantity: r.get(11)?,
            unit_id: r.get(12)?,
            unit_symbol: r.get(13)?,
            unit_price: r.get(14)?,
            total_value: r.get(15)?,
            reference_no: r.get(16)?,
            occurred_at: r.get(17)?,
            notes: r.get(18)?,
        })
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

fn validate_movement(m: &Movement) -> AppResult<()> {
    if !matches!(m.tag.as_str(), "INCOMING" | "INHOUSE" | "OUTGOING") {
        return Err(AppError::msg("tag must be INCOMING, INHOUSE or OUTGOING"));
    }
    if m.item_id.is_empty() {
        return Err(AppError::msg("item is required"));
    }
    Ok(())
}

#[tauri::command]
pub fn add_movement(state: State<AppState>, mut m: Movement) -> AppResult<Movement> {
    validate_movement(&m)?;
    let conn = state.db.lock().unwrap();
    m.id = new_id();
    m.created_at = now();
    if m.occurred_at.is_empty() {
        m.occurred_at = chrono::Utc::now().format("%Y-%m-%d").to_string();
    }
    m.total_value = m.quantity * m.unit_price;
    let custom = json_str(&m.custom);
    conn.execute(
        "INSERT INTO movement (id,tag,item_id,vendor_id,project_id,labourer_id,session_id,quantity,unit_id,unit_price,total_value,reference_no,occurred_at,notes,custom,created_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16)",
        params![m.id, m.tag, m.item_id, m.vendor_id, m.project_id, m.labourer_id, m.session_id,
                m.quantity, m.unit_id, m.unit_price, m.total_value, m.reference_no, m.occurred_at, m.notes, custom, m.created_at],
    )?;
    audit(&conn, "movement", &m.id, "create", &m.tag);
    Ok(m)
}

#[tauri::command]
pub fn update_movement(state: State<AppState>, mut m: Movement) -> AppResult<Movement> {
    validate_movement(&m)?;
    if m.id.is_empty() {
        return Err(AppError::msg("movement id required for update"));
    }
    let conn = state.db.lock().unwrap();
    m.total_value = m.quantity * m.unit_price;
    let custom = json_str(&m.custom);
    conn.execute(
        "UPDATE movement SET tag=?2,item_id=?3,vendor_id=?4,project_id=?5,labourer_id=?6,session_id=?7,
         quantity=?8,unit_id=?9,unit_price=?10,total_value=?11,reference_no=?12,occurred_at=?13,notes=?14,custom=?15 WHERE id=?1",
        params![m.id, m.tag, m.item_id, m.vendor_id, m.project_id, m.labourer_id, m.session_id,
                m.quantity, m.unit_id, m.unit_price, m.total_value, m.reference_no, m.occurred_at, m.notes, custom],
    )?;
    audit(&conn, "movement", &m.id, "update", &m.tag);
    Ok(m)
}

#[tauri::command]
pub fn delete_movement(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("DELETE FROM movement WHERE id=?1", params![id])?;
    audit(&conn, "movement", &id, "delete", "");
    Ok(())
}

// ----------------------------------------------------------------------------
// inventory balances + dashboard
// ----------------------------------------------------------------------------

const BALANCE_SQL: &str = "
SELECT i.id, i.name, i.category, COALESCE(u.symbol,''),
       COALESCE(SUM(CASE m.tag WHEN 'INCOMING' THEN m.quantity
                               WHEN 'OUTGOING' THEN -m.quantity
                               WHEN 'INHOUSE'  THEN m.quantity ELSE 0 END),0) AS qty,
       COALESCE(SUM(CASE WHEN m.tag='INCOMING' THEN m.total_value ELSE 0 END)
              / NULLIF(SUM(CASE WHEN m.tag='INCOMING' THEN m.quantity ELSE 0 END),0),0) AS avg_cost,
       i.reorder_level
FROM item i
LEFT JOIN movement m ON m.item_id=i.id
LEFT JOIN unit_of_measure u ON u.id=i.default_unit_id
WHERE i.is_active=1
GROUP BY i.id
ORDER BY i.name";

#[tauri::command]
pub fn get_balances(state: State<AppState>) -> AppResult<Vec<Balance>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare(BALANCE_SQL)?;
    let rows = stmt.query_map([], |r| {
        let qty: f64 = r.get(4)?;
        let avg: f64 = r.get(5)?;
        let reorder: f64 = r.get(6)?;
        Ok(Balance {
            item_id: r.get(0)?,
            name: r.get(1)?,
            category: r.get(2)?,
            unit_symbol: r.get(3)?,
            current_qty: qty,
            avg_unit_cost: avg,
            value: qty * avg,
            reorder_level: reorder,
            low_stock: reorder > 0.0 && qty <= reorder,
        })
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn get_dashboard_stats(state: State<AppState>) -> AppResult<DashboardStats> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare(BALANCE_SQL)?;
    let rows = stmt.query_map([], |r| {
        let qty: f64 = r.get(4)?;
        let avg: f64 = r.get(5)?;
        let reorder: f64 = r.get(6)?;
        Ok((qty, qty * avg, reorder > 0.0 && qty <= reorder))
    })?;
    let mut total_items = 0i64;
    let mut total_qty = 0.0;
    let mut total_worth = 0.0;
    let mut low = 0i64;
    for row in rows {
        let (qty, val, is_low) = row?;
        total_items += 1;
        total_qty += qty;
        total_worth += val;
        if is_low {
            low += 1;
        }
    }
    let incoming_value: f64 = conn.query_row(
        "SELECT COALESCE(SUM(total_value),0) FROM movement WHERE tag='INCOMING'",
        [],
        |r| r.get(0),
    )?;
    let outgoing_value: f64 = conn.query_row(
        "SELECT COALESCE(SUM(total_value),0) FROM movement WHERE tag='OUTGOING'",
        [],
        |r| r.get(0),
    )?;
    Ok(DashboardStats {
        total_items,
        total_qty,
        total_worth,
        low_stock_count: low,
        incoming_value,
        outgoing_value,
    })
}

// ----------------------------------------------------------------------------
// reports
// ----------------------------------------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlyFlow {
    pub label: String,
    pub incoming: f64,
    pub outgoing: f64,
}

#[tauri::command]
pub fn report_monthly_flow(state: State<AppState>) -> AppResult<Vec<MonthlyFlow>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT substr(occurred_at,1,7) AS ym,
                COALESCE(SUM(CASE WHEN tag='INCOMING' THEN total_value ELSE 0 END),0),
                COALESCE(SUM(CASE WHEN tag='OUTGOING' THEN total_value ELSE 0 END),0)
         FROM movement WHERE occurred_at <> '' GROUP BY ym ORDER BY ym",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(MonthlyFlow {
            label: r.get(0)?,
            incoming: r.get(1)?,
            outgoing: r.get(2)?,
        })
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn report_spend_by_vendor(state: State<AppState>) -> AppResult<Vec<ChartPoint>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT COALESCE(v.name,'(unknown)'), COALESCE(SUM(m.total_value),0)
         FROM movement m LEFT JOIN vendor v ON v.id=m.vendor_id
         WHERE m.tag='INCOMING' GROUP BY v.name ORDER BY 2 DESC LIMIT 12",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(ChartPoint {
            label: r.get(0)?,
            value: r.get(1)?,
        })
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn report_value_by_category(state: State<AppState>) -> AppResult<Vec<ChartPoint>> {
    let balances = get_balances(state)?;
    use std::collections::BTreeMap;
    let mut map: BTreeMap<String, f64> = BTreeMap::new();
    for b in balances {
        let key = if b.category.is_empty() {
            "(uncategorised)".to_string()
        } else {
            b.category
        };
        *map.entry(key).or_insert(0.0) += b.value;
    }
    Ok(map
        .into_iter()
        .map(|(label, value)| ChartPoint { label, value })
        .collect())
}

// ----------------------------------------------------------------------------
// sessions
// ----------------------------------------------------------------------------

fn map_session(r: &Row) -> rusqlite::Result<Session> {
    Ok(Session {
        id: r.get(0)?,
        name: r.get(1)?,
        status: r.get(2)?,
        opened_at: r.get(3)?,
        closed_at: r.get(4)?,
        notes: r.get(5)?,
    })
}

#[tauri::command]
pub fn list_sessions(state: State<AppState>) -> AppResult<Vec<Session>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id,name,status,opened_at,closed_at,notes FROM session ORDER BY opened_at DESC")?;
    let rows = stmt.query_map([], map_session)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

#[tauri::command]
pub fn upsert_session(state: State<AppState>, mut s: Session) -> AppResult<Session> {
    let conn = state.db.lock().unwrap();
    if s.id.is_empty() {
        s.id = new_id();
        s.opened_at = now();
        conn.execute(
            "INSERT INTO session (id,name,status,opened_at,closed_at,notes) VALUES (?1,?2,?3,?4,?5,?6)",
            params![s.id, s.name, s.status, s.opened_at, s.closed_at, s.notes],
        )?;
    } else {
        conn.execute(
            "UPDATE session SET name=?2,status=?3,closed_at=?4,notes=?5 WHERE id=?1",
            params![s.id, s.name, s.status, s.closed_at, s.notes],
        )?;
    }
    Ok(s)
}

#[tauri::command]
pub fn close_session(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute(
        "UPDATE session SET status='closed', closed_at=?2 WHERE id=?1",
        params![id, now()],
    )?;
    Ok(())
}

#[tauri::command]
pub fn delete_session(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("DELETE FROM session WHERE id=?1", params![id])?;
    Ok(())
}

// ----------------------------------------------------------------------------
// custom field definitions
// ----------------------------------------------------------------------------

#[tauri::command]
pub fn list_field_defs(state: State<AppState>, entity: Option<String>) -> AppResult<Vec<CustomFieldDef>> {
    let conn = state.db.lock().unwrap();
    let (sql, has_filter) = match &entity {
        Some(_) => (
            "SELECT id,entity,key,label,data_type,options,required,sort_order FROM custom_field_def WHERE entity=?1 ORDER BY sort_order,label",
            true,
        ),
        None => (
            "SELECT id,entity,key,label,data_type,options,required,sort_order FROM custom_field_def ORDER BY entity,sort_order,label",
            false,
        ),
    };
    let mut stmt = conn.prepare(sql)?;
    let mapper = |r: &Row| -> rusqlite::Result<CustomFieldDef> {
        Ok(CustomFieldDef {
            id: r.get(0)?,
            entity: r.get(1)?,
            key: r.get(2)?,
            label: r.get(3)?,
            data_type: r.get(4)?,
            options: parse_json(r.get(5)?),
            required: r.get::<_, i64>(6)? != 0,
            sort_order: r.get(7)?,
        })
    };
    let rows: Vec<CustomFieldDef> = if has_filter {
        stmt.query_map(params![entity.unwrap()], mapper)?
            .collect::<Result<_, _>>()?
    } else {
        stmt.query_map([], mapper)?.collect::<Result<_, _>>()?
    };
    Ok(rows)
}

#[tauri::command]
pub fn upsert_field_def(state: State<AppState>, mut def: CustomFieldDef) -> AppResult<CustomFieldDef> {
    let conn = state.db.lock().unwrap();
    let opts = json_str(&def.options);
    if def.id.is_empty() {
        def.id = new_id();
        conn.execute(
            "INSERT INTO custom_field_def (id,entity,key,label,data_type,options,required,sort_order)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![def.id, def.entity, def.key, def.label, def.data_type, opts, def.required as i64, def.sort_order],
        )?;
    } else {
        conn.execute(
            "UPDATE custom_field_def SET entity=?2,key=?3,label=?4,data_type=?5,options=?6,required=?7,sort_order=?8 WHERE id=?1",
            params![def.id, def.entity, def.key, def.label, def.data_type, opts, def.required as i64, def.sort_order],
        )?;
    }
    Ok(def)
}

#[tauri::command]
pub fn delete_field_def(state: State<AppState>, id: String) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    conn.execute("DELETE FROM custom_field_def WHERE id=?1", params![id])?;
    Ok(())
}

// ----------------------------------------------------------------------------
// export / backup
// ----------------------------------------------------------------------------

/// Export movements (optionally filtered by session) to a CSV file at `path`.
#[tauri::command]
pub fn export_movements_csv(
    state: State<AppState>,
    path: String,
    session_id: Option<String>,
) -> AppResult<String> {
    let movements = list_movements(
        state,
        Some(MovementFilter {
            tag: None,
            item_id: None,
            session_id,
            limit: None,
        }),
    )?;
    let mut wtr = csv::Writer::from_path(&path)?;
    wtr.write_record([
        "Date", "Tag", "Item", "Quantity", "Unit", "UnitPrice", "TotalValue", "Vendor", "Project",
        "Labourer", "Reference", "Notes",
    ])?;
    for m in &movements {
        let rec: [String; 12] = [
            m.occurred_at.clone(),
            m.tag.clone(),
            m.item_name.clone(),
            m.quantity.to_string(),
            m.unit_symbol.clone(),
            m.unit_price.to_string(),
            m.total_value.to_string(),
            m.vendor_name.clone().unwrap_or_default(),
            m.project_name.clone().unwrap_or_default(),
            m.labourer_name.clone().unwrap_or_default(),
            m.reference_no.clone(),
            m.notes.clone(),
        ];
        wtr.write_record(&rec)?;
    }
    wtr.flush()?;
    Ok(path)
}

/// Export current inventory balances to a CSV file.
#[tauri::command]
pub fn export_balances_csv(state: State<AppState>, path: String) -> AppResult<String> {
    let balances = get_balances(state)?;
    let mut wtr = csv::Writer::from_path(&path)?;
    wtr.write_record(["Item", "Category", "OnHand", "Unit", "AvgCost", "Value", "LowStock"])?;
    for b in &balances {
        let rec: [String; 7] = [
            b.name.clone(),
            b.category.clone(),
            b.current_qty.to_string(),
            b.unit_symbol.clone(),
            b.avg_unit_cost.to_string(),
            b.value.to_string(),
            if b.low_stock { "YES".into() } else { String::new() },
        ];
        wtr.write_record(&rec)?;
    }
    wtr.flush()?;
    Ok(path)
}

/// Copy the live SQLite database file to `path` (full backup / "Save As").
#[tauri::command]
pub fn export_database(state: State<AppState>, path: String) -> AppResult<String> {
    {
        // checkpoint WAL so the copied file is complete
        let conn = state.db.lock().unwrap();
        let _ = conn.pragma_update(None, "wal_checkpoint", "TRUNCATE");
    }
    std::fs::copy(&state.db_path, &path)?;
    Ok(path)
}

/// Where the database lives on disk (shown in Settings).
#[tauri::command]
pub fn db_location(state: State<AppState>) -> AppResult<String> {
    Ok(state.db_path.to_string_lossy().to_string())
}
