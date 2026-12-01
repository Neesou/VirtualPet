# VirtualPet - SQLite persistence and life simulation update
# Run from PowerShell. The script backs up files before replacing them.
$ErrorActionPreference = 'Stop'
$ProjectRoot = 'C:\DEV\VirtualPet'
if (-not (Test-Path $ProjectRoot)) { throw "Projektordner nicht gefunden: $ProjectRoot" }
$required = @('app\main.py','app\api\routes.py','app\core\pet_logic.py','app\database\database.py','frontend\static\js\pet.js')
foreach ($file in $required) { if (-not (Test-Path (Join-Path $ProjectRoot $file))) { throw "Erwartete Datei fehlt: $file. Es wurde nichts geändert." } }
$backupRoot = Join-Path $ProjectRoot ('backups\life_update_' + (Get-Date -Format 'yyyyMMdd_HHmmss'))
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
foreach ($file in $required) { $src = Join-Path $ProjectRoot $file; $dest = Join-Path $backupRoot $file; New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null; Copy-Item $src $dest -Force }
function Write-Utf8File([string]$RelativePath, [string]$Content) {
  $target = Join-Path $ProjectRoot $RelativePath
  New-Item -ItemType Directory -Path (Split-Path $target) -Force | Out-Null
  [System.IO.File]::WriteAllText($target, $Content, [System.Text.UTF8Encoding]::new($false))
}
$db = @'
from pathlib import Path
import sqlite3
from datetime import datetime, timezone

BASE_DIR = Path(__file__).resolve().parents[2]
DB_PATH = BASE_DIR / "data" / "pet.db"

DEFAULT_STATE = {
    "pet_name": "Blue", "hunger": 80.0, "energy": 80.0,
    "fun": 70.0, "affection": 60.0, "sleeping": 0,
    "mood": "normal", "last_sleep_seconds": 0.0,
    "last_update": datetime.now(timezone.utc).timestamp(),
}

