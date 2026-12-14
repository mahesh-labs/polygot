mod updater;

use serde::Serialize;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::Command;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DesktopInfo {
    desktop: bool,
    tauri: bool,
    platform: String,
    arch: String,
    install_mode: String,
}

#[derive(Serialize)]
struct OAuthTokenResult {
    access_token: String,
    expires_in: u64,
}

fn spawn_system_browser(url: &str) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only http/https URLs are supported.".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn get_desktop_info() -> DesktopInfo {
    DesktopInfo {
        desktop: true,
        tauri: true,
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        install_mode: updater::detect_install_mode().to_string(),
    }
}

#[tauri::command]
fn get_desktop_update_status() -> updater::DesktopUpdateStatus {
    updater::get_status()
}

#[tauri::command]
fn start_desktop_update(
    app: tauri::AppHandle,
    payload: updater::DesktopUpdatePayload,
) -> updater::StartDesktopUpdateResult {
    updater::start_update(app, payload)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    spawn_system_browser(url.trim())
}

fn generate_state_nonce() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id() as u128;
    format!("pg_{:x}_{:x}", nanos, pid ^ (nanos >> 17))
}

fn render_oauth_handoff_html(state: &str, client_id: &str, app_name: &str) -> String {
    let js_state = serde_json::to_string(state).unwrap_or_else(|_| "\"\"".to_string());
    let js_client = serde_json::to_string(client_id).unwrap_or_else(|_| "\"\"".to_string());
    let safe_name = app_name
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    let is_premium = app_name.to_lowercase().contains("premium");
    let bg = if is_premium { "#120e07" } else { "#0b0d17" };
    let card_bg = if is_premium { "#1c160b" } else { "#151932" };
    let border = if is_premium { "#a16207" } else { "#4f46e5" };

    format!(
        r#"<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Sign in to {safe_name}</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: {bg}; color: #fff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }}
    .card {{ width: 100%; max-width: 420px; background: {card_bg}; border: 2px solid {border}; border-radius: 22px; padding: 28px 24px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.45); }}
    h1 {{ margin: 0; font-size: 22px; font-weight: 800; }}
    p {{ margin: 10px 0 0; font-size: 13.5px; color: #cbd5e1; line-height: 1.5; }}
    .gbtn {{ margin-top: 22px; width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: 13px 18px; border-radius: 12px; border: none; background: #fff; color: #111827; font-size: 15px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,0.25); }}
    .gbtn:hover {{ background: #f1f5f9; }}
    .gbtn:disabled {{ opacity: 0.65; cursor: wait; }}
    .status {{ margin-top: 16px; padding: 11px 14px; border-radius: 12px; font-size: 13px; font-weight: 600; display: none; }}
    .status.ok {{ display: block; background: rgba(16,185,129,0.16); border: 1px solid rgba(16,185,129,0.45); color: #34d399; }}
    .status.err {{ display: block; background: rgba(244,63,94,0.16); border: 1px solid rgba(244,63,94,0.45); color: #fb7185; }}
  </style>
  <script src="https://accounts.google.com/gsi/client" async defer></script>
</head>
<body>
  <div class="card">
    <h1>Sign in to {safe_name}</h1>
    <p>Continue with your Google account to sync progress and unlock your desktop app session.</p>
    <button id="signin-btn" class="gbtn" type="button">Continue with Google</button>
    <div id="status" class="status"></div>
  </div>
  <script>
    const STATE = {js_state};
    const CLIENT_ID = {js_client};
    const SCOPE = 'https://www.googleapis.com/auth/drive.appdata openid email profile';
    const btn = document.getElementById('signin-btn');
    const statusEl = document.getElementById('status');
    let completed = false;
    let tokenClient = null;
    function showStatus(m, ok) {{ statusEl.textContent = m; statusEl.className = 'status ' + (ok ? 'ok' : 'err'); }}
    async function sendResult(payload) {{
      await fetch('/__desktop/auth/complete', {{
        method: 'POST',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify(Object.assign({{ state: STATE }}, payload))
      }});
    }}
    function ensureClient() {{
      if (tokenClient) return tokenClient;
      if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) return null;
      tokenClient = window.google.accounts.oauth2.initTokenClient({{
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: async (r) => {{
          if (r.error) {{
            btn.disabled = false;
            showStatus('Sign-in failed: ' + (r.error_description || r.error), false);
            await sendResult({{ error: r.error_description || r.error }});
            return;
          }}
          completed = true;
          btn.style.display = 'none';
          showStatus('Signed in! You can close this tab and return to {safe_name}.', true);
          await sendResult({{ access_token: r.access_token, expires_in: Number(r.expires_in || 3500) }});
          setTimeout(() => {{ try {{ window.close(); }} catch (e) {{}} }}, 1100);
        }},
        error_callback: (e) => {{
          btn.disabled = false;
          showStatus((e && e.message) || 'Popup closed or blocked. Click Continue with Google to retry.', false);
        }}
      }});
      return tokenClient;
    }}
    btn.addEventListener('click', () => {{
      const tc = ensureClient();
      if (!tc) {{ showStatus('Google Sign-In is still loading — click again in a moment.', false); return; }}
      btn.disabled = true;
      statusEl.className = 'status';
      tc.requestAccessToken({{ prompt: 'select_account' }});
    }});
    window.addEventListener('pagehide', () => {{
      if (!completed && navigator.sendBeacon) {{
        navigator.sendBeacon('/__desktop/auth/cancel', new Blob([JSON.stringify({{ state: STATE }})], {{ type: 'application/json' }}));
      }}
    }});
  </script>
</body>
</html>"#
    )
}

fn write_http_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8]) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body);
    let _ = stream.flush();
}

fn read_http_request(stream: &mut TcpStream) -> Option<(String, String, String)> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0u8; 2048];
    let mut header_end = None;

    while buf.len() < 65536 {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                buf.extend_from_slice(&chunk[..n]);
                if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                    header_end = Some(pos + 4);
                    break;
                }
            }
            Err(_) => break,
        }
    }

    let hdr_end = header_end?;
    let header_str = String::from_utf8_lossy(&buf[..hdr_end]).to_string();
    let mut lines = header_str.lines();
    let req_line = lines.next()?;
    let mut parts = req_line.split_whitespace();
    let method = parts.next()?.to_string();
    let target = parts.next()?.to_string();

    let mut content_len: usize = 0;
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                content_len = v.trim().parse().unwrap_or(0).min(65536);
            }
        }
    }

    let mut body = buf[hdr_end..].to_vec();
    while body.len() < content_len {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => body.extend_from_slice(&chunk[..n]),
            Err(_) => break,
        }
    }
    body.truncate(content_len);
    let body_str = String::from_utf8_lossy(&body).to_string();
    Some((method, target, body_str))
}

