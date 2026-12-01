(() => {
  const spriteMap = {
    idle: "/static/images/pet/dragon_idle.png",
    happy: "/static/images/pet/dragon_happy.png",
    superhappy: "/static/images/pet/dragon_superhappy.png",
    tired: "/static/images/pet/dragon_tired.png",
    sleeping: "/static/images/pet/dragon_sleeping.png"
  };

  const needs = {
    hunger: 80,
    energy: 80,
    fun: 70,
    affection: 60
  };

  let sleeping = false;

  const img = document.getElementById("pet-image");
  const wrapper = document.getElementById("pet-wrapper");
  const status = document.getElementById("pet-status");
  const message = document.getElementById("message");
  const sleepLabel = document.getElementById("sleep-label");
  const fallback = document.getElementById("pet-fallback");

  const clamp = (value) => Math.max(0, Math.min(100, value));

  // Sprite wechseln
  function setSprite(state) {
    if (!img) return;

    img.style.display = "";
    img.src = spriteMap[state] || spriteMap.idle;

    img.onerror = () => {
      img.style.display = "none";

      if (fallback) {
        fallback.style.display = "block";
      }
    };

    if (fallback) {
      fallback.style.display = "none";
    }
  }

  // Bedürfnisse aktualisieren
  function refresh() {
    Object.entries(needs).forEach(([key, value]) => {
      const bar = document.getElementById(`${key}-bar`);
      const label = document.getElementById(`${key}-value`);

      if (bar) {
        bar.style.width = `${value}%`;
      }

      if (label) {
        label.textContent = `${value}%`;
      }
    });
  }

  // Animation ausführen
  function animate(kind) {
    if (!wrapper) return;

    wrapper.classList.remove("jump", "shake");

    void wrapper.offsetWidth;

    wrapper.classList.add(kind);

    setTimeout(() => {
      wrapper.classList.remove(kind);
    }, 600);
  }

  // Aktionen
  function action(actionName) {
    if (sleeping && actionName !== "sleep") {
      if (message) {
        message.textContent = "Blue schläft gerade. Weck ihn zuerst auf. 🌙";
      }
      return;
    }

    // Schlafen / Aufwachen
    if (actionName === "sleep") {
      sleeping = !sleeping;

      if (sleeping) {
        setSprite("sleeping");

        if (status) status.textContent = "Ich schlafe gerade …";
        if (message) message.textContent = "Gute Nacht, Blue. 🌙";
        if (sleepLabel) sleepLabel.textContent = "Aufwecken";

        if (wrapper) wrapper.classList.add("sleeping");
      } else {
        setSprite("idle");

        if (status) status.textContent = "Ich bin wieder wach!";
        if (message) message.textContent = "Guten Morgen! ☀️";
        if (sleepLabel) sleepLabel.textContent = "Schlafen";

        if (wrapper) wrapper.classList.remove("sleeping");
      }

      return;
    }

    // Füttern
    if (actionName === "feed") {
      needs.hunger = clamp(needs.hunger + 20);
      needs.fun = clamp(needs.fun + 3);

      if (status) status.textContent = "Mmmh, lecker!";
      if (message) message.textContent = "Blue hat sein Futter genüsslich verspeist. 🍎";

      setSprite("happy");
      animate("jump");
    }

    // Spielen
    if (actionName === "play") {
      if (needs.energy < 15) {
        if (message) {
          message.textContent = "Blue ist zu müde zum Spielen. Er braucht etwas Schlaf. 😴";
        }

        setSprite("tired");

        if (status) status.textContent = "Ich bin müde …";

        return;
      }

      needs.fun = clamp(needs.fun + 20);
      needs.energy = clamp(needs.energy - 12);
      needs.hunger = clamp(needs.hunger - 5);

      if (status) status.textContent = "Das macht Spaß!";
      if (message) message.textContent = "Blue hatte richtig Spaß beim Spielen! 🎾";

      setSprite("superhappy");
      animate("jump");
    }

    // Streicheln
    if (actionName === "pet") {
      needs.affection = clamp(needs.affection + 12);

      if (status) status.textContent = "Das ist schön …";
      if (message) message.textContent = "Blue freut sich über deine Nähe. 💙";

      setSprite("happy");
      animate("shake");
    }

    refresh();

    setTimeout(() => {
      if (!sleeping) {
        setSprite("idle");

        if (status) {
          status.textContent = "Mir geht es gut!";
        }
      }
    }, 2200);
  }

  // Buttons verbinden
  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      action(button.dataset.action);
    });
  });

  // Drache anklicken = streicheln
  if (img) {
    img.addEventListener("click", () => action("pet"));
  }

  // Initialisierung
  refresh();
})();