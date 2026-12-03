(() => {
  const dialog = document.getElementById('cleaning-dialog');
  const openButton = document.getElementById('cleaning-game-open');
  const closeButton = document.getElementById('cleaning-close');
  const startButton = document.getElementById('cleaning-start');
  const arena = document.getElementById('cleaning-arena');
  const bin = document.getElementById('cleaning-bin');
  const timerLabel = document.getElementById('cleaning-timer');
  const caughtLabel = document.getElementById('cleaning-caught');
  const missedLabel = document.getElementById('cleaning-missed');
  const scoreLabel = document.getElementById('cleaning-score');
  const result = document.getElementById('cleaning-result');
  const hint = document.getElementById('cleaning-hint');
  if (!dialog || !arena || !bin || !startButton) return;

  const trashTypes = ['🧻', '📄', '🥫', '🍌', '🧃', '🧦', '🍂', '🧴', '📦', '🗞️'];
  const BIN_WIDTH = 94;
  let running = false, sessionId = null, caught = 0, missed = 0, timeLeft = 30;
  let objects = new Map(), nextObjectId = 0, spawnTimeout = null, timerInterval = null, frame = null, lastFrame = 0;
  let binX = 0, keys = new Set(), eventQueue = [];

  function clampBin(x) {
    const max = Math.max(0, arena.clientWidth - bin.offsetWidth);
    binX = Math.max(0, Math.min(max, x));
    bin.style.left = `${binX}px`;
    bin.style.transform = 'none';
  }
  function updateHud() {
    if (timerLabel) timerLabel.textContent = String(Math.max(0, Math.ceil(timeLeft)));
    if (caughtLabel) caughtLabel.textContent = String(caught);
    if (missedLabel) missedLabel.textContent = String(missed);
    // Verpasster Müll zählt nicht negativ.
    if (scoreLabel) scoreLabel.textContent = String(caught);
  }
  function clearObjects() {
    for (const item of objects.values()) item.el.remove();
    objects.clear();
  }
  function reset() {
    running = false; sessionId = null; caught = 0; missed = 0; timeLeft = 30; nextObjectId = 0;
    if (spawnTimeout) clearTimeout(spawnTimeout);
    if (timerInterval) clearInterval(timerInterval);
    if (frame) cancelAnimationFrame(frame);
    spawnTimeout = timerInterval = frame = null;
    eventQueue = []; keys.clear(); clearObjects(); updateHud();
    if (result) { result.hidden = true; result.textContent = ''; }
    if (hint) hint.textContent = 'Bewege die Tonne mit der Maus oder A/D bzw. den Pfeiltasten!';
    if (startButton) { startButton.disabled = false; startButton.textContent = '▶ Spiel starten'; }
    clampBin((arena.clientWidth - bin.offsetWidth) / 2);
  }
  function sendEvent(outcome) {
    if (!sessionId) return;
    const id = sessionId;
    const promise = fetch('/api/minigame/cleaning/event', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: id, outcome })
    }).then(async response => {
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || 'Ereignis konnte nicht gespeichert werden');
      return data;
    }).catch(error => console.warn('Reinigungs-Spielereignis:', error));
    eventQueue.push(promise);
    return promise;
  }
  function registerOutcome(outcome, item) {
    if (!item || item.resolved) return;
    item.resolved = true; objects.delete(item.id); item.el.remove();
    if (outcome === 'caught') caught++; else missed++;
    updateHud(); sendEvent(outcome);
  }
  function moveBinToClientX(clientX) {
    const rect = arena.getBoundingClientRect();
    clampBin(clientX - rect.left - bin.offsetWidth / 2);
  }
  function spawnTrash() {
    if (!running || timeLeft <= 0) return;
    const id = ++nextObjectId;
    const el = document.createElement('div');
    el.className = 'cleaning-trash';
    el.textContent = trashTypes[Math.floor(Math.random() * trashTypes.length)];
    el.setAttribute('aria-hidden', 'true');
    const maxX = Math.max(0, arena.clientWidth - 48);
    const x = Math.random() * maxX;
    el.style.left = `${x}px`; el.style.top = '-50px'; arena.append(el);
    objects.set(id, { id, el, x, y: -50, speed: 105 + Math.random() * 100, resolved: false });
    const elapsed = 30 - timeLeft;
    const delay = Math.max(260, 850 - elapsed * 14) + Math.random() * 350;
    spawnTimeout = setTimeout(spawnTrash, delay);
  }
  function animate(timestamp) {
    if (!running) return;
    const delta = lastFrame ? Math.min(0.05, (timestamp - lastFrame) / 1000) : 0;
    lastFrame = timestamp;
    const speed = 340;
    if (keys.has('a') || keys.has('arrowleft')) clampBin(binX - speed * delta);
    if (keys.has('d') || keys.has('arrowright')) clampBin(binX + speed * delta);
    const binRect = bin.getBoundingClientRect();
    const arenaRect = arena.getBoundingClientRect();
    for (const item of [...objects.values()]) {
      item.y += item.speed * delta;
      item.el.style.top = `${item.y}px`;
      const itemCenterX = item.x + 23;
      const itemBottom = item.y + 46;
      const binTop = binRect.top - arenaRect.top + 8;
      const binLeft = binX + 8, binRight = binX + bin.offsetWidth - 8;
      if (itemBottom >= binTop && itemBottom <= binTop + 35 && itemCenterX >= binLeft && itemCenterX <= binRight) {
        registerOutcome('caught', item);
      } else if (item.y > arena.clientHeight) {
        registerOutcome('missed', item);
      }
    }
    frame = requestAnimationFrame(animate);
  }
  async function finishGame() {
    if (!running) return;
    running = false;
    if (spawnTimeout) clearTimeout(spawnTimeout);
    if (timerInterval) clearInterval(timerInterval);
    if (frame) cancelAnimationFrame(frame);
    for (const item of [...objects.values()]) registerOutcome('missed', item);
    if (hint) hint.textContent = 'Die Runde wird ausgewertet …';
    await Promise.all(eventQueue);
    try {
      const response = await fetch('/api/minigame/cleaning/finish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId })
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || 'Auswertung fehlgeschlagen');
      if (result) {
        result.hidden = false;
        result.innerHTML = `🧹 Runde beendet!<br>Aufgefangen: <strong>${data.caught}</strong> · Verpasst: <strong>${data.missed}</strong><br>Punkte: <strong>${data.score}</strong> · Reinigung: <strong>${Math.round(data.cleaning)}%</strong>`;
      }
      if (hint) hint.textContent = 'Gut gemacht! Drachi freut sich über ein saubereres Zimmer.';
      if (startButton) { startButton.disabled = false; startButton.textContent = '↻ Noch einmal spielen'; }
      if (data.state) window.dispatchEvent(new CustomEvent('virtualpet-cleaning-complete', { detail: data.state }));
    } catch (error) {
      console.error(error);
      if (result) { result.hidden = false; result.textContent = 'Die Runde konnte leider nicht ausgewertet werden. Bitte aktualisiere das Spiel.'; }
      if (startButton) { startButton.disabled = false; startButton.textContent = '▶ Erneut versuchen'; }
    }
    clearObjects();
  }
  async function startGame() {
    reset(); startButton.disabled = true; startButton.textContent = 'Spiel wird vorbereitet …';
    try {
      const response = await fetch('/api/minigame/cleaning/start', { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || 'Spiel konnte nicht gestartet werden');
      sessionId = data.session_id; running = true; timeLeft = data.duration || 30; lastFrame = 0;
      if (hint) hint.textContent = 'Fange den fallenden Müll mit der Tonne! Maus, A/D oder Pfeiltasten.';
      startButton.textContent = '🧹 Spiel läuft …'; updateHud(); spawnTrash(); frame = requestAnimationFrame(animate);
      timerInterval = setInterval(() => {
        timeLeft -= 1; updateHud();
        if (timeLeft <= 0) { timeLeft = 0; updateHud(); finishGame(); }
      }, 1000);
    } catch (error) {
      console.error(error);
      if (hint) hint.textContent = 'Spiel konnte nicht gestartet werden. Bitte erneut versuchen.';
      startButton.disabled = false; startButton.textContent = '▶ Spiel starten';
    }
  }

  arena.addEventListener('pointermove', event => { if (running) moveBinToClientX(event.clientX); });
  arena.addEventListener('pointerdown', event => { if (running) { event.preventDefault(); moveBinToClientX(event.clientX); } });
  document.addEventListener('keydown', event => {
    if (!running || !dialog.open) return;
    const key = event.key.toLowerCase();
    if (['a', 'd', 'arrowleft', 'arrowright'].includes(key)) { event.preventDefault(); keys.add(key); }
  });
  document.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', () => clampBin(binX));
  if (openButton) openButton.addEventListener('click', () => { reset(); dialog.showModal(); document.body.classList.add('minigame-active'); });
  startButton.addEventListener('click', startGame);
  if (closeButton) closeButton.addEventListener('click', () => { if (!running) dialog.close(); });
  dialog.addEventListener('click', event => { if (event.target === dialog && !running) dialog.close(); });
  dialog.addEventListener('cancel', event => { if (running) event.preventDefault(); });
  dialog.addEventListener('close', () => document.body.classList.remove('minigame-active'));
  clampBin(0);
})();
