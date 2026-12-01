$ErrorActionPreference = 'Stop'
$ProjectRoot = 'C:\DEV\VirtualPet'
if (-not (Test-Path $ProjectRoot)) { throw "Projektordner nicht gefunden: $ProjectRoot" }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $ProjectRoot "backups\frontend_fix_$stamp"
New-Item -ItemType Directory -Path $backup -Force | Out-Null
$files = @('app\main.py','frontend\templates\index.html','frontend\static\css\style.css','frontend\static\js\pet.js')
foreach ($f in $files) { $p=Join-Path $ProjectRoot $f; if (Test-Path $p) { $dest=Join-Path $backup $f; New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null; Copy-Item $p $dest -Force } }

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
    return templates.TemplateResponse("index.html", {"request": request, "pet_name": "Blue"})


@app.get("/health")
async def health():
    return {"status": "online", "application": "Virtual Pet"}
'@

$html = @'
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Virtual Pet – Blue</title>
  <link rel="stylesheet" href="/static/css/style.css">
</head>
<body>
  <main class="app-shell">
    <header class="topbar">
      <div class="brand-mark">🐉</div>
      <div><h1>Virtual Pet</h1><p>Dein kleiner Begleiter</p></div>
      <div class="online-pill"><span></span> Online</div>
    </header>
    <section class="game-layout">
      <section class="pet-card">
        <div class="scene-top"><span class="sun">☀</span><span class="cloud cloud-one">☁</span><span class="cloud cloud-two">☁</span></div>
        <div class="pet-stage" id="pet-stage">
          <div class="pet-glow"></div>
          <div class="pet-wrapper" id="pet-wrapper">
            <img id="pet-image" src="/static/images/pet/dragon_idle.png" alt="Blue, dein kleiner blauer Drache" onerror="this.style.display='none';document.getElementById('pet-fallback').style.display='block';">
            <div id="pet-fallback" class="pet-fallback" style="display:none">🐉</div>
          </div>
          <div class="shadow"></div>
        </div>
        <div class="pet-info"><h2>{{ pet_name }}</h2><div class="mood" id="pet-status">Mir geht es gut!</div></div>
        <div class="message" id="message">Hallo! Schön, dass du da bist. 💙</div>
      </section>
      <aside class="side-panel">
        <section class="stats-card"><h3>Blue's Bedürfnisse</h3>
          <div class="stat"><div class="stat-head"><span>🍎 Hunger</span><span id="hunger-value">80%</span></div><div class="bar"><div class="fill hunger-fill" id="hunger-bar" style="width:80%"></div></div></div>
          <div class="stat"><div class="stat-head"><span>⚡ Energie</span><span id="energy-value">80%</span></div><div class="bar"><div class="fill energy-fill" id="energy-bar" style="width:80%"></div></div></div>
          <div class="stat"><div class="stat-head"><span>🎮 Spaß</span><span id="fun-value">70%</span></div><div class="bar"><div class="fill fun-fill" id="fun-bar" style="width:70%"></div></div></div>
          <div class="stat"><div class="stat-head"><span>💙 Zuneigung</span><span id="affection-value">60%</span></div><div class="bar"><div class="fill affection-fill" id="affection-bar" style="width:60%"></div></div></div>
        </section>
        <section class="actions-card"><h3>Was möchtest du tun?</h3><div class="action-grid">
          <button class="action-btn feed" data-action="feed"><span>🍎</span><b>Füttern</b></button>
          <button class="action-btn play" data-action="play"><span>🎾</span><b>Spielen</b></button>
          <button class="action-btn pet" data-action="pet"><span>✋</span><b>Streicheln</b></button>
          <button class="action-btn sleep" data-action="sleep"><span>🌙</span><b id="sleep-label">Schlafen</b></button>
        </div></section>
      </aside>
    </section>
    <footer>Ein kleines Zuhause für Blue <span>•</span> Version 0.1</footer>
  </main>
  <script src="/static/js/pet.js"></script>
