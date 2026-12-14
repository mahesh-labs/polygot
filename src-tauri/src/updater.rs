use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopUpdateStatus {
    pub active: bool,
    pub stage: String,
    pub percent: u8,
    pub message: String,
    pub error: String,
    pub install_mode: String,
}

impl Default for DesktopUpdateStatus {
    fn default() -> Self {
        Self {
            active: false,
            stage: "idle".to_string(),
            percent: 0,
            message: String::new(),
            error: String::new(),
            install_mode: detect_install_mode().to_string(),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopUpdatePayload {
    #[serde(default)]
    pub app_image_url: String,
    #[serde(default)]
    pub deb_url: String,
    #[serde(default)]
    pub rpm_url: String,
    #[serde(default)]
    pub tar_gz_url: String,
    #[serde(default)]
    pub win_exe_url: String,
    #[serde(default)]
    pub win_portable_exe_url: String,
    #[serde(default)]
    pub win_msi_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartDesktopUpdateResult {
    pub ok: bool,
    pub fallback: bool,
    pub already_running: bool,
    pub install_mode: String,
    pub error: String,
}

static UPDATE_STATE: OnceLock<Mutex<DesktopUpdateStatus>> = OnceLock::new();

fn state_lock() -> &'static Mutex<DesktopUpdateStatus> {
    UPDATE_STATE.get_or_init(|| Mutex::new(DesktopUpdateStatus::default()))
}

fn set_status(active: bool, stage: &str, percent: u8, message: &str, error: &str, mode: &str) {
    if let Ok(mut st) = state_lock().lock() {
        st.active = active;
        st.stage = stage.to_string();
        st.percent = percent.min(100);
        st.message = message.to_string();
        st.error = error.to_string();
        if !mode.is_empty() {
            st.install_mode = mode.to_string();
        }
    }
}

pub fn get_status() -> DesktopUpdateStatus {
    state_lock()
        .lock()
        .map(|s| s.clone())
        .unwrap_or_default()
}

pub fn is_trusted_release_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    lower.starts_with("https://github.com/mahesh-labs/polygot/releases/download/")
        || lower.starts_with("https://objects.githubusercontent.com/")
        || lower.starts_with("https://release-assets.githubusercontent.com/")
}

fn is_trusted_redirect_host(host: &str) -> bool {
    let h = host.to_ascii_lowercase();
    h == "github.com"
        || h == "objects.githubusercontent.com"
        || h == "release-assets.githubusercontent.com"
        || h.ends_with(".githubusercontent.com")
}

fn is_dir_writable(dir: &Path) -> bool {
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let probe = dir.join(format!(".polygot-write-test-{}-{nonce}", std::process::id()));
    match File::create(&probe) {
        Ok(_) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

#[cfg(target_os = "linux")]
fn find_in_path(bin: &str) -> Option<PathBuf> {
    let path_var = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path_var) {
        let candidate = dir.join(bin);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

#[cfg(target_os = "linux")]
pub fn detect_install_mode() -> &'static str {
    if let Ok(appimage) = std::env::var("APPIMAGE") {
        let p = PathBuf::from(appimage.trim());
        if p.is_file() {
            if let Some(parent) = p.parent() {
                if is_dir_writable(parent) {
                    return "appimage";
                }
            }
        }
    }

    let exe = match std::env::current_exe() {
        Ok(p) => p,
        Err(_) => return "dev",
    };
    let exe_str = exe.to_string_lossy();
    if exe_str.contains("/target/debug/") || exe_str.contains("/target/release/") {
        return "dev";
    }

    if exe_str.starts_with("/usr/") || exe_str.starts_with("/opt/") {
        if let Some(dpkg) = find_in_path("dpkg") {
            if Command::new(dpkg)
                .args(["-S", exe_str.as_ref()])
                .output()
                .map(|o| o.status.success())
                .unwrap_or(false)
            {
                return "deb";
            }
        }
        if let Some(rpm) = find_in_path("rpm") {
            if Command::new(rpm)
                .args(["-qf", exe_str.as_ref()])
                .output()
                .map(|o| o.status.success())
                .unwrap_or(false)
            {
                return "rpm";
            }
        }
        if find_in_path("apt-get").is_some() || find_in_path("dpkg").is_some() {
            return "deb";
        }
        if find_in_path("dnf").is_some() || find_in_path("rpm").is_some() {
            return "rpm";
        }
        return "dev";
    }

    if let Some(parent) = exe.parent() {
        if is_dir_writable(parent) {
            return "tar";
        }
    }
    "dev"
}

#[cfg(target_os = "windows")]
pub fn detect_install_mode() -> &'static str {
    let exe = match std::env::current_exe() {
        Ok(p) => p,
        Err(_) => return "dev",
    };
    let exe_lower = exe.to_string_lossy().to_ascii_lowercase();
    if exe_lower.contains("\\target\\debug\\") || exe_lower.contains("\\target\\release\\") {
        return "dev";
    }

    if let Some(parent) = exe.parent() {
        if parent.join("uninstall.exe").is_file() || parent.join("unins000.exe").is_file() {
            return "nsis";
        }
        if parent.join(".msi-installed").is_file()
            || exe_lower.contains("\\program files\\")
            || exe_lower.contains("\\program files (x86)\\")
            || !is_dir_writable(parent)
        {
            return "msi";
        }
        return "portable-exe";
    }
    "dev"
}

#[cfg(not(any(target_os = "linux", target_os = "windows")))]
pub fn detect_install_mode() -> &'static str {
    "unsupported"
}

fn pick_asset_url(mode: &str, payload: &DesktopUpdatePayload) -> String {
    let candidate = match mode {
        "appimage" => payload.app_image_url.trim(),
        "deb" => payload.deb_url.trim(),
        "rpm" => payload.rpm_url.trim(),
        "tar" => payload.tar_gz_url.trim(),
        "nsis" => {
            if !payload.win_exe_url.trim().is_empty() {
                payload.win_exe_url.trim()
            } else {
                payload.win_msi_url.trim()
            }
        }
        "msi" => {
            if !payload.win_msi_url.trim().is_empty() {
                payload.win_msi_url.trim()
            } else {
                payload.win_exe_url.trim()
            }
        }
        "portable-exe" => {
            if !payload.win_portable_exe_url.trim().is_empty() {
                payload.win_portable_exe_url.trim()
            } else {
                payload.win_exe_url.trim()
            }
        }
        _ => "",
    };
    candidate.to_string()
}

fn update_cache_dir() -> PathBuf {
    #[cfg(target_os = "linux")]
    {
        if let Ok(xdg) = std::env::var("XDG_CACHE_HOME") {
            if !xdg.trim().is_empty() {
                return PathBuf::from(xdg).join("polygot").join("updates");
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            if !home.trim().is_empty() {
                return PathBuf::from(home)
                    .join(".cache")
                    .join("polygot")
                    .join("updates");
            }
        }
    }
    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            if !local_app.trim().is_empty() {
                return PathBuf::from(local_app).join("Polygot").join("updates");
            }
        }
    }
    std::env::temp_dir().join("polygot-updates")
}

fn safe_filename_from_url(url: &str, fallback: &str) -> String {
    let without_query = url.split('?').next().unwrap_or(url);
    let raw = without_query.rsplit('/').next().unwrap_or("").trim();
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    if cleaned.is_empty() || cleaned.starts_with('.') {
        fallback.to_string()
    } else {
        cleaned
    }
}

fn download_file_with_progress(url: &str, dest_path: &Path, mode: &str) -> Result<(), String> {
    let policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 8 {
            return attempt.error("Too many redirects while downloading update.");
        }
        let next = attempt.url();
        if next.scheme() != "https" {
            return attempt.error("Blocked non-HTTPS update redirect.");
        }
        match next.host_str() {
            Some(host) if is_trusted_redirect_host(host) => attempt.follow(),
            _ => attempt.error("Blocked untrusted redirect host during update download."),
        }
    });

    let client = reqwest::blocking::Client::builder()
        .user_agent("Polygot-Desktop-Updater")
        .redirect(policy)
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|e| format!("Failed to initialize updater HTTP client: {e}"))?;

    set_status(true, "downloading", 1, "Connecting to GitHub Releases...", "", mode);

    let mut resp = client
        .get(url)
        .send()
        .map_err(|e| format!("Failed downloading update: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "GitHub Releases returned HTTP {}.",
            resp.status().as_u16()
        ));
    }

    let total = resp.content_length().unwrap_or(0);
    let part_path = dest_path.with_extension("part");
    let mut out = File::create(&part_path)
        .map_err(|e| format!("Could not create download file: {e}"))?;

    let mut buf = [0u8; 32768];
    let mut downloaded: u64 = 0;
    let mut last_pct: i32 = -1;

    loop {
        let n = resp
            .read(&mut buf)
            .map_err(|e| format!("Download interrupted: {e}"))?;
        if n == 0 {
            break;
        }
        out.write_all(&buf[..n])
            .map_err(|e| format!("Disk write error during download: {e}"))?;
        downloaded += n as u64;

        if total > 0 {
            let pct = ((downloaded.saturating_mul(100)) / total).min(99) as i32;
            if pct >= last_pct + 2 || pct == 99 {
                last_pct = pct;
                set_status(
                    true,
                    "downloading",
                    pct as u8,
                    &format!("Downloading update... {pct}%"),
                    "",
                    mode,
                );
            }
        } else if last_pct < 0 {
            last_pct = 15;
            set_status(true, "downloading", 15, "Downloading update...", "", mode);
        }
    }

    out.flush()
        .map_err(|e| format!("Failed flushing downloaded file: {e}"))?;
    drop(out);

    if downloaded == 0 {
        let _ = fs::remove_file(&part_path);
        return Err("Downloaded update file was empty.".to_string());
    }

    if dest_path.exists() {
        let _ = fs::remove_file(dest_path);
    }
    fs::rename(&part_path, dest_path)
        .map_err(|e| format!("Could not finalize downloaded update file: {e}"))?;

    Ok(())
}

