$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dbPath = Join-Path $root "data\db"

Write-Host "=== LogiPulse BI Startup ===" -ForegroundColor Cyan

# Check if port 27017 is already listening
$tcp = New-Object System.Net.Sockets.TcpClient
$mongoRunning = $false
try {
    $tcp.Connect("127.0.0.1", 27017)
    $mongoRunning = $true
    $tcp.Close()
} catch {
    $mongoRunning = $false
}

if (-not $mongoRunning) {
    if (-not (Test-Path $dbPath)) {
        New-Item -ItemType Directory -Path $dbPath -Force | Out-Null
    }
    Write-Host "[1/3] Starting local MongoDB (dbpath: $dbPath)..." -ForegroundColor Yellow
    Start-Process -FilePath "mongod" -ArgumentList "--dbpath `"$dbPath`" --port 27017 --bind_ip 127.0.0.1" -WindowStyle Minimized
    Start-Sleep -Seconds 3
} else {
    Write-Host "[1/3] MongoDB already running on 127.0.0.1:27017." -ForegroundColor Green
}

Write-Host "[2/3] Launching Node.js API Server (http://localhost:5000)..." -ForegroundColor Yellow
Start-Process -FilePath "powershell" -ArgumentList "-NoExit -Command `"cd '$root\backend'; npm start`""

Write-Host "[3/3] Launching React + Vite Analytics UI (http://localhost:5173)..." -ForegroundColor Yellow
Start-Process -FilePath "powershell" -ArgumentList "-NoExit -Command `"cd '$root\frontend'; npm run dev`""

Write-Host "`nAll services launched! Open http://localhost:5173 in your browser." -ForegroundColor Cyan
