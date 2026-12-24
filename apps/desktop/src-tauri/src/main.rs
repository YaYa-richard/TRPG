#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde::{Deserialize, Serialize};
use std::{io::{BufRead, BufReader, Read, Write}, net::{SocketAddr, TcpStream}, process::{Child, Command, Stdio}, sync::{Arc, Mutex}, time::{Duration, Instant}};
use tauri::Manager;

#[derive(Default)]
struct HostInner { child: Option<Child>, port: Option<u16>, token: Option<String>, error: Option<String>, started: Option<Instant> }
struct HostProcess(Arc<Mutex<HostInner>>);
#[derive(Serialize)]
struct HostStatus { status: &'static str, detail: String }
#[derive(Deserialize)]
struct Handshake { event: String, port: u16, token: String }

fn healthy(port: u16, token: &str) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(500)) else { return false; };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(500)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(500)));
    let request = format!("GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer {}\r\nConnection: close\r\n\r\n", token);
    if stream.write_all(request.as_bytes()).is_err() { return false; }
    let mut response = String::new();
    if stream.take(8192).read_to_string(&mut response).is_err() { return false; }
    let Some((headers, body)) = response.split_once("\r\n\r\n") else { return false; };
    if !headers.starts_with("HTTP/1.1 200 ") { return false; }
    let Ok(json) = serde_json::from_str::<serde_json::Value>(body) else { return false; };
    json["status"] == "ok" && json["service"] == "trpg-host"
}

#[tauri::command]
fn host_status(state: tauri::State<'_, HostProcess>) -> HostStatus {
    #[cfg(debug_assertions)]
    { let _ = state; return HostStatus { status: "development", detail: "开发模式：连接单独启动的本地主机服务。".into() }; }
    #[cfg(not(debug_assertions))]
    {
        let Ok(mut inner) = state.0.lock() else { return HostStatus { status: "error", detail: "无法读取主机状态。".into() }; };
        if let Some(child) = inner.child.as_mut() {
            match child.try_wait() {
                Ok(Some(status)) => { inner.error = Some(format!("主机服务已退出（{}）。", status)); inner.port = None; inner.token = None; }
                Err(_) => inner.error = Some("无法检查主机进程。".into()),
                _ => (),
            }
        }
        if let Some(error) = &inner.error { return HostStatus { status: "error", detail: error.clone() }; }
        match (inner.port, inner.token.as_deref()) {
            (Some(port), Some(token)) if healthy(port, token) => {
                if inner.child.as_mut().is_some_and(|child| matches!(child.try_wait(), Ok(None))) {
                    HostStatus { status: "ready", detail: "本地主机已连接。".into() }
                } else {
                    HostStatus { status: "error", detail: "主机服务已退出。".into() }
                }
            },
            (Some(_), Some(_)) => HostStatus { status: "error", detail: "主机未响应或身份验证失败。".into() },
            _ if inner.started.is_some_and(|start| start.elapsed() > Duration::from_secs(15)) => HostStatus { status: "error", detail: "主机启动超时，请检查应用数据目录和日志。".into() },
            _ => HostStatus { status: "starting", detail: "正在启动本地主机…".into() },
        }
    }
}


fn demo_session_path(session_id: Option<String>, suffix: &str) -> Result<String, String> {
    let id = session_id.ok_or("缺少存档编号")?;
    if id.len() != 36 || !id.bytes().enumerate().all(|(i, b)| if [8, 13, 18, 23].contains(&i) { b == b'-' } else { b.is_ascii_hexdigit() }) {
        return Err("存档编号无效".into());
    }
    Ok(format!("/demo/sessions/{}{}", id, suffix))
}

#[tauri::command]
fn demo_request(state: tauri::State<'_, HostProcess>, operation: String, session_id: Option<String>, payload: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    let (method, path) = match operation.as_str() {
        "create" => ("POST", "/demo/sessions".to_string()),
        "load" => ("GET", demo_session_path(session_id, "")?),
        "action" => ("POST", demo_session_path(session_id, "/actions")?),
        _ => return Err("不支持的操作".into()),
    };
    let mut inner = state.0.lock().map_err(|_| "无法读取主机状态")?;
    if !inner.child.as_mut().is_some_and(|child| matches!(child.try_wait(), Ok(None))) { return Err("主机服务未运行".into()); }
    let port = inner.port.ok_or("主机服务尚未就绪")?;
    let token = inner.token.as_deref().ok_or("主机服务尚未就绪")?;
    let body = if method == "POST" { serde_json::to_string(&payload.ok_or("缺少请求内容")?).map_err(|_| "请求格式无效")? } else { String::new() };
    if body.len() > 8192 { return Err("请求内容过大".into()); }
    send_demo_http(port, token, method, &path, &body)

}

fn send_demo_http(port: u16, token: &str, method: &str, path: &str, body: &str) -> Result<serde_json::Value, String> {
    let address = SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_secs(2)).map_err(|_| "无法连接主机服务")?;
    stream.set_read_timeout(Some(Duration::from_secs(3))).map_err(|_| "无法设置通信超时")?;
    stream.set_write_timeout(Some(Duration::from_secs(3))).map_err(|_| "无法设置通信超时")?;
    let request = format!("{} {} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", method, path, token, body.len(), body);
    stream.write_all(request.as_bytes()).map_err(|_| "发送请求失败")?;
    let mut response = String::new();
    stream.take(65536).read_to_string(&mut response).map_err(|_| "读取主机响应失败")?;
    let (headers, data) = response.split_once("\r\n\r\n").ok_or("主机响应无效")?;
    let result: serde_json::Value = serde_json::from_str(data).map_err(|_| "主机响应无效")?;
    if !headers.starts_with("HTTP/1.1 200 ") { return Err(result["error"].as_str().unwrap_or("主机请求失败").to_string()); }
    Ok(result)
}

