
# -*- coding: utf-8 -*-

from datetime import datetime, timezone
import random

from app.database.database import read_state, save_state


# Vorläufige Abnahmeraten pro Minute.
# Diese Werte können später zentral angepasst werden.

# ============================================================
# Grundwerte: Veränderung pro Minute
# ============================================================

Hunger = 0.2
Energie = 1.0
Spaß = 0.1
Zuneigung = 0.1

AWAKE_PER_MIN = {
    "hunger": -Hunger,
    "energy": -(Energie * 0.25),
    "fun": -Spaß,
    "affection": -Zuneigung,
}

SLEEP_PER_MIN = {
    "hunger": -(Hunger * 0.6),
    "energy": Energie,
    "fun": -(Spaß * 0.6),
    "affection": -(Zuneigung * 0.6),
}


def clamp(value, maximum=100.0):
    return max(0.0, min(float(maximum), float(value)))


def now_ts():
    return datetime.now(timezone.utc).timestamp()


def _finish_sleep(state):
    """Beendet den Schlaf und bestimmt Blue's Stimmung anhand der Schlafdauer."""

    sleep_duration = float(state.get("sleep_accumulated", 0.0))

    state["sleeping"] = 0
    state["last_sleep_seconds"] = sleep_duration
    state["sleep_accumulated"] = 0.0

    if sleep_duration >= 6 * 3600:
        state["mood"] = "happy"
    elif sleep_duration < 2 * 3600:
        state["mood"] = "grumpy"
    else:
        state["mood"] = "sleepy"


def _start_sleep(state):
    """Blue schläft automatisch ein."""

    state["sleeping"] = 1
    state["sleep_accumulated"] = 0.0
    state["sleep_started"] = state["last_update"]
    state["mood"] = "tired"


# Provisorische Werte für die neuen Mechaniken; können später zentral balanciert werden.
BOND_GAIN_PER_MIN = 1.0 / 60.0  # +1 Prozent pro Stunde
BOND_LOSS_PER_MIN = 0.5 / 60.0  # -0,5 Prozent pro Stunde
BOND_NEED_THRESHOLD = 10.0
AUTOCLEAN_BASE_CHANCE_PER_MIN = 0.001
AUTOCLEAN_BOND_CHANCE_PER_MIN = 0.004
AUTOCLEAN_AMOUNT_MIN = 2.0
AUTOCLEAN_AMOUNT_MAX = 5.0

# Passiver Schmutz durch den normalen Alltag (0,1 pro Stunde).
DIRT_PER_HOUR = 1.39
DIRT_PER_MIN = DIRT_PER_HOUR / 60.0
ROBOT_CLEANING_PER_HOUR = {"saug_o_matic": 1.2, "saug_o_dragon_2000": 2.0}


def _robot_cleaning_rate_per_min():
    """Return the strongest owned robot's passive cleaning rate per minute."""
    try:
        from app.database.database import get_connection
        with get_connection() as conn:
            owned = {row[0] for row in conn.execute("SELECT upgrade_id FROM pet_upgrades").fetchall()}
        rate_per_hour = max((ROBOT_CLEANING_PER_HOUR[item] for item in owned if item in ROBOT_CLEANING_PER_HOUR), default=0.0)
        return rate_per_hour / 60.0
    except Exception:
        return 0.0


