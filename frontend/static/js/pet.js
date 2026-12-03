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
  const coinBalance = document.getElementById("coin-balance");
  const petName = document.getElementById("pet-name");
  const shopItems = document.getElementById("shop-items");
  const inventoryItems = document.getElementById("inventory-items");

  const dailyClaim = document.getElementById("daily-claim");
  const dailyStatus = document.getElementById("daily-status");
  const dailyDialog = document.getElementById("daily-dialog");
  const dailyClose = document.getElementById("daily-close");
  const minigameRewardDialog = document.getElementById("minigame-reward-dialog");
  const minigameRewardClose = document.getElementById("minigame-reward-close");
  const minigameRewardOk = document.getElementById("minigame-reward-ok");
  function showMinigameRewardPopup(session) {
    if (session?.reward_eligible && Number(session.daily_minigame_plays) === 5 && minigameRewardDialog && !minigameRewardDialog.open) minigameRewardDialog.showModal();
  }
  function closeMinigameRewardPopup() { if (minigameRewardDialog?.open) minigameRewardDialog.close(); }
  minigameRewardClose?.addEventListener("click", closeMinigameRewardPopup);
  minigameRewardOk?.addEventListener("click", closeMinigameRewardPopup);
  const bubbleDialog = document.getElementById("bubble-dialog");
  const bubbleArena = document.getElementById("bubble-arena");
  const bubbleStartButton = document.getElementById("bubble-game-start");
  const bubbleTimerLabel = document.getElementById("bubble-timer");
  const bubbleCaughtLabel = document.getElementById("bubble-caught");
  const bubbleGoldCaughtLabel = document.getElementById("bubble-gold-caught");
  const bubbleResult = document.getElementById("bubble-result");
  const bubbleHint = document.getElementById("bubble-arena-hint");
  let bubbleSession = null;
  let bubbleTimers = [];
  let bubbleCaughtCount = 0;
  let bubbleGoldCaughtCount = 0;
  let bubbleRunning = false;
  let goldMissedCommentShown = false;
  const commentBubble = document.getElementById("pet-comment-bubble");
  const commentText = document.getElementById("pet-comment-text");
  const emotionImage = document.getElementById("pet-emotion-image");
  let commentHideTimer = null;
  let commentRequestAt = 0;
  // Place comments in the active game dialog (top layer), never behind its blurred backdrop.
  const petCard = document.querySelector(".pet-card");
  const petStage = document.getElementById("pet-stage");
  const dirtBehind = document.getElementById("dirt-behind");
  const dirtFront = document.getElementById("dirt-front");
  function placeCommentInDialog(dialog, anchor) {
    if (!commentBubble || !dialog) return;
    const stage = dialog.querySelector(".drachi-comment-stage");
    if (stage && commentBubble.parentElement !== stage) stage.prepend(commentBubble);
  }
  function restoreCommentToPet() {
    if (!commentBubble || !petStage) return;
    petStage.insertAdjacentElement("afterend", commentBubble);
    commentBubble.hidden = true;
  }
  async function drachiComment(eventName, force = false) {
    if (!commentBubble || !commentText) return;
    const now = Date.now();
    // Avoid noisy chatter: a short client cooldown, except for explicitly forced moments.
    // Drachi soll nicht dauernd quatschen: mindestens 12 Sekunden Abstand;
    // wichtige Abschluss-Kommentare dürfen nach 8 Sekunden wieder kommen.
    const priorityEvent = ["gold_caught", "gold_missed"].includes(eventName);
    const cooldown = force ? 15000 : 18000;
    if (!priorityEvent && now - commentRequestAt < cooldown) return;
    commentRequestAt = now;
    try {
      const response = await fetch(`/api/pet/comment/${encodeURIComponent(eventName)}`, {cache:"no-store"});
      if (!response.ok) return;
      const data = await response.json();
      if (!data.ok || !data.comment) return;
      commentText.textContent = data.comment;
      if (emotionImage && data.emotion_image) emotionImage.src = data.emotion_image;
      commentBubble.hidden = false;
      if (commentHideTimer) clearTimeout(commentHideTimer);
      commentHideTimer = setTimeout(() => { commentBubble.hidden = true; }, 6500);
    } catch (error) { console.debug("Drachi comment unavailable", error); }
  }

  async function refreshRewards() {
    try {
      const response = await fetch("/api/rewards/status", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (dailyClaim) {
        dailyClaim.disabled = data.daily_claimed;
        dailyClaim.textContent = data.daily_claimed ? "✓ Bereits abgeholt" : `🎁 ${data.daily_bonus} Drachentaler abholen`;
      }
      if (dailyDialog && !data.daily_claimed && !dailyDialog.open) dailyDialog.showModal();
      if (dailyStatus) dailyStatus.textContent = `Pflegebonus heute: ${data.care_coins}/${data.care_cap} DT`;
      if (coinBalance) coinBalance.textContent = Number(data.coins).toLocaleString("de-DE");
    } catch (error) { console.error(error); }
  }

  async function claimDaily() {
    if (!dailyClaim || dailyClaim.disabled) return;
    try {
      const response = await fetch("/api/rewards/daily", { method: "POST" });
      const result = await response.json();
      if (message) message.textContent = result.message || "Tagesbonus";
      if (result.ok) { if (dailyDialog?.open) dailyDialog.close(); await refreshState(); await refreshShop(); }
      await refreshRewards();
    } catch (error) { if (message) message.textContent = "Tagesbonus konnte nicht abgeholt werden."; console.error(error); }
  }

  function clearBubbleTimers() { bubbleTimers.forEach(timer => clearTimeout(timer)); bubbleTimers = []; }

  function resetBubbleArena() {
    clearBubbleTimers();
    if (bubbleArena) bubbleArena.querySelectorAll(".game-bubble").forEach(node => node.remove());
    bubbleCaughtCount = 0; bubbleGoldCaughtCount = 0; bubbleRunning = false; bubbleSession = null; goldMissedCommentShown = false;
    if (bubbleCaughtLabel) bubbleCaughtLabel.textContent = "0";
    if (bubbleGoldCaughtLabel) bubbleGoldCaughtLabel.textContent = "0";
    if (bubbleTimerLabel) bubbleTimerLabel.textContent = "35";
    if (bubbleResult) { bubbleResult.hidden = true; bubbleResult.replaceChildren(); }
    if (bubbleHint) bubbleHint.textContent = "Bereit? Fange so viele Blasen wie möglich!";
    if (bubbleStartButton) { bubbleStartButton.disabled = false; bubbleStartButton.textContent = "▶ Spiel starten"; }
  }

  function createGameBubble(bubble) {
    if (!bubbleRunning || !bubbleArena) return;
    const node = document.createElement("button");
    node.type = "button";
    node.className = `game-bubble ${bubble.gold ? "gold-bubble" : "normal-bubble"}`;
    node.setAttribute("aria-label", bubble.gold ? "Goldblase" : "Blase fangen");
    node.style.left = `${bubble.x}%`;
    node.style.width = `${bubble.size}px`;
    node.style.height = `${bubble.size}px`;
    node.style.animationDuration = `${bubbleSession.bubble_lifetime}s`;
    node.textContent = bubble.gold ? "⭐" : "🫧";
    if (bubble.gold) drachiComment("bubble_gold_spawn");
    let catchRequestStarted = false;
    const catchBubble = async (event) => {
      // pointerdown gives immediate feedback on mouse/touch; click remains as keyboard fallback.
      if (event.type === "click" && event.detail !== 0) return;
      if (!bubbleRunning || catchRequestStarted || node.classList.contains("caught")) return;
      catchRequestStarted = true;
      node.classList.add("caught", "bubble-pop");
      node.disabled = true;
      // Optimistic counter update: the player sees the hit immediately, without waiting for the server.
      if (bubble.gold) bubbleGoldCaughtCount++; else bubbleCaughtCount++;
      if (bubbleCaughtLabel) bubbleCaughtLabel.textContent = String(bubbleCaughtCount);
      if (bubbleGoldCaughtLabel) bubbleGoldCaughtLabel.textContent = String(bubbleGoldCaughtCount);
      try {
        const response = await fetch("/api/minigame/bubbles/catch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: bubbleSession.session_id, bubble_id: bubble.id }) });
        const result = await response.json();
        if (!response.ok || !result.ok) {
          if (bubble.gold) bubbleGoldCaughtCount = Math.max(0, bubbleGoldCaughtCount - 1); else bubbleCaughtCount = Math.max(0, bubbleCaughtCount - 1);
          if (bubbleCaughtLabel) bubbleCaughtLabel.textContent = String(bubbleCaughtCount);
          if (bubbleGoldCaughtLabel) bubbleGoldCaughtLabel.textContent = String(bubbleGoldCaughtCount);
          node.remove();
        } else if (bubble.gold) {
          drachiComment("gold_caught", true);
        } else {
          drachiComment("bubble_clicked");
        }
      } catch (error) {
        if (bubble.gold) bubbleGoldCaughtCount = Math.max(0, bubbleGoldCaughtCount - 1); else bubbleCaughtCount = Math.max(0, bubbleCaughtCount - 1);
        if (bubbleCaughtLabel) bubbleCaughtLabel.textContent = String(bubbleCaughtCount);
        if (bubbleGoldCaughtLabel) bubbleGoldCaughtLabel.textContent = String(bubbleGoldCaughtCount);
        node.remove(); console.error(error);
      }
      setTimeout(() => node.remove(), 400);
    };
    node.addEventListener("pointerdown", catchBubble);
    node.addEventListener("click", catchBubble);
    bubbleArena.append(node);
    bubbleTimers.push(setTimeout(() => {
      if (bubble.gold && bubbleRunning && node.isConnected && !node.classList.contains("caught") && !goldMissedCommentShown) {
        goldMissedCommentShown = true;
        drachiComment("gold_missed", true);
      }
      node.remove();
    }, bubbleSession.bubble_lifetime * 1000 + 300));
  }


  async function finishBubbleGame() {
    bubbleRunning = false;
    clearBubbleTimers();
    if (bubbleArena) bubbleArena.querySelectorAll(".game-bubble").forEach(node => node.remove());
    try {
      const response = await fetch("/api/minigame/bubbles/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: bubbleSession.session_id }) });
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || "Spielabrechnung fehlgeschlagen");
      if (bubbleHint) bubbleHint.textContent = "Runde geschafft!";
      showMinigameRewardPopup(bubbleSession);
      drachiComment(result.total_reward > 0 ? "game_success" : "game_fail", true);
      if (bubbleResult) {
        bubbleResult.hidden = false;
        bubbleResult.innerHTML = `<div class="result-percent">${result.percent}%</div><div>Normale Blasen: ${result.normal_caught}/${result.normal_total} · ${result.base_reward} DT</div><div>Goldblasen: ${result.gold_caught}/${result.gold_total} · +${result.gold_reward} DT</div><strong>🪙 Gesamt: +${result.total_reward} DT</strong><div>🐉 Spaß: +${result.fun_reward}</div>`;
      }
      if (bubbleStartButton) { bubbleStartButton.disabled = false; bubbleStartButton.textContent = "↻ Noch eine Runde"; }
      if (message) message.textContent = result.message;
      await refreshState(); await refreshShop(); await refreshRewards();
    } catch (error) {
      if (bubbleHint) bubbleHint.textContent = "Die Runde konnte nicht abgerechnet werden. Bitte erneut versuchen.";
      if (bubbleStartButton) { bubbleStartButton.disabled = false; bubbleStartButton.textContent = "↻ Erneut versuchen"; }
      console.error(error);
    }
  }


  async function startBubbleGame() {
    resetBubbleArena();
    if (bubbleStartButton) { bubbleStartButton.disabled = true; bubbleStartButton.textContent = "Spiel läuft …"; }
    try {
      const response = await fetch("/api/minigame/bubbles/start", { method: "POST" });
      const data = await response.json();
      if (!data.ok) throw new Error(data.message || "Spielstart fehlgeschlagen");
      bubbleSession = data; bubbleRunning = true; drachiComment("game_start");
      if (bubbleHint) bubbleHint.textContent = "Fange die Blasen durch Anklicken! ⭐ Goldblasen sind 5 DT wert.";
      if (bubbleStartButton) bubbleStartButton.textContent = "🫧 Läuft …";
      data.bubbles.forEach(bubble => bubbleTimers.push(setTimeout(() => createGameBubble(bubble), bubble.spawn * 1000)));
      let secondsLeft = Math.ceil(data.duration);
      if (bubbleTimerLabel) bubbleTimerLabel.textContent = String(secondsLeft);
      const tick = () => {
        secondsLeft--;
        if (bubbleTimerLabel) bubbleTimerLabel.textContent = String(Math.max(0, secondsLeft));
        if (secondsLeft <= 0) { bubbleTimers.push(setTimeout(finishBubbleGame, 250)); return; }
        bubbleTimers.push(setTimeout(tick, 1000));
      };
      bubbleTimers.push(setTimeout(tick, 1000));
    } catch (error) {
      bubbleRunning = false;
      if (bubbleHint) bubbleHint.textContent = "Spiel konnte nicht gestartet werden.";
      if (bubbleStartButton) { bubbleStartButton.disabled = false; bubbleStartButton.textContent = "▶ Spiel starten"; }
      console.error(error);
    }
  }


  // Memory game client: authoritative pair/error rewards come from the API.
  const memoryDialog = document.getElementById("memory-dialog");
  const memoryGrid = document.getElementById("memory-grid");
  const memoryStart = document.getElementById("memory-start");
  const memoryClose = document.getElementById("memory-close");
  const memoryPairsLabel = document.getElementById("memory-pairs");
  const memoryErrorsLabel = document.getElementById("memory-errors");
  const memoryResult = document.getElementById("memory-result");
  let memorySession = null, memoryBusy = false, memoryEnded = false, memoryFlipped = [], memoryMatched = new Set(), memoryErrors = 0, memoryPairs = 0, memoryMaxErrors = 10;
  function resetMemoryBoard() {
    memoryBusy = false; memoryEnded = false; memoryFlipped = []; memoryMatched = new Set(); memoryErrors = 0; memoryPairs = 0; memorySession = null; memoryMaxErrors = 10;
    if (memoryPairsLabel) memoryPairsLabel.textContent = "0/8";
    if (memoryErrorsLabel) memoryErrorsLabel.textContent = `0/${memoryMaxErrors}`;
    if (memoryResult) { memoryResult.hidden = true; memoryResult.textContent = ""; }
    if (memoryGrid) memoryGrid.innerHTML = "";
    if (memoryStart) { memoryStart.disabled = false; memoryStart.textContent = "▶ Spiel starten"; }
  }
  function setMemoryCard(index, symbol, state) {
    const button = memoryGrid?.querySelector(`[data-index="${index}"]`); if (!button) return;
    button.textContent = symbol || "?"; button.classList.toggle("flipped", state === "flipped"); button.classList.toggle("matched", state === "matched"); button.disabled = state !== "back" || memoryBusy || memoryEnded;
  }
  async function flipMemoryCard(index, button) {
    if (!memorySession || memoryBusy || memoryEnded || memoryMatched.has(index) || memoryFlipped.includes(index)) return;
    memoryBusy = true; button.disabled = true;
    try {
      const response = await fetch("/api/minigame/memory/flip", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({session_id:memorySession.session_id,index})});
      const result = await response.json(); if (!response.ok || !result.ok) throw new Error(result.message || "Karte konnte nicht aufgedeckt werden");
      button.textContent = result.symbol; button.classList.add("flipped"); memoryFlipped.push(index);
      if (result.waiting) { memoryBusy = false; button.disabled = false; return; }
      memoryErrors = result.errors; memoryPairs = result.pairs_found;
      if (memoryErrorsLabel) memoryErrorsLabel.textContent = `${memoryErrors}/${memoryMaxErrors}`;
      if (memoryPairsLabel) memoryPairsLabel.textContent = `${memoryPairs}/8`;
      if (result.matched) { drachiComment("memory_pair_found");
        memoryFlipped.forEach(i => { memoryMatched.add(i); const card=memoryGrid.querySelector(`[data-index="${i}"]`); card?.classList.add("matched"); card.disabled=true; });
      }
      const finished = result.finished;
      const lastFlipped = [...memoryFlipped];
      await new Promise(resolve => setTimeout(resolve, 750));
      if (!result.matched) {
        drachiComment("memory_mistake");
        // Nach der sichtbaren Aufdeckzeit auch serverseitig die Fehlkarten zurücksetzen.
        await fetch("/api/minigame/memory/resolve", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({session_id:memorySession.session_id})});
        lastFlipped.forEach(i => { const card=memoryGrid.querySelector(`[data-index="${i}"]`); if(card){card.textContent="?";card.classList.remove("flipped");card.disabled=false;} });
      }
      memoryFlipped = [];
      if (finished) { drachiComment(memoryPairs === 8 ? "game_perfect" : "game_success", true);
        memoryEnded = true;
        const won = memoryPairs === 8;
        showMinigameRewardPopup(memorySession);
        if (memoryResult) { const funReward = memoryPairs*2 + (won ? (memoryErrors===0?5:0) + Math.max(0,memoryMaxErrors-memoryErrors) : 0); memoryResult.hidden=false; memoryResult.innerHTML = won ? `🎉 <strong>Gewonnen!</strong><br>${memoryPairs} Paare · ${memoryErrors} Fehler<br>DT: ${memorySession.reward_eligible ? memoryPairs*4 + (memoryErrors===0?5:0) : 0} · Spaß: ${funReward}` : `😅 Spiel beendet!<br>${memoryPairs} Paare gefunden · ${memoryErrors} Fehler<br>Verdient: ${memorySession.reward_eligible ? memoryPairs*4 : 0} DT · Spaß: ${funReward}`; }
        if (memoryStart) { memoryStart.disabled=false; memoryStart.textContent="↻ Noch einmal spielen"; }
        await refreshState(); await refreshShop(); await refreshRewards();
      }
      memoryBusy = false;
      memoryGrid.querySelectorAll(".memory-card:not(.matched)").forEach(card => card.disabled = memoryEnded || memoryBusy);
    } catch (error) { memoryBusy=false; button.disabled=false; console.error(error); if(message) message.textContent=error.message; }
  }
  async function startMemoryGame() {
    resetMemoryBoard(); if(memoryStart){memoryStart.disabled=true;memoryStart.textContent="Spiel wird vorbereitet …";}
    try {
      const response=await fetch("/api/minigame/memory/start",{method:"POST"}); const data=await response.json(); if(!response.ok||!data.ok) throw new Error("Memory konnte nicht gestartet werden"); memorySession=data; memoryMaxErrors = Number(data.max_errors) || 10; if (memoryErrorsLabel) memoryErrorsLabel.textContent = `0/${memoryMaxErrors}`; drachiComment("game_start");
      for(let i=0;i<16;i++){const card=document.createElement("button");card.type="button";card.className="memory-card";card.textContent="?";card.dataset.index=String(i);card.setAttribute("aria-label",`Karte ${i+1}`);card.addEventListener("click",()=>flipMemoryCard(i,card));memoryGrid.append(card);}
      if(memoryStart){memoryStart.disabled=true;memoryStart.textContent="🧠 Spiel läuft …";}
    } catch(error){if(memoryStart){memoryStart.disabled=false;memoryStart.textContent="▶ Spiel starten";} console.error(error);}
  }

  let renderTimer = null;
  let shopCache = null;
  const clamp = (v, max = 100) => Math.max(0, Math.min(max, Number(v) || 0));

  function setSprite(state) {
    if (!img) return;
    img.style.display = "";
    img.src = spriteMap[state] || spriteMap.idle;
    img.onerror = () => {
      img.style.display = "none";
      if (fallback) fallback.style.display = "block";
    };
    if (fallback) fallback.style.display = "none";
  }

  // Vier-Frame-Schlafanimation; die bestehende Float-Animation des Wrappers bleibt erhalten.
  const sleepingFrames = [
    "/static/images/pet/dragon_sleeping_1.png",
    "/static/images/pet/dragon_sleeping_2.png",
    "/static/images/pet/dragon_sleeping_3.png",
    "/static/images/pet/dragon_sleeping_4.png"
  ];
  let sleepAnimationTimer = null;
  let sleepFrameIndex = 0;

  function startSleepAnimation() {
    if (!img || sleepAnimationTimer !== null) return;
    img.style.display = "";
    if (fallback) fallback.style.display = "none";
    sleepFrameIndex = 0;
    img.src = sleepingFrames[sleepFrameIndex];
    img.onerror = () => {
      stopSleepAnimation();
      setSprite("sleeping");
    };
    sleepAnimationTimer = setInterval(() => {
      sleepFrameIndex = (sleepFrameIndex + 1) % sleepingFrames.length;
      img.src = sleepingFrames[sleepFrameIndex];
    }, 800);
  }

  function stopSleepAnimation() {
    if (sleepAnimationTimer !== null) {
      clearInterval(sleepAnimationTimer);
      sleepAnimationTimer = null;
    }
  }

  function animate(kind) {
    if (!wrapper) return;
    wrapper.classList.remove("jump", "shake");
    void wrapper.offsetWidth;
    wrapper.classList.add(kind);
    setTimeout(() => wrapper.classList.remove(kind), 600);
  }

  function renderDirtOverlay(dirtValue) {
    const dirt = clamp(dirtValue ?? 0, 100);
    let level = 0;
    if (dirt >= 90) level = 90;
    else if (dirt >= 80) level = 80;
    else if (dirt >= 60) level = 60;
    else if (dirt >= 40) level = 40;
    else if (dirt >= 20) level = 20;
    const visible = level > 0;
    for (const [element, side] of [[dirtBehind, "behind"], [dirtFront, "front"]]) {
      if (!element) continue;
      element.style.display = visible ? "block" : "none";
      if (visible) {
        const path = `/static/images/dirt/${side}_${level}.png`;
        if (element.getAttribute("src") !== path) element.setAttribute("src", path);
      }
    }
  }


  function render(state) {
    for (const key of ["hunger", "energy", "fun", "affection"]) {
      const bar = document.getElementById(`${key}-bar`);
      const label = document.getElementById(`${key}-value`);
      const value = clamp(state[key]);
      const maximum = Number(state[`max_${key}`] || 100);
      const percent = maximum > 0 ? Math.min(100, value / maximum * 100) : 0;
      if (bar) bar.style.width = `${percent}%`;
      if (label) label.textContent = `${Math.round(value)} / ${Math.round(maximum)}`;
    }
    const bond = clamp(state.bond ?? 0, 100);
    const bondBar = document.getElementById("bond-bar");
    const bondLabel = document.getElementById("bond-value");
    if (bondBar) bondBar.style.width = `${bond}%`;
    if (bondLabel) bondLabel.textContent = `${Math.round(bond)}%`;
    const dirt = clamp(state.dirt ?? 0, 100);
    renderDirtOverlay(dirt);
    const dirtBar = document.getElementById("dirt-bar");
    const dirtLabel = document.getElementById("dirt-value");
    if (dirtBar) dirtBar.style.width = `${dirt}%`;
    if (dirtLabel) dirtLabel.textContent = `${Math.round(dirt)}%`;
    const bowl = clamp(state.food_bowl ?? 0, Number(state.max_food_bowl || 100));
    const bowlMax = Number(state.max_food_bowl || 100);
    const bowlBar = document.getElementById("food-bowl-bar");
    const bowlLabel = document.getElementById("food-bowl-value");
    if (bowlBar) bowlBar.style.width = `${Math.min(100, bowl / bowlMax * 100)}%`;
    if (bowlLabel) bowlLabel.textContent = `${Math.round(bowl)} / ${Math.round(bowlMax)}`;
    if (petName && state.pet_name) petName.textContent = state.pet_name;
    if (coinBalance && state.coins !== undefined) coinBalance.textContent = Number(state.coins).toLocaleString("de-DE");
    const needsTitle = document.getElementById("needs-title");
    if (needsTitle && state.pet_name) needsTitle.textContent = `Bedürfnisse von ${state.pet_name}`;

    if (state.sleeping) {
      startSleepAnimation();
      if (status) status.textContent = "Ich schlafe gerade …";
      if (sleepLabel) sleepLabel.textContent = "Aufwecken";
      if (wrapper) wrapper.classList.add("sleeping");
    } else {
      stopSleepAnimation();
      if (wrapper) wrapper.classList.remove("sleeping");
      if (sleepLabel) sleepLabel.textContent = "Schlafen";
      if (state.energy <= 20) {
        setSprite("tired");
        if (status) status.textContent = "Ich bin müde …";
      } else if (state.mood === "grumpy") {
        setSprite("idle");
        if (status) status.textContent = "Ich bin noch mürrisch …";
      } else {
        setSprite("idle");
        if (status) status.textContent = "Mir geht es gut!";
      }
    }
  }



  // Habitat time-of-day: sunrise/sunset from saved coordinates (browser-only, no backend changes).
  const locationDialog = document.getElementById("location-dialog");
  const locationAuto = document.getElementById("location-auto");
  const locationCityForm = document.getElementById("location-city-form");
  const locationCityInput = document.getElementById("location-city");
  const locationMessage = document.getElementById("location-message");
  const locationLater = document.getElementById("location-later");
  const timeSettingsButton = document.getElementById("time-settings");
  const celestial = document.getElementById("celestial");
  const savedLocationKey = "virtualpet_daylight_location";
  let daylightLocation = null;
  let daylightTimer = null;

  function solarEvent(date, latitude, longitude, sunrise) {
    const day = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000) + 1;
    const lngHour = longitude / 15;
    const t = day + ((sunrise ? 6 : 18) - lngHour) / 24;
    const meanAnomaly = 0.9856 * t - 3.289;
    let trueLongitude = meanAnomaly + 1.916 * Math.sin(meanAnomaly * Math.PI / 180) + 0.020 * Math.sin(2 * meanAnomaly * Math.PI / 180) + 282.634;
    trueLongitude = (trueLongitude + 360) % 360;
    let rightAscension = Math.atan(0.91764 * Math.tan(trueLongitude * Math.PI / 180)) * 180 / Math.PI;
    rightAscension = (rightAscension + 360) % 360;
    rightAscension += Math.floor(trueLongitude / 90) * 90 - Math.floor(rightAscension / 90) * 90;
    rightAscension /= 15;
    const sinDeclination = 0.39782 * Math.sin(trueLongitude * Math.PI / 180);
    const cosDeclination = Math.cos(Math.asin(sinDeclination));
    const cosHourAngle = (Math.cos(90.833 * Math.PI / 180) - sinDeclination * Math.sin(latitude * Math.PI / 180)) / (cosDeclination * Math.cos(latitude * Math.PI / 180));
    if (cosHourAngle > 1 || cosHourAngle < -1) return null;
    let hourAngle = sunrise ? 360 - Math.acos(cosHourAngle) * 180 / Math.PI : Math.acos(cosHourAngle) * 180 / Math.PI;
    hourAngle /= 15;
    const localMeanTime = hourAngle + rightAscension - 0.06571 * t - 6.622;
    const utcHours = (localMeanTime - lngHour + 24) % 24;
    const eventDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0) + utcHours * 3600000);
    return eventDate;
  }

  function applyDayPhase(phase) {
    if (!petStage) return;
    petStage.classList.remove("phase-day", "phase-sunrise", "phase-sunset", "phase-night");
    petStage.classList.add(`phase-${phase}`);
    const sceneTop = document.getElementById("scene-top");
    if (sceneTop) { sceneTop.classList.remove("phase-day", "phase-sunrise", "phase-sunset", "phase-night"); sceneTop.classList.add(`phase-${phase}`); }
    if (celestial) celestial.textContent = phase === "night" ? "🌙" : phase === "sunrise" ? "🌅" : phase === "sunset" ? "🌇" : "☀️";
  }

  function updateDayPhase() {
    if (!daylightLocation) { applyDayPhase("day"); return; }
    const now = new Date();
    const rise = solarEvent(now, daylightLocation.latitude, daylightLocation.longitude, true);
    const set = solarEvent(now, daylightLocation.latitude, daylightLocation.longitude, false);
    if (!rise || !set) { applyDayPhase("night"); return; }
    const sunriseStart = new Date(rise.getTime() - 30 * 60000);
    const sunriseEnd = new Date(rise.getTime() + 30 * 60000);
    const sunsetStart = new Date(set.getTime() - 30 * 60000);
    const sunsetEnd = new Date(set.getTime() + 30 * 60000);
    if (now >= sunriseStart && now <= sunriseEnd) applyDayPhase("sunrise");
    else if (now >= sunsetStart && now <= sunsetEnd) applyDayPhase("sunset");
    else if (now > sunriseEnd && now < sunsetStart) applyDayPhase("day");
    else applyDayPhase("night");
  }

  function saveDaylightLocation(location) {
    daylightLocation = location;
    localStorage.setItem(savedLocationKey, JSON.stringify(location));
    if (locationDialog?.open) locationDialog.close();
    updateDayPhase();
    if (daylightTimer) clearInterval(daylightTimer);
    daylightTimer = setInterval(updateDayPhase, 60000);
  }

  function openLocationDialog() { if (locationMessage) locationMessage.textContent = ""; if (locationDialog && !locationDialog.open) locationDialog.showModal(); }
  if (timeSettingsButton) timeSettingsButton.addEventListener("click", openLocationDialog);
  if (locationAuto) locationAuto.addEventListener("click", () => {
    if (!navigator.geolocation) { if (locationMessage) locationMessage.textContent = "Standortfreigabe wird von diesem Browser nicht unterstützt. Bitte Stadt eingeben."; return; }
    if (locationMessage) locationMessage.textContent = "Standort wird ermittelt …";
    navigator.geolocation.getCurrentPosition(position => saveDaylightLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, label: "Standort" }), error => {
      if (locationMessage) locationMessage.textContent = error.code === 1 ? "Freigabe verweigert. Du kannst stattdessen eine Stadt eingeben." : "Standort konnte nicht ermittelt werden. Bitte eine Stadt eingeben.";
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 3600000 });
  });
  if (locationCityForm) locationCityForm.addEventListener("submit", async event => {
    event.preventDefault(); const city = locationCityInput?.value.trim(); if (!city) return;
    if (locationMessage) locationMessage.textContent = "Stadt wird gesucht …";
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=de&format=json`);
      if (!response.ok) throw new Error("Geocoding fehlgeschlagen");
      const data = await response.json(); const result = data.results?.[0];
      if (!result) throw new Error("Stadt nicht gefunden");
      saveDaylightLocation({ latitude: result.latitude, longitude: result.longitude, label: [result.name, result.admin1, result.country].filter(Boolean).join(", ") });
    } catch (error) { if (locationMessage) locationMessage.textContent = error.message === "Stadt nicht gefunden" ? "Keine passende Stadt gefunden. Bitte Eingabe prüfen." : "Die Stadtsuche ist gerade nicht erreichbar. Bitte erneut versuchen."; }
  });
  if (locationLater) locationLater.addEventListener("click", () => { localStorage.setItem(savedLocationKey, "disabled"); daylightLocation = null; if (locationDialog?.open) locationDialog.close(); applyDayPhase("day"); });
  try { const stored = localStorage.getItem(savedLocationKey); if (stored && stored !== "disabled") { daylightLocation = JSON.parse(stored); updateDayPhase(); daylightTimer = setInterval(updateDayPhase, 60000); } else if (!stored) { setTimeout(openLocationDialog, 500); } else { applyDayPhase("day"); } } catch { setTimeout(openLocationDialog, 500); }

  async function refreshState() {
    try {
      const response = await fetch("/api/pet/state", { cache: "no-store" });
      if (!response.ok) throw new Error("State request failed");
      render(await response.json());
    } catch (error) {
      if (message) message.textContent = "Drachie konnte gerade nicht geladen werden. Bitte Seite neu laden.";
      console.error(error);
    }
  }


  async function refreshShop() {
    try {
      const response = await fetch("/api/shop", { cache: "no-store" });
      if (!response.ok) throw new Error("Shop request failed");
      shopCache = await response.json();
      renderShop(shopCache);
      renderInventory(shopCache);
      if (coinBalance) coinBalance.textContent = Number(shopCache.coins).toLocaleString("de-DE");
    } catch (error) {
      if (shopItems) shopItems.innerHTML = '<div class="loading-text">Der Shop konnte nicht geladen werden.</div>';
      console.error(error);
    }
  }


  function renderShop(data) {
    if (!shopItems) return;
    shopItems.replaceChildren();
    data.items.forEach(item => {
      const card = document.createElement("div");
      card.className = "shop-item";
      const details = document.createElement("div");
      details.className = "shop-item-details";
      const icon = document.createElement("div");
      icon.className = "item-emoji";
      icon.textContent = item.emoji;
      const text = document.createElement("div");
      text.className = "item-copy";
      const title = document.createElement("strong");
      title.textContent = item.name;
      const desc = document.createElement("span");
      desc.textContent = item.description;
      text.append(title, desc);
      const effectValues = item.effects || item.upgrade || {};
      const effectLabels = {
        hunger: "Hunger", energy: "Energie", fun: "Spaß", affection: "Zuneigung", bond: "Verbundenheit",
        max_hunger: "Hunger-Maximum", max_energy: "Energie-Maximum", max_fun: "Spaß-Maximum",
        max_affection: "Zuneigungs-Maximum", max_food_bowl: "Futtertrog-Kapazität"
      };
      const effectList = document.createElement("div");
      effectList.className = "shop-item-effects";
      Object.entries(effectValues).forEach(([key, value]) => {
        const line = document.createElement("span");
        line.className = "shop-effect";
        const label = effectLabels[key] || key;
        line.textContent = `${label} +${value}`;
        effectList.append(line);
      });
      if (Object.keys(effectValues).length) text.append(effectList);
      details.append(icon, text);
      const action = document.createElement("div");
      action.className = "shop-item-action";
      const price = document.createElement("span");
      price.className = "item-price";
      price.textContent = `${item.price} DT`;
      const buy = document.createElement("button");
      buy.className = "buy-btn";
      buy.type = "button";
      buy.textContent = item.category === "upgrade" && item.purchased ? "Bereits gekauft" : (item.category === "upgrade" ? "Upgrade kaufen" : "Kaufen");
      buy.disabled = data.coins < item.price || (item.category === "upgrade" && item.purchased);
      buy.addEventListener("click", () => buyItem(item.id));
      action.append(price, buy);
      card.append(details, action);
      shopItems.append(card);
    });
  }


  function renderInventory(data) {
    if (!inventoryItems) return;
    inventoryItems.replaceChildren();
    const owned = data.items.filter(item => item.quantity > 0);
    if (!owned.length) {
      const empty = document.createElement("div");
      empty.className = "loading-text";
      empty.textContent = "Dein Inventar ist noch leer. Im Shop findest du Leckerlies und Spielzeug.";
      inventoryItems.append(empty);
      return;
    }
    owned.forEach(item => {
      const row = document.createElement("div");
      row.className = "inventory-item";
      const itemName = document.createElement("span");
      itemName.textContent = `${item.emoji} ${item.name} × ${item.quantity}`;
      const use = document.createElement("button");
      use.className = "use-btn";
      use.type = "button";
      use.textContent = item.category === "food" ? "Füttern" : "Benutzen";
      use.addEventListener("click", () => useItem(item.id));
      row.append(itemName, use);
      inventoryItems.append(row);
    });
  }


  async function buyItem(itemId) {
    try {
      const response = await fetch(`/api/shop/buy/${encodeURIComponent(itemId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: 1 })
      });
      const result = await response.json();
      if (message) message.textContent = result.message || "Kauf abgeschlossen.";
      if (result.ok) {
        await refreshState();
        await refreshShop();
      }
    } catch (error) {
      if (message) message.textContent = "Der Kauf konnte nicht ausgeführt werden.";
      console.error(error);
    }
  }


  async function useItem(itemId) {
    try {
      const response = await fetch(`/api/inventory/use/${encodeURIComponent(itemId)}`, { method: "POST" });
      const result = await response.json();
      if (result.state) render(result.state);
      if (message && result.message) message.textContent = result.message;
      if (result.ok) {
        animate("jump");
        await refreshShop();
        await refreshRewards();
      }
    } catch (error) {
      if (message) message.textContent = "Das Item konnte nicht benutzt werden.";
      console.error(error);
    }
  }


  async function action(name) {
    try {
      const response = await fetch(`/api/pet/action/${encodeURIComponent(name)}`, { method: "POST" });
      if (!response.ok) throw new Error(`Action failed: ${response.status}`);
      const result = await response.json();
      if (result.state) render(result.state);
      if (message && result.message) message.textContent = result.message;
      if (result.ok) {
        if (name === "pet") { setSprite("happy"); animate("shake"); }
        if (name === "clean") { await refreshState(); }
        if (name === "sleep" && result.state) {
          message.textContent = result.state.sleeping ? `Gute Nacht, ${result.state.pet_name}. 🌙` : `${result.state.pet_name} ist wieder wach. ☀️`;
        }
      }
      if (result.ok) await refreshRewards();
      if (renderTimer) clearTimeout(renderTimer);
      renderTimer = setTimeout(refreshState, 2200);
    } catch (error) {
      console.error(error);
      if (message) message.textContent = "Die Aktion konnte nicht ausgeführt werden.";
    }
  }


  async function renamePet() {
    const current = petName ? petName.textContent.trim() : "Drachie";
    const next = window.prompt("Wie soll dein Drache heißen? (max. 20 Zeichen)", current);
    if (next === null) return;
    try {
      const response = await fetch("/api/pet/name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: next })
      });
      const result = await response.json();
      if (result.state) render(result.state);
      if (message) message.textContent = result.message || "Name gespeichert.";
    } catch (error) {
      if (message) message.textContent = "Der Name konnte nicht gespeichert werden.";
      console.error(error);
    }
  }


  document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => action(button.dataset.action)));
  if (img) img.addEventListener("click", () => action("pet"));
  const renameButton = document.getElementById("rename-btn");
  if (renameButton) renameButton.addEventListener("click", renamePet);
  const refreshButton = document.getElementById("shop-refresh");
  if (refreshButton) refreshButton.addEventListener("click", refreshShop);
  const shopDialog = document.getElementById("shop-dialog");
  const shopOpenButton = document.getElementById("shop-open");
  const shopCloseButton = document.getElementById("shop-close");
  if (shopOpenButton && shopDialog) shopOpenButton.addEventListener("click", () => shopDialog.showModal());
  if (shopCloseButton && shopDialog) shopCloseButton.addEventListener("click", () => shopDialog.close());
  if (shopDialog) shopDialog.addEventListener("click", (event) => { if (event.target === shopDialog) shopDialog.close(); });

  if (dailyClaim) dailyClaim.addEventListener("click", claimDaily);
  if (dailyClose && dailyDialog) dailyClose.addEventListener("click", () => dailyDialog.close());
  if (dailyDialog) dailyDialog.addEventListener("click", event => { if (event.target === dailyDialog) dailyDialog.close(); });
  const memoryOpen = document.getElementById("memory-game-open");
  if(memoryOpen && memoryDialog) memoryOpen.addEventListener("click",()=>{resetMemoryBoard();memoryDialog.showModal();document.body.classList.add("minigame-active");placeCommentInDialog(memoryDialog, memoryGrid);});
  if(memoryClose && memoryDialog) memoryClose.addEventListener("click",()=>memoryDialog.close());
  if(memoryDialog) memoryDialog.addEventListener("click",event=>{if(event.target===memoryDialog) memoryDialog.close();});
  if(memoryDialog) memoryDialog.addEventListener("close", () => { restoreCommentToPet(); if (!bubbleDialog?.open) document.body.classList.remove("minigame-active"); });
  if(memoryStart) memoryStart.addEventListener("click",startMemoryGame);
  const bubbleOpen = document.getElementById("bubble-game-open");
  const bubbleClose = document.getElementById("bubble-close");
  if (bubbleOpen && bubbleDialog) bubbleOpen.addEventListener("click", () => { resetBubbleArena(); bubbleDialog.showModal(); document.body.classList.add("minigame-active"); placeCommentInDialog(bubbleDialog, bubbleArena); });
  if (bubbleClose && bubbleDialog) bubbleClose.addEventListener("click", () => { if (!bubbleRunning) { bubbleDialog.close(); restoreCommentToPet(); } });
  if (bubbleDialog) bubbleDialog.addEventListener("click", event => { if (event.target === bubbleDialog && !bubbleRunning) { bubbleDialog.close(); restoreCommentToPet(); } });
  if (bubbleDialog) bubbleDialog.addEventListener("cancel", event => { if (bubbleRunning) event.preventDefault(); });
  if (bubbleDialog) bubbleDialog.addEventListener("close", () => { restoreCommentToPet(); if (!memoryDialog?.open) document.body.classList.remove("minigame-active"); });
  if (bubbleStartButton) bubbleStartButton.addEventListener("click", startBubbleGame);

  // Debug menu: adjust all stored pet values without waiting for normal game progression.
  const debugDialog = document.getElementById("debug-dialog");
  const debugOpen = document.getElementById("debug-open");
  const debugClose = document.getElementById("debug-close");
  const debugForm = document.getElementById("debug-form");
  const debugMessage = document.getElementById("debug-message");
  function debugFill(state) {
    if (!debugForm || !state) return;
    for (const key of ["pet_name", "hunger", "energy", "fun", "affection", "bond", "dirt", "food_bowl", "coins", "sleeping", "mood"]) {
      const field = debugForm.elements.namedItem(key); if (!field) continue;
      if (field.type === "checkbox") field.checked = Boolean(state[key]); else field.value = state[key] ?? 0;
    }
    debugForm.querySelectorAll("input[type=range]").forEach(field => { const output = debugForm.querySelector(`[data-value-for=\"${field.name}\"]`); if (output) output.textContent = field.value; });
  }
  if (debugOpen && debugDialog) debugOpen.addEventListener("click", async () => { await refreshState(); const response = await fetch("/api/pet/state", {cache:"no-store"}); if (response.ok) debugFill(await response.json()); debugDialog.showModal(); });
  if (debugClose && debugDialog) debugClose.addEventListener("click", () => debugDialog.close());
  if (debugDialog) debugDialog.addEventListener("click", event => { if (event.target === debugDialog) debugDialog.close(); });
  if (debugDialog) debugDialog.addEventListener("keydown", event => { if (event.key === "Escape") debugDialog.close(); });
  document.addEventListener("keydown", event => { if (event.key === "F2" && debugDialog && !debugDialog.open) { event.preventDefault(); debugOpen?.click(); } });
  if (debugForm) {
    debugForm.querySelectorAll("input[type=range]").forEach(field => field.addEventListener("input", () => { const output = debugForm.querySelector(`[data-value-for=\"${field.name}\"]`); if (output) output.textContent = field.value; }));
    debugForm.querySelectorAll(".debug-preset").forEach(button => button.addEventListener("click", () => { debugForm.elements.namedItem("dirt").value = button.dataset.presetDirt; const output = debugForm.querySelector(`[data-value-for=\"dirt\"]`); if (output) output.textContent = button.dataset.presetDirt; }));
    debugForm.addEventListener("submit", async event => { event.preventDefault(); const values = Object.fromEntries(new FormData(debugForm).entries()); for (const key of ["hunger","energy","fun","affection","bond","dirt","food_bowl"]) values[key] = Number(values[key]); values.coins = Number(values.coins); values.sleeping = debugForm.elements.namedItem("sleeping").checked;
      try { const response = await fetch("/api/debug/state", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(values)}); const result = await response.json(); if (!response.ok || !result.ok) throw new Error(result.detail || "Speichern fehlgeschlagen"); render(result.state); debugFill(result.state); if (debugMessage) debugMessage.textContent = "Debug-Werte gespeichert ✓"; } catch(error) { if (debugMessage) debugMessage.textContent = `Fehler: ${error.message}`; }
    });
  }

  window.addEventListener("virtualpet-cleaning-complete", async () => { await refreshState(); });
  window.addEventListener("virtualpet-refresh-request", async () => { await refreshState(); });

  refreshState();
  refreshShop();
  refreshRewards();
  setInterval(refreshState, 60000);
})();