#[cfg(target_os = "linux")]
fn schedule_linux_relaunch(app: tauri::AppHandle, exe_path: PathBuf) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(900));
        use std::os::unix::process::CommandExt;
        let mut cmd = Command::new(&exe_path);
        cmd.stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null());
        unsafe {
            cmd.pre_exec(|| {
                // Start in a new session so closing the old window does not terminate the relaunched app.
                libc_setsid();
                Ok(())
            });
        }
        let _ = cmd.spawn();
        app.exit(0);
    });
}

#[cfg(target_os = "linux")]
unsafe fn libc_setsid() {
    extern "C" {
        fn setsid() -> i32;
    }
    let _ = setsid();
}

#[cfg(target_os = "linux")]
fn run_platform_update(app: tauri::AppHandle, mode: &str, dl_path: &Path) -> Result<(), String> {
    use std::os::unix::fs::PermissionsExt;

    if mode == "appimage" {
        let appimage_env =
            std::env::var("APPIMAGE").map_err(|_| "APPIMAGE path not found.".to_string())?;
        let appimage_path = fs::canonicalize(appimage_env.trim())
            .unwrap_or_else(|_| PathBuf::from(appimage_env.trim()));
        set_status(true, "installing", 100, "Replacing AppImage...", "", mode);

        let mut staged_os = appimage_path.as_os_str().to_os_string();
        staged_os.push(".new");
        let staged_path = PathBuf::from(staged_os);

        fs::copy(dl_path, &staged_path)
            .map_err(|e| format!("Could not stage new AppImage: {e}"))?;
        fs::set_permissions(&staged_path, fs::Permissions::from_mode(0o755))
            .map_err(|e| format!("Could not mark AppImage executable: {e}"))?;
        fs::rename(&staged_path, &appimage_path)
            .map_err(|e| format!("Could not replace AppImage: {e}"))?;
        let _ = fs::remove_file(dl_path);

        set_status(false, "done", 100, "Updated! Restarting Polygot...", "", mode);
        schedule_linux_relaunch(app, appimage_path);
        return Ok(());
    }

    if mode == "tar" {
        let current_exe =
            std::env::current_exe().map_err(|e| format!("Could not locate current binary: {e}"))?;
        set_status(true, "installing", 100, "Extracting update archive...", "", mode);

        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let extract_dir = std::env::temp_dir().join(format!("polygot-upd-{nonce}"));
        fs::create_dir_all(&extract_dir)
            .map_err(|e| format!("Could not create temp extract dir: {e}"))?;

        let status = Command::new("tar")
            .args([
                "-xzf",
                dl_path.to_string_lossy().as_ref(),
                "-C",
                extract_dir.to_string_lossy().as_ref(),
            ])
            .status()
            .map_err(|e| format!("Failed running tar to extract update: {e}"))?;
        if !status.success() {
            let _ = fs::remove_dir_all(&extract_dir);
            return Err("Failed extracting update archive.".to_string());
        }

        let new_bin = extract_dir.join("polygot");
        if !new_bin.is_file() {
            let _ = fs::remove_dir_all(&extract_dir);
            return Err("Update archive did not contain the polygot binary.".to_string());
        }

        let mut staged_os = current_exe.as_os_str().to_os_string();
        staged_os.push(".new");
        let staged_path = PathBuf::from(staged_os);

        fs::copy(&new_bin, &staged_path)
            .map_err(|e| format!("Could not stage updated binary: {e}"))?;
        fs::set_permissions(&staged_path, fs::Permissions::from_mode(0o755))
            .map_err(|e| format!("Could not set executable permissions: {e}"))?;
        fs::rename(&staged_path, &current_exe)
            .map_err(|e| format!("Could not replace binary: {e}"))?;
        let _ = fs::remove_dir_all(&extract_dir);
        let _ = fs::remove_file(dl_path);

        set_status(false, "done", 100, "Updated! Restarting Polygot...", "", mode);
        schedule_linux_relaunch(app, current_exe);
        return Ok(());
    }

    if mode == "deb" || mode == "rpm" {
        let pkexec = find_in_path("pkexec").ok_or_else(|| {
            "pkexec is not installed; please install the downloaded package manually.".to_string()
        })?;
        set_status(
            true,
            "installing",
            100,
            "Waiting for administrator approval to install update...",
            "",
            mode,
        );

        let dl_str = dl_path.to_string_lossy().to_string();
        let mut cmd = Command::new(&pkexec);
        if mode == "deb" {
            if find_in_path("apt-get").is_some() {
                cmd.args(["apt-get", "install", "-y", &dl_str]);
            } else {
                cmd.args(["dpkg", "-i", &dl_str]);
            }
        } else if find_in_path("dnf").is_some() {
            cmd.args(["dnf", "install", "-y", &dl_str]);
        } else {
            cmd.args(["rpm", "-Uvh", "--replacepkgs", &dl_str]);
        }

        let output = cmd
            .output()
            .map_err(|e| format!("Failed launching package installer: {e}"))?;
        if !output.status.success() {
            let code = output.status.code().unwrap_or(1);
            let err_txt = format!(
                "{} {}",
                String::from_utf8_lossy(&output.stderr),
                String::from_utf8_lossy(&output.stdout)
            )
            .trim()
            .to_string();
            let lower = err_txt.to_ascii_lowercase();
            if code == 126
                || code == 127
                || lower.contains("dismissed")
                || lower.contains("cancelled")
                || lower.contains("canceled")
            {
                set_status(false, "cancelled", 0, "Update cancelled.", "", mode);
                return Ok(());
            }
            let snippet: String = err_txt.chars().take(220).collect();
            return Err(if snippet.is_empty() {
                format!("Package installer exited with code {code}.")
            } else {
                snippet
            });
        }

        let _ = fs::remove_file(dl_path);
        set_status(
            false,
            "done",
            100,
            "Package updated! Restarting Polygot...",
            "",
            mode,
        );
        let relaunch_bin = find_in_path("polygot").unwrap_or_else(|| PathBuf::from("/usr/bin/polygot"));
        schedule_linux_relaunch(app, relaunch_bin);
        return Ok(());
    }

    Err("Direct self-update is not supported for this Linux install mode.".to_string())
}

