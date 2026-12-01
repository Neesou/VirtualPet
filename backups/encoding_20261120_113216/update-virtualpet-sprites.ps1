$ErrorActionPreference = 'Stop'
$ProjectRoot = 'C:\DEV\VirtualPet'
$MainFile = Join-Path $ProjectRoot 'app\main.py'
if (-not (Test-Path $MainFile)) { throw "Datei nicht gefunden: $MainFile" }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupDir = Join-Path $ProjectRoot "backups\template_fix_$stamp"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
Copy-Item $MainFile (Join-Path $backupDir 'main.py') -Force
$main = @'
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
STATIC_DIR = FRONTEND_DIR / "static"
TEMPLATE_DIR = FRONTEND_DIR / "templates"

app = FastAPI(title="Virtual Pet", version="0.1.0", description="Ein kleines virtuelles Haustier")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
templates = Jinja2Templates(directory=str(TEMPLATE_DIR))


@app.get("/", include_in_schema=True)
async def home(request: Request):
    return templates.TemplateResponse(request=request, name="index.html", context={"pet_name": "Blue"})


@app.get("/health")
async def health():
    return {"status": "online", "application": "Virtual Pet"}
'@
Set-Content -Path $MainFile -Value $main -Encoding UTF8
Write-Host "TemplateResponse-Aufruf korrigiert." -ForegroundColor Green
Write-Host "Backup: $backupDir" -ForegroundColor Cyan
Write-Host "Server jetzt mit CTRL+C beenden und erneut mit python run.py starten." -ForegroundColor Yellow
