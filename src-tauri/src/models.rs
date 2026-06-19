use serde::{Deserialize, Serialize};
use serde_json::Value;

/// A material / SKU held in the warehouse.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    #[serde(default)]
    pub id: String,
    pub code: String,
    pub name: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub default_unit_id: Option<String>,
    #[serde(default)]
    pub reorder_level: f64,
    #[serde(default)]
    pub description: String,
    #[serde(default = "empty_obj")]
    pub custom: Value,
    #[serde(default = "default_true")]
    pub is_active: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// A configurable unit of measure (bags, kg, tonnes, nos, m3, ...).
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Unit {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub symbol: String,
    /// weight | count | volume | length | other
    #[serde(default)]
    pub kind: String,
}

/// A supplier.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Vendor {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub contact_person: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub gstin: String,
    #[serde(default)]
    pub address: String,
    #[serde(default)]
    pub rating: f64,
    #[serde(default = "empty_obj")]
    pub custom: Value,
    #[serde(default = "default_true")]
    pub is_active: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// A labourer / worker who can receive material (OUTGOING recipient).
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Labourer {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub skill: String,
    #[serde(default)]
    pub id_proof_type: String,
    #[serde(default)]
    pub id_proof_number: String,
    #[serde(default)]
    pub daily_wage: f64,
    #[serde(default)]
    pub project_id: Option<String>,
    #[serde(default = "empty_obj")]
    pub custom: Value,
    #[serde(default = "default_true")]
    pub is_active: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// A project / site, the other OUTGOING recipient.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub client: String,
    #[serde(default = "open_status")]
    pub status: String,
    #[serde(default = "empty_obj")]
    pub custom: Value,
    #[serde(default = "default_true")]
    pub is_active: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// A single stock movement — the heart of the system.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Movement {
    #[serde(default)]
    pub id: String,
    /// INCOMING | INHOUSE | OUTGOING
    pub tag: String,
    pub item_id: String,
    #[serde(default)]
    pub vendor_id: Option<String>,
    #[serde(default)]
    pub project_id: Option<String>,
    #[serde(default)]
    pub labourer_id: Option<String>,
    #[serde(default)]
    pub session_id: Option<String>,
    pub quantity: f64,
    #[serde(default)]
    pub unit_id: Option<String>,
    #[serde(default)]
    pub unit_price: f64,
    #[serde(default)]
    pub total_value: f64,
    #[serde(default)]
    pub reference_no: String,
    #[serde(default)]
    pub occurred_at: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default = "empty_obj")]
    pub custom: Value,
    #[serde(default)]
    pub created_at: String,
}

/// Joined movement row for display (includes related names).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementView {
    pub id: String,
    pub tag: String,
    pub item_id: String,
    pub item_name: String,
    pub vendor_id: Option<String>,
    pub vendor_name: Option<String>,
    pub project_id: Option<String>,
    pub project_name: Option<String>,
    pub labourer_id: Option<String>,
    pub labourer_name: Option<String>,
    pub session_id: Option<String>,
    pub quantity: f64,
    pub unit_id: Option<String>,
    pub unit_symbol: String,
    pub unit_price: f64,
    pub total_value: f64,
    pub reference_no: String,
    pub occurred_at: String,
    pub notes: String,
}

/// A work session.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default = "open_status")]
    pub status: String,
    #[serde(default)]
    pub opened_at: String,
    #[serde(default)]
    pub closed_at: Option<String>,
    #[serde(default)]
    pub notes: String,
}

/// A user-defined custom field definition.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomFieldDef {
    #[serde(default)]
    pub id: String,
    /// item | vendor | labourer | movement | project
    pub entity: String,
    pub key: String,
    pub label: String,
    /// text | number | date | bool | select
    #[serde(default = "text_type")]
    pub data_type: String,
    #[serde(default = "empty_arr")]
    pub options: Value,
    #[serde(default)]
    pub required: bool,
    #[serde(default)]
    pub sort_order: i64,
}

/// Derived current balance for an item.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Balance {
    pub item_id: String,
    pub name: String,
    pub category: String,
    pub unit_symbol: String,
    pub current_qty: f64,
    pub avg_unit_cost: f64,
    pub value: f64,
    pub reorder_level: f64,
    pub low_stock: bool,
}

/// Dashboard KPI bundle.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardStats {
    pub total_items: i64,
    pub total_qty: f64,
    pub total_worth: f64,
    pub low_stock_count: i64,
    pub incoming_value: f64,
    pub outgoing_value: f64,
}

/// A {label, value} pair for charts.
#[derive(Debug, Serialize)]
pub struct ChartPoint {
    pub label: String,
    pub value: f64,
}

/// Aggregated supply/issue line for vendor & labourer detail pages.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SupplyLine {
    pub item_id: String,
    pub item_name: String,
    pub total_qty: f64,
    pub unit_symbol: String,
    pub last_date: String,
    pub total_value: f64,
}

fn empty_obj() -> Value {
    Value::Object(serde_json::Map::new())
}
fn empty_arr() -> Value {
    Value::Array(vec![])
}
fn default_true() -> bool {
    true
}
fn open_status() -> String {
    "open".to_string()
}
fn text_type() -> String {
    "text".to_string()
}