#[cfg(not(debug_assertions))]
fn start_host(state: Arc<Mutex<HostInner>>, data_dir: std::path::PathBuf, executable: std::path::PathBuf) {
    std::thread::spawn(move || {
        let result = (|| -> Result<(), String> {
            std::fs::create_dir_all(&data_dir).map_err(|e| format!("无法创建数据目录：{}", e))?;
            let log = std::fs::OpenOptions::new().create(true).append(true).open(data_dir.join("host.log")).map_err(|e| format!("无法打开主机日志：{}", e))?;
            let mut command = Command::new(executable);
            command.env("TRPG_DATABASE_PATH", data_dir.join("trpg.sqlite")).env("TRPG_MANAGED", "1")
                .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::from(log));
            #[cfg(target_os = "windows")]
            { use std::os::windows::process::CommandExt; command.creation_flags(0x08000000); }
            let mut child = command.spawn().map_err(|e| format!("无法启动主机服务：{}", e))?;
            let stdout = child.stdout.take().ok_or("无法读取主机启动状态")?;
            { let mut inner = state.lock().map_err(|_| "无法保存主机状态")?; inner.child = Some(child); }
            let mut reader = BufReader::new(stdout);
            let mut line = String::new();
            reader.by_ref().take(4096).read_line(&mut line).map_err(|_| "无法读取主机启动信息")?;
            let handshake: Handshake = serde_json::from_str(&line).map_err(|_| "主机启动失败，请检查数据目录和权限")?;
            if handshake.event != "host_ready" || handshake.port == 0 || handshake.token.len() != 64 || !handshake.token.bytes().all(|c| c.is_ascii_hexdigit()) { return Err("主机启动信息无效".into()); }
            { let mut inner = state.lock().map_err(|_| "无法保存主机状态")?; inner.port = Some(handshake.port); inner.token = Some(handshake.token); }
            // Keep draining stdout until the process exits; do not log the handshake secret.
            let _ = std::io::copy(&mut reader, &mut std::io::sink());
            Ok(())
        })();
        if let Err(error) = result { if let Ok(mut inner) = state.lock() { inner.error = Some(error); } }
    });
}

fn main() {
    let app = tauri::Builder::default().setup(|app| {
        let state = Arc::new(Mutex::new(HostInner { started: Some(Instant::now()), ..Default::default() }));
        #[cfg(not(debug_assertions))]
        {
            let data_dir = app.path().app_data_dir()?;
            let executable = std::env::current_exe()?.parent().ok_or("missing executable directory")?.join(if cfg!(windows) { "trpg-host.exe" } else { "trpg-host" });
            start_host(state.clone(), data_dir, executable);
        }
        app.manage(HostProcess(state));
        Ok(())
    }).invoke_handler(tauri::generate_handler![host_status, demo_request])
        .build(tauri::generate_context!()).expect("failed to build desktop application");
    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            if let Ok(mut host) = app.state::<HostProcess>().0.lock() {
                if let Some(mut child) = host.child.take() {
                    drop(child.stdin.take());
                    let deadline = Instant::now() + Duration::from_secs(2);
                    while Instant::now() < deadline { if matches!(child.try_wait(), Ok(Some(_))) { return; } std::thread::sleep(Duration::from_millis(50)); }
                    let _ = child.kill(); let _ = child.wait();
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::{healthy, send_demo_http, demo_session_path};
    use std::{io::{Read, Write}, net::TcpListener, thread};
    fn fake_host(status: &str, body: &str) -> (u16, thread::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let response = format!("HTTP/1.1 {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", status, body.len(), body);
        let handle = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buf = [0; 2048]; let n = stream.read(&mut buf).unwrap();
            stream.write_all(response.as_bytes()).unwrap();
            String::from_utf8_lossy(&buf[..n]).into_owned()
        });
        (port, handle)
    }
    #[test]
    fn health_check_sends_secret_and_verifies_service_identity() {
        let (port, server) = fake_host("200 OK", r#"{"status":"ok","service":"trpg-host"}"#);
        assert!(healthy(port, "test-secret"));
        assert!(server.join().unwrap().contains("Authorization: Bearer test-secret\r\n"));
        let (port, server) = fake_host("200 OK", r#"{"status":"ok","service":"unrelated"}"#);
        assert!(!healthy(port, "test-secret")); server.join().unwrap();
        let (port, server) = fake_host("401 Unauthorized", r#"{"error":"unauthorized"}"#);
        assert!(!healthy(port, "test-secret")); server.join().unwrap();
    }
    #[test]
    fn demo_proxy_validates_paths_and_handles_success_and_errors() {
        assert!(demo_session_path(Some("not-a-uuid\r\nX:evil".into()), "").is_err());
        let path = demo_session_path(Some("12345678-1234-4123-8123-123456789abc".into()), "/actions").unwrap();
        let (port, server) = fake_host("200 OK", r#"{"state":{"version":1}}"#);
        let response = send_demo_http(port, "secret", "POST", &path, r#"{"x":1}"#).unwrap();
        assert_eq!(response["state"]["version"], 1);
        let request = server.join().unwrap();
        assert!(request.starts_with("POST /demo/sessions/12345678-1234-4123-8123-123456789abc/actions HTTP/1.1\r\n"));
        assert!(request.contains("Authorization: Bearer secret\r\n"));
        let (port, server) = fake_host("409 Conflict", r#"{"error":"状态已更新"}"#);
        assert_eq!(send_demo_http(port, "secret", "GET", "/demo/sessions/x", "").unwrap_err(), "状态已更新");
        server.join().unwrap();
    }

}
