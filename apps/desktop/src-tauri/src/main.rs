#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{process::{Child, Command}, sync::Mutex};
use tauri::Manager;

struct HostProcess(Mutex<Option<Child>>);

fn main() {
    let app = tauri::Builder::default()
        .setup(|app| {
            // Development uses the separately started npm host; release bundles a standalone Node SEA.
            #[cfg(not(debug_assertions))]
            {
                let data_dir = app.path().app_data_dir()?;
                std::fs::create_dir_all(&data_dir)?;
                let executable = std::env::current_exe()?.parent().ok_or("missing executable directory")?.join(if cfg!(windows) { "trpg-host.exe" } else { "trpg-host" });
                let child = Command::new(executable)
                    .env("TRPG_DATABASE_PATH", data_dir.join("trpg.sqlite"))
                    .spawn()?;
                app.manage(HostProcess(Mutex::new(Some(child))));
            }
            #[cfg(debug_assertions)]
            app.manage(HostProcess(Mutex::new(None)));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build desktop application");
    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            if let Ok(mut host) = app.state::<HostProcess>().0.lock() {
                if let Some(mut child) = host.take() { let _ = child.kill(); let _ = child.wait(); }
            }
        }
    });
}