def _apply_minutes(state, minutes, robot_rate=None):
    """Verändert Bedürfnisse und lässt durch den normalen Alltag langsam Schmutz entstehen."""

    # Drachi wird im Laufe seines normalen Lebens langsam schmutziger, unabhängig
    # davon, ob er wach ist oder schläft. Überfütterung und Aktivitäten kommen
    # weiterhin als zusätzliche Schmutzquellen hinzu.
    state["dirt"] = clamp(state.get("dirt", 0.0) + DIRT_PER_MIN * minutes)
    if robot_rate is None:
        robot_rate = _robot_cleaning_rate_per_min()
    if robot_rate > 0:
        state["dirt"] = clamp(state["dirt"] - robot_rate * minutes)

    rates = SLEEP_PER_MIN if state["sleeping"] else AWAKE_PER_MIN
    hunger_drain = max(0.0, -rates["hunger"] * minutes)
    bowl = max(0.0, float(state.get("food_bowl", 0.0)))
    if bowl > 0 and hunger_drain > 0:
        consumed = min(bowl, hunger_drain)
        state["food_bowl"] = clamp(bowl - consumed, state.get("max_food_bowl", 100.0))
        hunger_drain -= consumed
    if hunger_drain > 0:
        state["hunger"] = clamp(state["hunger"] - hunger_drain, state.get("max_hunger", 100.0))

    for key in ("energy", "fun", "affection"):
        state[key] = clamp(state[key] + rates[key] * minutes, state.get(f"max_{key}", 100.0))

    # Verbundenheit entsteht ausschließlich durch langfristige Versorgung.
    # Alle vier Bedürfnisse müssen mindestens 10 % betragen.
    needs = [state["hunger"], state["energy"], state["fun"], state["affection"]]
    if all(value >= BOND_NEED_THRESHOLD for value in needs):
        state["bond"] = clamp(state.get("bond", 0.0) + BOND_GAIN_PER_MIN * minutes)
    else:
        state["bond"] = clamp(state.get("bond", 0.0) - BOND_LOSS_PER_MIN * minutes)

    # Selbstständiges Aufräumen: Chance steigt mit Verbundenheit.
    # Prüfung pro simulierter Minute hält das Verhalten auch offline nachvollziehbar.
    chance = AUTOCLEAN_BASE_CHANCE_PER_MIN + (state.get("bond", 0.0) / 100.0) * AUTOCLEAN_BOND_CHANCE_PER_MIN
    if state.get("dirt", 0.0) > 0 and random.random() < chance * minutes:
        state["dirt"] = clamp(state["dirt"] - random.uniform(AUTOCLEAN_AMOUNT_MIN, AUTOCLEAN_AMOUNT_MAX))

    # Automatisches Aufwachen bei voller Energie
    if state["sleeping"] and state["energy"] >= state.get("max_energy", 100.0):
        _finish_sleep(state)

    # Automatisches Einschlafen bei nahezu leerer Energie
    elif not state["sleeping"] and state["energy"] <= 1:
        state["energy"] = 1.0
        _start_sleep(state)


def advance_state(state, current=None):
    """
    Simuliert vergangene Zeit.

    Blue lebt auch dann weiter, wenn der Browser geschlossen ist.
    Schlafen und Aufwachen werden während der Simulation berücksichtigt.
    """

    current = current or now_ts()

    previous = float(state.get("last_update", current))
    elapsed = max(0.0, current - previous)

    remaining = elapsed
    robot_rate = _robot_cleaning_rate_per_min()

    # Simulation in maximal 60-Sekunden-Schritten.
    # Dadurch werden Schlaf- und Wachphasen auch offline berücksichtigt.
    while remaining > 0:
        seconds = min(60.0, remaining)
        minutes = seconds / 60.0

        # Schlafdauer nur während des tatsächlichen Schlafens zählen
        if state["sleeping"]:
            state["sleep_accumulated"] = (
                float(state.get("sleep_accumulated", 0.0)) + seconds
            )

        _apply_minutes(state, minutes, robot_rate)

        remaining -= seconds
        state["last_update"] += seconds

    state["last_update"] = current

    save_state(state)

    return state


def get_live_state():
    """Lädt Blue und berechnet alle Veränderungen seit dem letzten Besuch."""

    return advance_state(read_state())


def perform_action(action):
    """Führt eine Spieleraktion aus und speichert Blue's Zustand."""

    state = get_live_state()

    # Schlafen / Aufwecken
    if action == "sleep":

        if state["sleeping"]:
            _finish_sleep(state)

            message = (
                f"{state['pet_name']} ist wieder wach. ☀️"
                if state["mood"] != "grumpy"
                else f"{state['pet_name']} ist wach, aber noch ziemlich mürrisch. 😴"
            )

        else:
            state["sleeping"] = 1
            state["sleep_accumulated"] = 0.0
            state["sleep_started"] = state["last_update"]
            state["mood"] = "sleeping"

            message = f"Gute Nacht, {state['pet_name']}. 🌙"

    # Während des Schlafens sind andere Aktionen nicht möglich
    elif state["sleeping"]:
        return {
            "ok": False,
            "message": f"{state['pet_name']} schläft gerade. Weck ihn zuerst auf. 🌙",
            "state": state,
        }

    # Füttern ist ab Phase 1 nur noch über gekaufte Items möglich.
    elif action == "feed":
        return {
            "ok": False,
            "message": "Füttern geht jetzt mit Leckerlies aus dem Shop. 🛒",
            "state": state,
        }

    # Streicheln
    elif action == "pet":
        state["affection"] = clamp(state["affection"] + 12, state.get("max_affection", 100.0))
        state["mood"] = "happy"

        message = "Hehe, das kitzelt! Ich mag das. 💙"

    else:
        return {
            "ok": False,
            "message": "Diese Aktion kenne ich nicht.",
            "state": state,
        }

    state["last_update"] = now_ts()

    save_state(state)

    return {
        "ok": True,
        "message": message,
        "state": state,
    }