</body>
</html>
'@
$css = @'
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap');
:root{--bg:#101827;--panel:#1b2638;--panel2:#223149;--text:#eaf2ff;--muted:#9fb1ca;--blue:#63a9ff;--gold:#f5c65b;--green:#62d6a5}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 20% 10%,#243a58 0,transparent 45%),var(--bg);color:var(--text);font-family:Nunito,system-ui,sans-serif}.app-shell{max-width:1120px;margin:0 auto;padding:28px 22px 18px}.topbar{display:flex;align-items:center;gap:14px;margin-bottom:25px}.brand-mark{display:grid;place-items:center;width:54px;height:54px;background:#263d5b;border:1px solid #456487;border-radius:16px;font-size:28px}.topbar h1{margin:0;font-size:24px}.topbar p{margin:2px 0 0;color:var(--muted)}.online-pill{margin-left:auto;border:1px solid #2b715c;background:#173c34;color:#a5f1cf;padding:8px 13px;border-radius:30px;font-size:13px}.online-pill span{display:inline-block;width:8px;height:8px;background:#62d6a5;border-radius:50%;margin-right:7px}.game-layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(310px,.8fr);gap:20px}.pet-card,.stats-card,.actions-card{background:linear-gradient(160deg,#1d2b40,#172235);border:1px solid #2d405b;border-radius:24px;box-shadow:0 16px 45px #0002}.pet-card{overflow:hidden;position:relative;min-height:590px;display:flex;flex-direction:column}.scene-top{height:100px;position:absolute;inset:0 0 auto;background:linear-gradient(#283f5e,#2c4563);overflow:hidden}.sun{position:absolute;right:54px;top:20px;color:#ffd878;font-size:36px}.cloud{position:absolute;color:#d5e5f5;opacity:.35;font-size:50px}.cloud-one{left:13%;top:20px}.cloud-two{left:58%;top:53px}.pet-stage{position:relative;flex:1;min-height:360px;display:flex;align-items:center;justify-content:center;background:linear-gradient(180,transparent 0%,#263b53 100%);overflow:hidden;padding-top:65px}.pet-glow{position:absolute;width:270px;height:240px;background:#63a9ff1c;filter:blur(24px);border-radius:50%;top:42%}.pet-wrapper{position:relative;z-index:2;animation:float 3s ease-in-out infinite;display:flex;align-items:center;justify-content:center}.pet-wrapper img{width:min(340px,70vw);height:auto;max-height:360px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 12px 10px #0003)}.pet-fallback{font-size:150px;line-height:1}.shadow{position:absolute;bottom:42px;width:190px;height:30px;background:#09111c55;border-radius:50%;filter:blur(6px)}.pet-info{text-align:center;padding:0 20px 10px}.pet-info h2{margin:4px 0;font-size:30px}.mood{color:#a8c6e8}.message{margin:14px 22px 22px;padding:14px 16px;text-align:center;background:#23344b;border:1px solid #334b67;border-radius:14px;color:#c8ddf5}.side-panel{display:flex;flex-direction:column;gap:20px}.stats-card,.actions-card{padding:22px}.stats-card h3,.actions-card h3{margin:0 0 20px;font-size:18px}.stat{margin-bottom:18px}.stat:last-child{margin-bottom:0}.stat-head{display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px;color:#d8e5f5}.bar{height:12px;background:#101a28;border-radius:20px;overflow:hidden;border:1px solid #30445c}.fill{height:100%;border-radius:20px;transition:width .35s ease}.hunger-fill{background:linear-gradient(90deg,#ed9b57,#ffd06a)}.energy-fill{background:linear-gradient(90deg,#59a6f8,#8bd4ff)}.fun-fill{background:linear-gradient(90deg,#ad79e8,#d7a8ff)}.affection-fill{background:linear-gradient(90deg,#ef78a5,#ffb5ca)}.action-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.action-btn{border:1px solid #344b67;background:#24364e;color:var(--text);border-radius:16px;padding:15px 8px;display:flex;flex-direction:column;align-items:center;gap:8px;font:inherit;cursor:pointer;transition:transform .15s,background .15s,border .15s}.action-btn span{font-size:26px}.action-btn b{font-size:14px}.action-btn:hover{transform:translateY(-3px);background:#304965;border-color:#5d85ad}.action-btn:active{transform:scale(.97)}footer{text-align:center;color:#7187a3;padding:20px 0 4px;font-size:13px}footer span{padding:0 6px}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}.pet-wrapper.jump{animation:jump .55s ease}.pet-wrapper.shake{animation:shake .45s ease}@keyframes jump{0%,100%{transform:translateY(0)}45%{transform:translateY(-30px)}}@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}.sleeping{filter:brightness(.72)}
@media(max-width:800px){.game-layout{grid-template-columns:1fr}.pet-card{min-height:520px}.app-shell{padding:18px 14px}.pet-stage{min-height:320px}.pet-wrapper img{width:min(290px,75vw)}}
'@
$js = @'
(() => {
  const spriteMap = { idle:'/static/images/pet/dragon_idle.png', happy:'/static/images/pet/dragon_happy.png', superhappy:'/static/images/pet/dragon_superhappy.png', tired:'/static/images/pet/dragon_tired.png', sleeping:'/static/images/pet/dragon_sleeping.png' };
  const needs = { hunger:80, energy:80, fun:70, affection:60 };
  let sleeping = false;
  const img = document.getElementById('pet-image');
  const wrapper = document.getElementById('pet-wrapper');
  const status = document.getElementById('pet-status');
  const message = document.getElementById('message');
  const sleepLabel = document.getElementById('sleep-label');
  const clamp = n => Math.max(0, Math.min(100, n));
  function setSprite(state){ if(img){ img.style.display=''; img.src=spriteMap[state] || spriteMap.idle; img.onerror=()=>{img.style.display='none'; const f=document.getElementById('pet-fallback'); if(f) f.style.display='block';}; const f=document.getElementById('pet-fallback'); if(f) f.style.display='none'; } }
  function refresh(){ Object.entries(needs).forEach(([key,val])=>{ const bar=document.getElementById(key+'-bar'); const label=document.getElementById(key+'-value'); if(bar) bar.style.width=val+'%'; if(label) label.textContent=val+'%'; }); }
  function animate(kind){ wrapper.classList.remove('jump','shake'); void wrapper.offsetWidth; wrapper.classList.add(kind); setTimeout(()=>wrapper.classList.remove(kind),600); }
  function action(a){ if(sleeping && a!=='sleep'){ message.textContent='Blue schläft gerade. Weck ihn zuerst auf. 🌙'; return; }
    if(a==='sleep'){ sleeping=!sleeping; if(sleeping){ setSprite('sleeping'); status.textContent='Ich schlafe gerade…'; message.textContent='Gute Nacht, Blue. 🌙'; sleepLabel.textContent='Aufwecken'; wrapper.classList.add('sleeping'); } else { setSprite('idle'); status.textContent='Ich bin wieder wach!'; message.textContent='Guten Morgen! ☀️'; sleepLabel.textContent='Schlafen'; wrapper.classList.remove('sleeping'); } return; }
    if(a==='feed'){ needs.hunger=clamp(needs.hunger+20); needs.fun=clamp(needs.fun+3); status.textContent='Mmmh, lecker!'; message.textContent='Blue hat sein Futter genüsslich verspeist. 🍎'; setSprite('happy'); animate('jump'); }
    if(a==='play'){ if(needs.energy<15){message.textContent='Blue ist zu müde zum Spielen. Er braucht etwas Schlaf. 😴';setSprite('tired');status.textContent='Ich bin müde…';return;} needs.fun=clamp(needs.fun+20);needs.energy=clamp(needs.energy-12);needs.hunger=clamp(needs.hunger-5);status.textContent='Das macht Spaß!';message.textContent='Blue hatte richtig Spaß beim Spielen! 🎾';setSprite('superhappy');animate('jump'); }
    if(a==='pet'){needs.affection=clamp(needs.affection+12);status.textContent='Das ist schön…';message.textContent='Blue schnurrt zufrieden und freut sich über deine Nähe. 💙';setSprite('happy');animate('shake');}
    refresh(); setTimeout(()=>{if(!sleeping){setSprite('idle');status.textContent='Mir geht es gut!';}},2200);
  }
  document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>action(btn.dataset.action)));
  if(img) img.addEventListener('click',()=>action('pet'));
  refresh();
})();
'@

Set-Content -Path (Join-Path $ProjectRoot 'app\main.py') -Value $main -Encoding UTF8
Set-Content -Path (Join-Path $ProjectRoot 'frontend\templates\index.html') -Value $html -Encoding UTF8
Set-Content -Path (Join-Path $ProjectRoot 'frontend\static\css\style.css') -Value $css -Encoding UTF8
Set-Content -Path (Join-Path $ProjectRoot 'frontend\static\js\pet.js') -Value $js -Encoding UTF8
Write-Host "Frontend repariert und Dateien aktualisiert." -ForegroundColor Green
Write-Host "Backup erstellt: $backup" -ForegroundColor Cyan
Write-Host "Bitte Server mit CTRL+C stoppen und danach python run.py neu starten." -ForegroundColor Yellow
