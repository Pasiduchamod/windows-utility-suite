use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::time::UNIX_EPOCH;
use tauri::Manager;

use crate::security::validate_existing_path;

#[derive(Serialize)]
pub struct SystemPaths {
    pub temp_dir: String,
    pub default_output_dir: String,
    pub app_data_dir: String,
}

#[derive(Serialize)]
pub struct FileMetadata {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub extension: String,
    pub last_modified_ms: Option<u64>,
}

#[derive(Serialize)]
pub struct DependencyInfo {
    pub id: String,
    pub name: String,
    pub command: String,
    pub purpose: String,
    pub installed: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

#[tauri::command]
pub fn get_system_paths(app: tauri::AppHandle) -> Result<SystemPaths, String> {
    let temp_root = std::env::temp_dir().join("UtilitySuiteOffline");
    let _ = fs::create_dir_all(&temp_root);

    let app_data = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("UtilitySuiteData"));
    let _ = fs::create_dir_all(&app_data);

    let default_output = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| app_data.clone())
        .join("Utility Suite Output");
    let _ = fs::create_dir_all(&default_output);

    Ok(SystemPaths {
        temp_dir: temp_root.to_string_lossy().to_string(),
        default_output_dir: default_output.to_string_lossy().to_string(),
        app_data_dir: app_data.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn inspect_files(paths: Vec<String>) -> Result<Vec<FileMetadata>, String> {
    let mut results = Vec::with_capacity(paths.len());

    for raw in paths {
        let canonical = validate_existing_path(&raw)?;
        let meta = fs::metadata(&canonical)
            .map_err(|e| format!("Failed to read metadata for '{}': {}", raw, e))?;

        let name = canonical
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| raw.clone());

        let extension = canonical
            .extension()
            .map(|e| format!(".{}", e.to_string_lossy().to_lowercase()))
            .unwrap_or_default();

        let last_modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64);

        results.push(FileMetadata {
            name,
            path: canonical.to_string_lossy().to_string(),
            size: meta.len(),
            extension,
            last_modified_ms,
        });
    }

    Ok(results)
}

fn find_on_path(binary: &str) -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    let out = Command::new("where.exe").arg(binary).output().ok()?;
    #[cfg(not(target_os = "windows"))]
    let out = Command::new("which").arg(binary).output().ok()?;

    if !out.status.success() {
        return None;
    }

    let first_line = String::from_utf8_lossy(&out.stdout)
        .lines()
        .next()?
        .trim()
        .to_string();

    if first_line.is_empty() {
        None
    } else {
        Some(PathBuf::from(first_line))
    }
}

fn probe_dependency(id: &str, name: &str, command: &str, purpose: &str) -> DependencyInfo {
    let found = find_on_path(command);
    let installed = found.is_some();
    let path = found.as_ref().map(|p| p.to_string_lossy().to_string());

    let version = found.and_then(|bin| {
        let out = Command::new(bin).arg("--version").output().ok()?;
        let combined = if !out.stdout.is_empty() {
            String::from_utf8_lossy(&out.stdout).to_string()
        } else {
            String::from_utf8_lossy(&out.stderr).to_string()
        };
        combined
            .lines()
            .next()
            .map(|s| s.trim().chars().take(120).collect::<String>())
            .filter(|s| !s.is_empty())
    });

    DependencyInfo {
        id: id.to_string(),
        name: name.to_string(),
        command: command.to_string(),
        purpose: purpose.to_string(),
        installed,
        version,
        path,
    }
}

#[tauri::command]
pub fn check_dependencies() -> Vec<DependencyInfo> {
    vec![
        probe_dependency("python", "Python Runtime", "python", "Backend processing engine runner"),
        probe_dependency("qpdf", "QPDF", "qpdf", "PDF compression, repair & security (Phase 2)"),
        probe_dependency("tesseract", "Tesseract OCR", "tesseract", "Searchable PDF OCR (Phase 2)"),
        probe_dependency("ffmpeg", "FFmpeg", "ffmpeg", "Video & audio conversion (Phase 4)"),
        probe_dependency("ffprobe", "FFprobe", "ffprobe", "Video & audio metadata inspection (Phase 4)"),
        probe_dependency("soffice", "LibreOffice", "soffice", "Office document conversion (Phase 5)"),
        probe_dependency("7z", "7-Zip CLI", "7z", "7Z & RAR extraction (Phase 6)"),
    ]
}

#[tauri::command]
pub fn open_path_in_shell(target_path: String) -> Result<(), String> {
    let canonical = validate_existing_path(&target_path)?;

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg(&canonical)
            .spawn()
            .map_err(|e| format!("Failed to open path in Explorer: {}", e))?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        Command::new("xdg-open")
            .arg(&canonical)
            .spawn()
            .map_err(|e| format!("Failed to open path: {}", e))?;
    }

    Ok(())
}
