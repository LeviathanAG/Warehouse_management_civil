mod commands;
mod db;
mod error;
mod models;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = db::init().expect("failed to initialise database");

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            // units
            list_units,
            upsert_unit,
            delete_unit,
            // items
            list_items,
            upsert_item,
            delete_item,
            // vendors
            list_vendors,
            get_vendor,
            upsert_vendor,
            delete_vendor,
            get_vendor_supplies,
            // labourers
            list_labourers,
            get_labourer,
            upsert_labourer,
            delete_labourer,
            get_labourer_materials,
            // projects
            list_projects,
            upsert_project,
            delete_project,
            // movements
            list_movements,
            add_movement,
            update_movement,
            delete_movement,
            // inventory + dashboard
            get_balances,
            get_dashboard_stats,
            // reports
            report_monthly_flow,
            report_spend_by_vendor,
            report_value_by_category,
            // sessions
            list_sessions,
            upsert_session,
            close_session,
            delete_session,
            // custom fields
            list_field_defs,
            upsert_field_def,
            delete_field_def,
            // export / backup
            export_movements_csv,
            export_balances_csv,
            export_database,
            db_location,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Civil Warehouse");
}
