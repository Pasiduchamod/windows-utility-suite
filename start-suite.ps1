# Starts both the strictly offline Python engine server (127.0.0.1:8765)
# and the Vite React UI (http://localhost:1420).

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting Utility Suite local Python engine on http://127.0.0.1:8765 ..." -ForegroundColor Cyan
$engine = Start-Process -FilePath "python" -ArgumentList "`"$root\python-backend\local_server.py`"" -PassThru -NoNewWindow

try {
    Write-Host "Starting Utility Suite UI on http://localhost:1420 ..." -ForegroundColor Cyan
    Push-Location $root
    npm run dev
} finally {
    Pop-Location
    if ($engine -and !$engine.HasExited) {
        Stop-Process -Id $engine.Id -Force
    }
}
