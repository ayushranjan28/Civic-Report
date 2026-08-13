# Civic Reporter Development Startup Script
# This script starts all development servers

Write-Host "🚀 Starting Civic Reporter Development Environment" -ForegroundColor Green
Write-Host ""

# Function to start a service in a new PowerShell window
function Start-Service {
    param($Path, $Command, $ServiceName)
    Write-Host "🔄 Starting $ServiceName..." -ForegroundColor Yellow
    
    $scriptBlock = {
        param($workingDir, $cmd)
        Set-Location $workingDir
        Write-Host "Starting $ServiceName in $workingDir" -ForegroundColor Green
        Invoke-Expression $cmd
    }
    
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Path'; Write-Host 'Starting $ServiceName...' -ForegroundColor Green; $Command"
}

# Check if directories exist
$directories = @(
    "civic-reporter-api",
    "civic-reporter-admin", 
    "civic-reporter-mobile"
)

foreach ($dir in $directories) {
    if (-not (Test-Path $dir)) {
        Write-Host "❌ Directory $dir not found. Please run setup-multi-repo.ps1 first." -ForegroundColor Red
        exit 1
    }
}

Write-Host "📋 Starting services..." -ForegroundColor Blue
Write-Host ""

# Start API (must be started first)
Start-Service "civic-reporter-api" "npm run dev" "API Server (Port 4000)"

# Wait a moment for API to start
Start-Sleep -Seconds 3

# Start Admin Dashboard
Start-Service "civic-reporter-admin" "npm run dev" "Admin Dashboard (Port 3000)"

# Start Mobile App
Start-Service "civic-reporter-mobile" "npm start" "Mobile App (Expo)"

Write-Host ""
Write-Host "🎉 All services are starting!" -ForegroundColor Green
Write-Host ""
Write-Host "📱 Services will be available at:" -ForegroundColor Blue
Write-Host "• API: http://localhost:4000" -ForegroundColor White
Write-Host "• Admin Dashboard: http://localhost:3000" -ForegroundColor White
Write-Host "• Mobile App: Check Expo CLI output for QR code" -ForegroundColor White
Write-Host ""
Write-Host "💡 Tip: Keep this terminal open to monitor all services" -ForegroundColor Yellow
Write-Host "🛑 To stop all services, close the individual PowerShell windows" -ForegroundColor Yellow