/// On-demand, short-lived loopback OAuth helper — ONLY binds a port while the user is signing in
/// and immediately shuts down as soon as the Google token arrives (or times out after 3 min).
#[tauri::command]
async fn google_oauth_sign_in(
    client_id: String,
    app_name: Option<String>,
) -> Result<OAuthTokenResult, String> {
    let clean_client = client_id.trim().to_string();
    if clean_client.is_empty() {
        return Err("Missing Google OAuth Client ID.".to_string());
    }
    let display_name = app_name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "Polygot".to_string());

    tauri::async_runtime::spawn_blocking(move || -> Result<OAuthTokenResult, String> {
        let preferred_ports = [8080u16, 18420, 18421, 0];
        let mut listener_opt = None;
        for port in preferred_ports {
            if let Ok(l) = TcpListener::bind(("127.0.0.1", port)) {
                listener_opt = Some(l);
                break;
            }
        }
        let listener = listener_opt
            .ok_or_else(|| "Could not start local sign-in callback listener.".to_string())?;
        let port = listener
            .local_addr()
            .map_err(|e| format!("Failed reading callback port: {e}"))?
            .port();
        listener
            .set_nonblocking(true)
            .map_err(|e| format!("Listener config error: {e}"))?;

        let state = generate_state_nonce();
        let html = render_oauth_handoff_html(&state, &clean_client, &display_name);
        let auth_url = format!("http://localhost:{port}/__desktop/auth?state={state}");
        spawn_system_browser(&auth_url)?;

        let deadline = Instant::now() + Duration::from_secs(180);
        while Instant::now() < deadline {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    if let Some((method, target, body)) = read_http_request(&mut stream) {
                        let path = target.split('?').next().unwrap_or("/");
                        if method == "GET" && path == "/__desktop/auth" {
                            write_http_response(
                                &mut stream,
                                "200 OK",
                                "text/html; charset=utf-8",
                                html.as_bytes(),
                            );
                        } else if method == "POST" && path == "/__desktop/auth/complete" {
                            write_http_response(
                                &mut stream,
                                "200 OK",
                                "application/json",
                                br#"{"ok":true}"#,
                            );
                            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&body) {
                                if val.get("state").and_then(|v| v.as_str()) == Some(state.as_str())
                                {
                                    if let Some(tok) =
                                        val.get("access_token").and_then(|v| v.as_str())
                                    {
                                        if !tok.is_empty() {
                                            let exp = val
                                                .get("expires_in")
                                                .and_then(|v| v.as_u64())
                                                .unwrap_or(3500);
                                            return Ok(OAuthTokenResult {
                                                access_token: tok.to_string(),
                                                expires_in: exp,
                                            });
                                        }
                                    }
                                    if let Some(err) = val.get("error").and_then(|v| v.as_str()) {
                                        return Err(err.to_string());
                                    }
                                }
                            }
                        } else if method == "POST" && path == "/__desktop/auth/cancel" {
                            write_http_response(
                                &mut stream,
                                "200 OK",
                                "application/json",
                                br#"{"ok":true}"#,
                            );
                            return Err("Google Sign-In was cancelled.".to_string());
                        } else {
                            write_http_response(
                                &mut stream,
                                "404 Not Found",
                                "text/plain",
                                b"Not Found",
                            );
                        }
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(60));
                }
                Err(_) => {
                    std::thread::sleep(Duration::from_millis(100));
                }
            }
        }
        Err("Timed out waiting for Google Sign-In in your browser.".to_string())
    })
    .await
    .map_err(|e| format!("Sign-in task failed: {e}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_desktop_info,
            open_external_url,
            google_oauth_sign_in,
            get_desktop_update_status,
            start_desktop_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running Polygot desktop application");
}
