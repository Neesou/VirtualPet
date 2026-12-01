const petWrapper = document.getElementById("pet-wrapper");
const petImage = document.getElementById("pet-image");
const petStatus = document.getElementById("pet-status");
const message = document.getElementById("message");

const stats = {
    hunger: 80,
    energy: 90,
    fun: 75,
    affection: 60
};

let sleeping = false;
let currentPetState = "idle";

const petSprites = {
    idle: "/static/images/pet/dragon_idle.png",
    happy: "/static/images/pet/dragon_happy.png",
    superhappy: "/static/images/pet/dragon_superhappy.png",
    tired: "/static/images/pet/dragon_tired.png",
    sleeping: "/static/images/pet/dragon_sleeping.png"
};

const messages = {
    feed: [
        "Mampf! Das war lecker! ðŸ˜‹",
        "Der kleine Drache freut sich Ã¼ber sein Essen.",
        "Nom nom nom! ðŸ‰"
    ],

    play: [
        "Yay! Spielen macht SpaÃŸ! ðŸŽ¾",
        "Der Drache hÃ¼pft begeistert herum!",
        "Noch eine Runde! ðŸ˜†"
    ],

    pet: [
        "Der Drache schnurrt zufrieden.",
        "Er kuschelt sich an deine Hand. ðŸ’™",
        "Das gefÃ¤llt ihm sehr!"
    ],

    sleep: [
        "Der kleine Drache kuschelt sich ein.",
        "Zeit fÃ¼r ein Nickerchen. ðŸ’¤",
        "Zzz... gute Nacht!"
    ],

    wake: [
        "Der Drache streckt sich verschlafen.",
        "Guten Morgen! ðŸ‰",
        "Na, was machen wir heute?"
    ]
};


function randomMessage(list) {
    return list[Math.floor(Math.random() * list.length)];
}


function setPetState(state) {
    if (!petSprites[state]) {
        console.warn("Unbekannter Haustierstatus:", state);
        return;
    }

    currentPetState = state;
    petImage.src = petSprites[state];
}


function updateStat(name, value) {
    stats[name] = Math.max(0, Math.min(100, value));

    const bar = document.getElementById(`${name}-bar`);
    const label = document.getElementById(`${name}-value`);

    if (bar) {
        bar.style.width = `${stats[name]}%`;
    }

    if (label) {
        label.textContent = `${stats[name]}%`;
    }
}


function animatePet(animation) {
    petWrapper.classList.remove("jump", "shake");

    void petWrapper.offsetWidth;

    petWrapper.classList.add(animation);

    setTimeout(() => {
        petWrapper.classList.remove(animation);
    }, 600);
}


function showMessage(text) {
    message.textContent = text;
}


function updateMood() {
    if (sleeping) {
        setPetState("sleeping");
        return;
    }

    if (stats.energy <= 20) {
        setPetState("tired");
        petStatus.textContent = "Ich bin ziemlich mÃ¼de...";
        return;
    }

    if (stats.hunger <= 20) {
        setPetState("tired");
        petStatus.textContent = "Ich habe Hunger...";
        return;
    }

    if (stats.fun >= 90 && stats.affection >= 80) {
        setPetState("superhappy");
        petStatus.textContent = "Ich bin sooo glÃ¼cklich!";
        return;
    }

    if (stats.fun >= 70 || stats.affection >= 80) {
        setPetState("happy");
        petStatus.textContent = "Mir geht es richtig gut!";
        return;
    }

    setPetState("idle");
    petStatus.textContent = "Ich schaue mich ein bisschen um.";
}


function handleAction(action) {
    if (sleeping && action !== "sleep") {
        showMessage("Pssst... der kleine Drache schlÃ¤ft gerade. ðŸ’¤");
        return;
    }

    switch (action) {

        case "feed":
            updateStat("hunger", stats.hunger + 20);
            updateStat("affection", stats.affection + 2);

            showMessage(randomMessage(messages.feed));
            animatePet("jump");
            break;

        case "play":
            if (stats.energy < 15) {
                showMessage("Der Drache ist zu mÃ¼de zum Spielen. ðŸ˜´");
                animatePet("shake");
                return;
            }

            updateStat("fun", stats.fun + 20);
            updateStat("energy", stats.energy - 15);

            showMessage(randomMessage(messages.play));
            animatePet("jump");
            break;

        case "pet":
            updateStat("affection", stats.affection + 10);
            updateStat("fun", stats.fun + 3);

            showMessage(randomMessage(messages.pet));
            animatePet("jump");
            break;

        case "sleep":
            sleeping = true;
            setPetState("sleeping");

            petStatus.textContent = "Ich schlafe...";
            showMessage(randomMessage(messages.sleep));
            return;
    }

    updateMood();
}


// Buttons
document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        handleAction(button.dataset.action);
    });
});


// Drache anklicken = streicheln
petImage.addEventListener("click", () => {
    handleAction("pet");
});


// Initialer Zustand
updateMood();
