use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::io::Read;
use tauri::{Emitter, Manager};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::menu::{Menu, MenuItem};

static CHAT_ID: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, serde::Serialize)]
struct ChatResponse {
    id: u64,
    text: String,
    done: bool,
}

#[derive(Clone, serde::Serialize)]
struct Notification {
    text: String,
    #[serde(rename = "type")]
    ntype: String, // "reminder", "alert", "nudge"
}

#[tauri::command]
async fn chat(message: String, app: tauri::AppHandle) -> Result<u64, String> {
    let id = CHAT_ID.fetch_add(1, Ordering::SeqCst);

    let _ = app.emit("chat-response", ChatResponse {
        id,
        text: String::new(),
        done: false,
    });

    std::thread::spawn(move || {
        let output = Command::new("openclaw")
            .args(["agent", "--agent", "butler", "--message", &message, "--json"])
            .output();

        match output {
            Ok(out) if out.status.success() => {
                let stdout = String::from_utf8_lossy(&out.stdout);
                let json_str = stdout.find('{').map(|i| &stdout[i..]).unwrap_or(&stdout);

                let text = if let Ok(json) = serde_json::from_str::<serde_json::Value>(json_str) {
                    json.get("result")
                        .and_then(|r| r.get("payloads"))
                        .and_then(|p| p.get(0))
                        .and_then(|p| p.get("text"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("🤔 没有收到回复")
                        .to_string()
                } else {
                    stdout.trim().to_string()
                };

                let _ = app.emit("chat-response", ChatResponse {
                    id,
                    text,
                    done: true,
                });
            }
            Ok(out) => {
                let stderr = String::from_utf8_lossy(&out.stderr);
                let _ = app.emit("chat-response", ChatResponse {
                    id,
                    text: format!("⚠️ 出错了：{}", stderr.lines().last().unwrap_or("未知错误")),
                    done: true,
                });
            }
            Err(e) => {
                let _ = app.emit("chat-response", ChatResponse {
                    id,
                    text: format!("⚠️ 无法启动：{}", e),
                    done: true,
                });
            }
        }
    });

    Ok(id)
}

/// Start a tiny HTTP server on port 19876 for external notifications
fn start_notification_server(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let server = match tiny_http::Server::http("127.0.0.1:19876") {
            Ok(s) => s,
            Err(e) => {
                eprintln!("Failed to start notification server: {}", e);
                return;
            }
        };
        println!("🔔 Notification server listening on http://127.0.0.1:19876");

        for mut request in server.incoming_requests() {
            // Only accept POST /notify
            if request.method() != &tiny_http::Method::Post {
                let resp = tiny_http::Response::from_string("Method not allowed")
                    .with_status_code(405);
                let _ = request.respond(resp);
                continue;
            }

            let url = request.url().to_string();
            if url != "/notify" {
                let resp = tiny_http::Response::from_string("Not found")
                    .with_status_code(404);
                let _ = request.respond(resp);
                continue;
            }

            // Read body
            let mut body = String::new();
            if request.as_reader().read_to_string(&mut body).is_err() {
                let resp = tiny_http::Response::from_string("Bad request")
                    .with_status_code(400);
                let _ = request.respond(resp);
                continue;
            }

            // Parse JSON: {"text": "...", "type": "reminder|alert|nudge"}
            let (text, ntype) = if let Ok(json) = serde_json::from_str::<serde_json::Value>(&body) {
                let text = json.get("text")
                    .and_then(|v| v.as_str())
                    .unwrap_or("🔔 通知")
                    .to_string();
                let ntype = json.get("type")
                    .and_then(|v| v.as_str())
                    .unwrap_or("reminder")
                    .to_string();
                (text, ntype)
            } else {
                // Plain text body
                (if body.is_empty() { "🔔 通知".to_string() } else { body }, "reminder".to_string())
            };

            // Show the window if hidden
            if let Some(w) = app.get_webview_window("companion") {
                let _ = w.show();
                let _ = w.set_focus();
            }

            // Emit to frontend
            let _ = app.emit("notification", Notification {
                text: text.clone(),
                ntype: ntype.clone(),
            });

            let resp = tiny_http::Response::from_string(
                format!("{{\"ok\":true,\"text\":\"{}\"}}", text.replace('"', "\\\""))
            ).with_header(
                "Content-Type: application/json".parse::<tiny_http::Header>().unwrap()
            );
            let _ = request.respond(resp);
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![chat])
        .setup(|app| {
            // Start notification HTTP server
            start_notification_server(app.handle().clone());

            let show_hide = MenuItem::with_id(app, "show_hide", "显示/隐藏", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_hide, &quit])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app: &tauri::AppHandle, event| {
                    match event.id.as_ref() {
                        "show_hide" => {
                            if let Some(w) = app.get_webview_window("companion") {
                                if w.is_visible().unwrap_or(false) {
                                    let _ = w.hide();
                                } else {
                                    let _ = w.show();
                                    let _ = w.set_focus();
                                }
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray: &tauri::tray::TrayIcon, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("companion") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                })
                .build(app)?;

            if let Some(w) = app.get_webview_window("companion") {
                let w2 = w.clone();
                w.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = w2.hide();
                    }
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
