use std::path::{Path, PathBuf};

/// Validates that a user-supplied path exists and is not empty.
/// Returns the canonicalized PathBuf on success.
pub fn validate_existing_path(raw: &str) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Path must not be empty.".to_string());
    }

    let path = Path::new(trimmed);
    if !path.exists() {
        return Err(format!("Path does not exist: {}", trimmed));
    }

    path.canonicalize()
        .map_err(|e| format!("Unable to resolve path '{}': {}", trimmed, e))
}

/// Sanitizes a filename stem to avoid invalid Windows characters and path traversal.
#[allow(dead_code)]
pub fn sanitize_filename(name: &str) -> String {
    let base = name
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            other => other,
        })
        .collect::<String>();

    let trimmed = base.trim().trim_matches('.');
    if trimmed.is_empty() {
        "output".to_string()
    } else {
        trimmed.to_string()
    }
}
