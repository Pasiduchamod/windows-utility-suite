mod commands;
mod security;

use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::Manager;

struct EngineProcess(Mutex<Option<Child>>);

fn spawn_local_engine(app: &tauri::AppHandle) -> Option<Child> {
    // 1. Production: check all possible Tauri resource layouts for the bundled standalone engine
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join("engine").join("utility-engine.exe"));
        candidates.push(res_dir.join("engine").join("utility-engine.exe"));
        candidates.push(res_dir.join("utility-engine.exe"));
    }
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            candidates.push(exe_dir.join("resources").join("engine").join("utility-engine.exe"));
            candidates.push(exe_dir.join("engine").join("utility-engine.exe"));
        }
    }

    for bundled in candidates {
        if bundled.is_file() {
            let mut cmd = Command::new(bundled);
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
            }
            return cmd.spawn().ok();
        }
    }

    // 2. Development fallback: launch python-backend/local_server.py silently
    let dev_script = PathBuf::from("../python-backend/local_server.py");
    let script = if dev_script.exists() {
        dev_script
    } else {
        PathBuf::from("python-backend/local_server.py")
    };

    if script.exists() {
        let mut cmd = Command::new("python");
        cmd.arg(script);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        return cmd.spawn().ok();
    }

    None
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(EngineProcess(Mutex::new(None)))
        .setup(|app| {
            let child = spawn_local_engine(app.handle());
            if let Some(state) = app.try_state::<EngineProcess>() {
                if let Ok(mut slot) = state.0.lock() {
                    *slot = child;
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                if let Some(state) = window.try_state::<EngineProcess>() {
                    if let Ok(mut slot) = state.0.lock() {
                        if let Some(mut child) = slot.take() {
                            let _ = child.kill();
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_system_paths,
            commands::inspect_files,
            commands::check_dependencies,
            commands::open_path_in_shell,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