#[cfg(target_os = "windows")]
fn run_platform_update(app: tauri::AppHandle, mode: &str, dl_path: &Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let current_exe =
        std::env::current_exe().map_err(|e| format!("Could not locate Polygot executable: {e}"))?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let script_path = std::env::temp_dir().join(format!("polygot-update-{nonce}.cmd"));

    if mode == "nsis" {
        set_status(
            true,
            "installing",
            100,
            "Launching Windows installer...",
            "",
            mode,
        );
        let batch = concat!(
            "@echo off\r\n",
            "timeout /t 2 /nobreak >nul\r\n",
            "start \"\" /WAIT \"%PG_INSTALLER%\" /S\r\n",
            "if exist \"%PG_APP_EXE%\" start \"\" \"%PG_APP_EXE%\"\r\n",
            "del /F /Q \"%PG_INSTALLER%\" >nul 2>&1\r\n",
            "del /F /Q \"%~f0\" >nul 2>&1\r\n"
        );
        fs::write(&script_path, batch)
            .map_err(|e| format!("Could not create Windows updater helper: {e}"))?;

        Command::new("cmd.exe")
            .args(["/C", script_path.to_string_lossy().as_ref()])
            .env("PG_INSTALLER", dl_path)
            .env("PG_APP_EXE", &current_exe)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not launch Windows installer: {e}"))?;

        set_status(
            false,
            "done",
            100,
            "Installing update & restarting Polygot...",
            "",
            mode,
        );
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(800));
            app.exit(0);
        });
        return Ok(());
    }

    if mode == "msi" {
        set_status(
            true,
            "installing",
            100,
            "Launching Windows MSI updater...",
            "",
            mode,
        );
        let batch = concat!(
            "@echo off\r\n",
            "timeout /t 2 /nobreak >nul\r\n",
            "msiexec.exe /i \"%PG_INSTALLER%\" /passive\r\n",
            "if exist \"%PG_APP_EXE%\" start \"\" \"%PG_APP_EXE%\"\r\n",
            "del /F /Q \"%PG_INSTALLER%\" >nul 2>&1\r\n",
            "del /F /Q \"%~f0\" >nul 2>&1\r\n"
        );
        fs::write(&script_path, batch)
            .map_err(|e| format!("Could not create Windows MSI helper: {e}"))?;

        Command::new("cmd.exe")
            .args(["/C", script_path.to_string_lossy().as_ref()])
            .env("PG_INSTALLER", dl_path)
            .env("PG_APP_EXE", &current_exe)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not launch Windows MSI updater: {e}"))?;

        set_status(
            false,
            "done",
            100,
            "Updating via Windows Installer & restarting...",
            "",
            mode,
        );
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(800));
            app.exit(0);
        });
        return Ok(());
    }

    if mode == "portable-exe" {
        set_status(
            true,
            "installing",
            100,
            "Replacing portable executable...",
            "",
            mode,
        );
        let mut staged_os = current_exe.as_os_str().to_os_string();
        staged_os.push(".new");
        let staged_path = PathBuf::from(staged_os);

        fs::copy(dl_path, &staged_path)
            .map_err(|e| format!("Could not stage new portable executable: {e}"))?;

        let batch = concat!(
            "@echo off\r\n",
            "for /L %%i in (1,1,15) do (\r\n",
            "  timeout /t 1 /nobreak >nul\r\n",
            "  move /Y \"%PG_STAGED%\" \"%PG_APP_EXE%\" >nul 2>&1\r\n",
            "  if not errorlevel 1 goto launch\r\n",
            ")\r\n",
            ":launch\r\n",
            "if exist \"%PG_APP_EXE%\" start \"\" \"%PG_APP_EXE%\"\r\n",
            "del /F /Q \"%PG_INSTALLER%\" >nul 2>&1\r\n",
            "del /F /Q \"%~f0\" >nul 2>&1\r\n"
        );
        fs::write(&script_path, batch)
            .map_err(|e| format!("Could not create portable swap helper: {e}"))?;

        Command::new("cmd.exe")
            .args(["/C", script_path.to_string_lossy().as_ref()])
            .env("PG_STAGED", &staged_path)
            .env("PG_APP_EXE", &current_exe)
            .env("PG_INSTALLER", dl_path)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not start portable update swap: {e}"))?;

        set_status(
            false,
            "done",
            100,
            "Updated! Restarting Polygot...",
            "",
            mode,
        );
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(800));
            app.exit(0);
        });
        return Ok(());
    }

    Err("Direct self-update is not supported for this Windows install mode.".to_string())
}

