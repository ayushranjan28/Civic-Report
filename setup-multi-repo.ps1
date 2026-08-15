# Civic Reporter Multi-Repository Setup Script
# This script helps set up all repositories for development

Write-Host "🏗️  Setting up Civic Reporter Multi-Repository System" -ForegroundColor Green
Write-Host ""

# Function to run command and check for errors
function Invoke-CommandWithErrorCheck {
    param($Command, $Description)
    Write-Host "📦 $Description..." -ForegroundColor Yellow
    try {
        Invoke-Expression $Command
        Write-Host "✅ $Description completed successfully" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Error in $Description : $($_.Exception.Message)" -ForegroundColor Red
    }
    Write-Host ""
}

# Check if Node.js is installed
Write-Host "🔍 Checking prerequisites..." -ForegroundColor Blue
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
}
catch {
    Write-Host "❌ Node.js is not installed. Please install Node.js 18+ first." -ForegroundColor Red
    exit 1
}

# Setup Shared Types (must be done first)
Write-Host "📚 Setting up Shared Types..." -ForegroundColor Blue
if (Test-Path "civic-reporter-shared") {
    Set-Location "civic-reporter-shared"
    Invoke-CommandWithErrorCheck "npm install" "Installing shared types dependencies"
    Invoke-CommandWithErrorCheck "npm run build" "Building shared types"
    Set-Location ".."
} else {
    Write-Host "❌ civic-reporter-shared directory not found" -ForegroundColor Red
}

# Setup API
Write-Host "🔧 Setting up API..." -ForegroundColor Blue
if (Test-Path "civic-reporter-api") {
    Set-Location "civic-reporter-api"
    Invoke-CommandWithErrorCheck "npm install" "Installing API dependencies"
    
    # Check if .env exists, if not copy from example
    if (-not (Test-Path ".env")) {
        if (Test-Path ".env.example") {
            Copy-Item ".env.example" ".env"
            Write-Host "📝 Created .env file from .env.example" -ForegroundColor Yellow
            Write-Host "⚠️  Please configure your .env file with database URL and other settings" -ForegroundColor Yellow
        }
    }
    
    Set-Location ".."
} else {
    Write-Host "❌ civic-reporter-api directory not found" -ForegroundColor Red
}

# Setup Admin Dashboard
Write-Host "🖥️  Setting up Admin Dashboard..." -ForegroundColor Blue
if (Test-Path "civic-reporter-admin") {
    Set-Location "civic-reporter-admin"
    Invoke-CommandWithErrorCheck "npm install" "Installing admin dashboard dependencies"
    
    # Create .env.local if it doesn't exist
    if (-not (Test-Path ".env.local")) {
        @"
NEXT_PUBLIC_API_URL=http://localhost:4000
"@ | Out-File -FilePath ".env.local" -Encoding UTF8
        Write-Host "📝 Created .env.local file" -ForegroundColor Yellow
    }
    
    Set-Location ".."
} else {
    Write-Host "❌ civic-reporter-admin directory not found" -ForegroundColor Red
}

# Setup Mobile App
Write-Host "📱 Setting up Mobile App..." -ForegroundColor Blue
if (Test-Path "civic-reporter-mobile") {
    Set-Location "civic-reporter-mobile"
    Invoke-CommandWithErrorCheck "npm install" "Installing mobile app dependencies"
    Set-Location ".."
} else {
    Write-Host "❌ civic-reporter-mobile directory not found" -ForegroundColor Red
}

Write-Host "🎉 Multi-repository setup completed!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next steps:" -ForegroundColor Blue
Write-Host "1. Configure your database URL in civic-reporter-api/.env" -ForegroundColor White
Write-Host "2. Set up your PostgreSQL database" -ForegroundColor White
Write-Host "3. Run database migrations: cd civic-reporter-api && npx prisma migrate dev" -ForegroundColor White
Write-Host "4. Start the API: cd civic-reporter-api && npm run dev" -ForegroundColor White
Write-Host "5. Start the Admin Dashboard: cd civic-reporter-admin && npm run dev" -ForegroundColor White
Write-Host "6. Start the Mobile App: cd civic-reporter-mobile && npm start" -ForegroundColor White
Write-Host ""
Write-Host "📚 For detailed instructions, see the README.md files in each repository" -ForegroundColor Blue