def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1), pet_name TEXT NOT NULL,
        hunger REAL NOT NULL, energy REAL NOT NULL, fun REAL NOT NULL,
        affection REAL NOT NULL, sleeping INTEGER NOT NULL DEFAULT 0,
        mood TEXT NOT NULL DEFAULT 'normal', last_sleep_seconds REAL NOT NULL DEFAULT 0,
        sleep_accumulated REAL NOT NULL DEFAULT 0, sleep_started REAL NOT NULL DEFAULT 0,
        last_update REAL NOT NULL
    )""")
    columns = {r[1] for r in conn.execute("PRAGMA table_info(pet_state)")}
    if "sleep_accumulated" not in columns: conn.execute("ALTER TABLE pet_state ADD COLUMN sleep_accumulated REAL NOT NULL DEFAULT 0")
    if "sleep_started" not in columns: conn.execute("ALTER TABLE pet_state ADD COLUMN sleep_started REAL NOT NULL DEFAULT 0")
    conn.execute("INSERT OR IGNORE INTO pet_state (id, pet_name, hunger, energy, fun, affection, sleeping, mood, last_sleep_seconds, sleep_accumulated, sleep_started, last_update) VALUES (1,?,?,?,?,?,?,?,?,?,?,?)",
        (DEFAULT_STATE["pet_name"], DEFAULT_STATE["hunger"], DEFAULT_STATE["energy"], DEFAULT_STATE["fun"], DEFAULT_STATE["affection"], DEFAULT_STATE["sleeping"], DEFAULT_STATE["mood"], DEFAULT_STATE["last_sleep_seconds"], 0.0, 0.0, DEFAULT_STATE["last_update"]))
    conn.commit()
    return conn


def read_state():
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM pet_state WHERE id=1").fetchone()
        return dict(row)


def save_state(state):
    with get_connection() as conn:
        conn.execute("""UPDATE pet_state SET pet_name=?, hunger=?, energy=?, fun=?, affection=?, sleeping=?, mood=?, last_sleep_seconds=?, sleep_accumulated=?, sleep_started=?, last_update=? WHERE id=1""",
          (state["pet_name"], state["hunger"], state["energy"], state["fun"], state["affection"], int(state["sleeping"]), state["mood"], state["last_sleep_seconds"], state.get("sleep_accumulated", 0.0), state.get("sleep_started", 0.0), state["last_update"]))
        conn.commit()
'@
$logic = @'
from datetime import datetime, timezone
from .database_placeholder import unused
'@
# Use relative imports in core logic through the app package.
$logic = @'
from datetime import datetime, timezone
from app.database.database import read_state, save_state

# Provisional rates, measured per minute. These are intentionally easy to tune later.
AWAKE_PER_MIN = {"hunger": -0.20, "energy": -0.125, "fun": -0.10, "affection": -0.10}
SLEEP_PER_MIN = {"hunger": -0.14, "energy": 1.0, "fun": -0.06, "affection": -0.07}

def clamp(v): return max(0.0, min(100.0, float(v)))
def now_ts(): return datetime.now(timezone.utc).timestamp()

def _apply_minutes(state, minutes):
    rates = SLEEP_PER_MIN if state["sleeping"] else AWAKE_PER_MIN
    for key, rate in rates.items(): state[key] = clamp(state[key] + rate * minutes)
    if state["sleeping"] and state["energy"] >= 100:
        state["sleeping"] = 0
        slept = max(0.0, state["last_update"] - state.get("sleep_started", state["last_update"]))
        state["last_sleep_seconds"] = state.get("sleep_accumulated", 0.0)
        state["sleep_accumulated"] = 0.0
        state["mood"] = "happy" if state["last_sleep_seconds"] >= 6*3600 else "grumpy" if state["last_sleep_seconds"] < 2*3600 else "sleepy"
    elif not state["sleeping"] and state["energy"] <= 1:
        state["energy"] = 1.0
        state["sleeping"] = 1
        state["sleep_accumulated"] = 0.0
        state["sleep_started"] = state["last_update"]
        state["mood"] = "tired"

def advance_state(state, current=None):
    current = current or now_ts()
    previous = float(state.get("last_update", current))
    elapsed = max(0.0, current - previous)
    # Step in 1-minute slices so auto-sleep/auto-wake transitions are simulated during offline time.
    remaining = elapsed
    while remaining > 0:
        seconds = min(60.0, remaining)
        minutes = seconds / 60.0
        if state.get("sleeping"):
            state["sleep_accumulated"] = float(state.get("sleep_accumulated", 0.0)) + seconds
        _apply_minutes(state, minutes)
        remaining -= seconds
        state["last_update"] += seconds
    state["last_update"] = current
    save_state(state)
    return state

def get_live_state():
    return advance_state(read_state())

def perform_action(action):
    state = get_live_state()
    if action == "sleep":
        if state["sleeping"]:
            state["sleeping"] = 0
            state["mood"] = "grumpy" if state.get("sleep_accumulated", 0) < 7200 else "normal"
            state["last_sleep_seconds"] = float(state.get("sleep_accumulated", 0.0))
            state["sleep_accumulated"] = 0.0
        else:
            state["sleeping"] = 1
            state["sleep_accumulated"] = 0.0
            state["sleep_started"] = state["last_update"]
            state["mood"] = "sleeping"
    elif state["sleeping"]:
        return {"ok": False, "message": "Blue schläft gerade. Weck ihn zuerst auf.", "state": state}
    elif action == "feed":
        state["hunger"] = clamp(state["hunger"] + 20)
        state["fun"] = clamp(state["fun"] + 3)
        state["mood"] = "happy"
    elif action == "play":
        if state["energy"] < 15:
            return {"ok": False, "message": "Blue ist zu müde zum Spielen und braucht Schlaf.", "state": state}
        state["fun"] = clamp(state["fun"] + 20)
        state["energy"] = clamp(state["energy"] - 12)
        state["hunger"] = clamp(state["hunger"] - 5)
        state["mood"] = "happy"
    elif action == "pet":
        state["affection"] = clamp(state["affection"] + 12)
        state["mood"] = "happy"
    else:
        return {"ok": False, "message": "Unbekannte Aktion.", "state": state}
    state["last_update"] = now_ts()
    save_state(state)
    return {"ok": True, "message": "Aktion ausgeführt.", "state": state}
'@
$routes = @'
from fastapi import APIRouter
from app.core.pet_logic import get_live_state, perform_action
router = APIRouter()

@router.get("/api/pet/state")
def pet_state():
    return get_live_state()

@router.post("/api/pet/action/{action_name}")
def pet_action(action_name: str):
    return perform_action(action_name)
'@
$main = @'
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from app.api.routes import router

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
app = FastAPI(title="Virtual Pet", version="0.2")
app.mount("/static", StaticFiles(directory=FRONTEND_DIR / "static"), name="static")
templates = Jinja2Templates(directory=str(FRONTEND_DIR / "templates"))
app.include_router(router)

@app.get("/")
async def home(request: Request):
    return templates.TemplateResponse(request=request, name="index.html", context={"pet_name": "Blue"})
@app.get("/health")
def health():
    return {"status": "online", "application": "Virtual Pet"}
'@
$js = @'
(() => {
  const spriteMap = {
    idle: "/static/images/pet/dragon_idle.png",
    happy: "/static/images/pet/dragon_happy.png",
    superhappy: "/static/images/pet/dragon_superhappy.png",
    tired: "/static/images/pet/dragon_tired.png",
    sleeping: "/static/images/pet/dragon_sleeping.png"
  };
  const img = document.getElementById("pet-image");
  const wrapper = document.getElementById("pet-wrapper");
  const status = document.getElementById("pet-status");
  const message = document.getElementById("message");
  const sleepLabel = document.getElementById("sleep-label");
  const fallback = document.getElementById("pet-fallback");
  let currentState = null;
  let renderTimer = null;
  const clamp = v => Math.max(0, Math.min(100, Number(v) || 0));
  function setSprite(state) {
    if (!img) return;
    img.style.display = "";
    img.src = spriteMap[state] || spriteMap.idle;
    img.onerror = () => { img.style.display = "none"; if (fallback) fallback.style.display = "block"; };
    if (fallback) fallback.style.display = "none";
  }
  function animate(kind) {
    if (!wrapper) return;
    wrapper.classList.remove("jump", "shake"); void wrapper.offsetWidth;
    wrapper.classList.add(kind); setTimeout(() => wrapper.classList.remove(kind), 600);
  }
  function render(state) {
    currentState = state;
    for (const key of ["hunger", "energy", "fun", "affection"]) {
      const bar = document.getElementById(`${key}-bar`), label = document.getElementById(`${key}-value`);
      const value = clamp(state[key]);
      if (bar) bar.style.width = `${value}%`;
      if (label) label.textContent = `${Math.round(value)}%`;
    }
    if (state.sleeping) {
      setSprite("sleeping"); if (status) status.textContent = "Ich schlafe gerade …";
      if (sleepLabel) sleepLabel.textContent = "Aufwecken";
      if (wrapper) wrapper.classList.add("sleeping");
    } else {
      if (wrapper) wrapper.classList.remove("sleeping");
      if (sleepLabel) sleepLabel.textContent = "Schlafen";
      if (state.energy <= 20) { setSprite("tired"); if (status) status.textContent = "Ich bin müde …"; }
      else if (state.mood === "grumpy") { setSprite("idle"); if (status) status.textContent = "Ich bin noch mürrisch …"; }
      else { setSprite("idle"); if (status) status.textContent = "Mir geht es gut!"; }
    }
  }
  async function refresh() {
    try { const r = await fetch("/api/pet/state", {cache:"no-store"}); if (!r.ok) throw new Error("State request failed"); render(await r.json()); }
    catch (e) { if (message) message.textContent = "Blue konnte gerade nicht geladen werden. Bitte Seite neu laden."; console.error(e); }
  }
  async function action(name) {
    try {
      const r = await fetch(`/api/pet/action/${encodeURIComponent(name)}`, {method:"POST"});
      const result = await r.json();
      if (result.state) render(result.state);
      if (message && result.message) message.textContent = result.message;
      if (result.ok) {
        if (name === "feed") animate("jump");
        if (name === "play") { setSprite("superhappy"); animate("jump"); }
        if (name === "pet") { setSprite("happy"); animate("shake"); }
        if (name === "sleep") message.textContent = result.state.sleeping ? "Gute Nacht, Blue. 🌙" : "Blue ist wieder wach. ☀️";
      }
      if (renderTimer) clearTimeout(renderTimer);
      renderTimer = setTimeout(refresh, 2200);
    } catch (e) { console.error(e); if (message) message.textContent = "Die Aktion konnte nicht ausgeführt werden."; }
  }
  document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => action(button.dataset.action)));
  if (img) img.addEventListener("click", () => action("pet"));
  refresh();
  // Refresh displayed values periodically; elapsed-time simulation is server-side and persisted.
  setInterval(refresh, 60000);
})();
'@
Write-Utf8File 'app\database\database.py' $db
Write-Utf8File 'app\core\pet_logic.py' $logic
Write-Utf8File 'app\api\routes.py' $routes
Write-Utf8File 'app\main.py' $main
Write-Utf8File 'frontend\static\js\pet.js' $js
# Basic structural validation: Python compile checks without executing app imports.
$python = Join-Path $ProjectRoot '.venv\Scripts\python.exe'
if (-not (Test-Path $python)) { $python = 'python' }
$filesToCheck = @('app\database\database.py','app\core\pet_logic.py','app\api\routes.py','app\main.py')
foreach ($file in $filesToCheck) { & $python -m py_compile (Join-Path $ProjectRoot $file); if ($LASTEXITCODE -ne 0) { throw "Python Syntaxprüfung fehlgeschlagen bei $file. Backup: $backupRoot" } }
Write-Host "Update erfolgreich geschrieben. Backup: $backupRoot" -ForegroundColor Green
Write-Host "Bitte Server neu starten und / sowie /api/pet/state prüfen." -ForegroundColor Cyan