#[cfg(not(any(target_os = "linux", target_os = "windows")))]
fn run_platform_update(_app: tauri::AppHandle, _mode: &str, _dl_path: &Path) -> Result<(), String> {
    Err("Direct self-update is only supported on Windows and Linux.".to_string())
}

pub fn start_update(
    app: tauri::AppHandle,
    payload: DesktopUpdatePayload,
) -> StartDesktopUpdateResult {
    let mode = detect_install_mode();
    let asset_url = pick_asset_url(mode, &payload);

    if mode == "dev" || mode == "unsupported" || !is_trusted_release_url(&asset_url) {
        return StartDesktopUpdateResult {
            ok: false,
            fallback: true,
            already_running: false,
            install_mode: mode.to_string(),
            error: "No matching direct-install desktop package found for this install mode."
                .to_string(),
        };
    }

    {
        if let Ok(mut st) = state_lock().lock() {
            if st.active {
                return StartDesktopUpdateResult {
                    ok: true,
                    fallback: false,
                    already_running: true,
                    install_mode: mode.to_string(),
                    error: String::new(),
                };
            }
            st.active = true;
            st.stage = "downloading".to_string();
            st.percent = 0;
            st.message = "Starting direct update...".to_string();
            st.error.clear();
            st.install_mode = mode.to_string();
        }
    }

    let mode_owned = mode.to_string();
    std::thread::spawn(move || {
        let res = (|| -> Result<(), String> {
            let cache_dir = update_cache_dir();
            fs::create_dir_all(&cache_dir)
                .map_err(|e| format!("Could not prepare update folder: {e}"))?;
            let filename = safe_filename_from_url(&asset_url, "polygot-update.bin");
            let dl_path = cache_dir.join(filename);
            download_file_with_progress(&asset_url, &dl_path, &mode_owned)?;
            run_platform_update(app, &mode_owned, &dl_path)
        })();

        if let Err(err) = res {
            set_status(
                false,
                "error",
                0,
                &format!("Update failed: {err}"),
                &err,
                &mode_owned,
            );
        }
    });

    StartDesktopUpdateResult {
        ok: true,
        fallback: false,
        already_running: false,
        install_mode: mode.to_string(),
        error: String::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_github_release_urls() {
        assert!(is_trusted_release_url(
            "https://github.com/mahesh-labs/polygot/releases/download/v0.2.10-beta/Polygot-v0.2.10-beta-x86_64.AppImage"
        ));
        assert!(is_trusted_release_url(
            "https://objects.githubusercontent.com/github-production-release-asset-2e65be/file"
        ));
        assert!(!is_trusted_release_url("http://github.com/mahesh-labs/polygot/releases/download/v1/a.exe"));
        assert!(!is_trusted_release_url("https://evil.example.com/polygot.exe"));
        assert!(!is_trusted_release_url(""));
    }

    #[test]
    fn sanitizes_filenames() {
        assert_eq!(
            safe_filename_from_url(
                "https://github.com/mahesh-labs/polygot/releases/download/v0.2.10-beta/Polygot-v0.2.10-beta-windows-setup.exe?foo=1",
                "fallback.bin"
            ),
            "Polygot-v0.2.10-beta-windows-setup.exe"
        );
        assert_eq!(
            safe_filename_from_url("https://example.com/../../../.hidden", "fallback.bin"),
            "fallback.bin"
        );
    }

    #[test]
    fn picks_right_asset_per_mode() {
        let p = DesktopUpdatePayload {
            app_image_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a.AppImage".into(),
            deb_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a.deb".into(),
            rpm_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a.rpm".into(),
            tar_gz_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a.tar.gz".into(),
            win_exe_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a-setup.exe".into(),
            win_portable_exe_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a-portable.exe".into(),
            win_msi_url: "https://github.com/mahesh-labs/polygot/releases/download/v1/a.msi".into(),
        };
        assert!(pick_asset_url("appimage", &p).ends_with(".AppImage"));
        assert!(pick_asset_url("deb", &p).ends_with(".deb"));
        assert!(pick_asset_url("rpm", &p).ends_with(".rpm"));
        assert!(pick_asset_url("tar", &p).ends_with(".tar.gz"));
        assert!(pick_asset_url("nsis", &p).ends_with("-setup.exe"));
        assert!(pick_asset_url("msi", &p).ends_with(".msi"));
        assert!(pick_asset_url("portable-exe", &p).ends_with("-portable.exe"));
    }
}
