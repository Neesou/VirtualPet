$ErrorActionPreference = 'Stop'
$ProjectRoot = 'C:\DEV\VirtualPet'
$MainFile = Join-Path $ProjectRoot 'app\main.py'
if (-not (Test-Path $MainFile)) { throw "main.py nicht gefunden: $MainFile" }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupDir = Join-Path $ProjectRoot "backups\main_fix_$stamp"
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
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={"pet_name": "Blue"},
    )


@app.get("/health")
async def health():
    return {"status": "online", "application": "Virtual Pet"}
'@

Set-Content -Path $MainFile -Value $main -Encoding UTF8
$written = Get-Content $MainFile -Raw
if ($written -notmatch 'request=request' -or $written -match 'TemplateResponse\("index\.html"') {
    throw 'Die Änderung wurde nicht korrekt verifiziert. main.py wurde geschrieben, aber der TemplateResponse-Aufruf entspricht nicht der erwarteten Form.'
}
Write-Host "main.py erfolgreich aktualisiert und geprüft." -ForegroundColor Green
Write-Host "Backup erstellt: $backupDir" -ForegroundColor Cyan
Write-Host "Bitte den Server mit CTRL+C stoppen und dann python run.py erneut starten." -ForegroundColor Yellow
