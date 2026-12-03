"""Server-authoritative scoring for the 30-second cleaning minigame."""
from datetime import datetime, timezone
import uuid
from app.database.database import get_connection
from app.core.pet_logic import clamp, get_live_state
from app.database.database import save_state

GAME_DURATION = 30
MAX_CLEANING = 25


def start_cleaning_game():
    session_id = uuid.uuid4().hex
    now = datetime.now(timezone.utc).timestamp()
    with get_connection() as conn:
        conn.execute("INSERT INTO cleaning_games(session_id, started_at, caught, missed, finished) VALUES(?,?,0,0,0)", (session_id, now))
        conn.commit()
    return {"ok": True, "session_id": session_id, "duration": GAME_DURATION, "started_at": now}



def record_cleaning_event(session_id, outcome):
    if outcome not in {"caught", "missed"}:
        return {"ok": False, "message": "Ungültiges Ereignis."}
    now = datetime.now(timezone.utc).timestamp()
    with get_connection() as conn:
        row = conn.execute("SELECT started_at, finished FROM cleaning_games WHERE session_id=?", (session_id,)).fetchone()
        if not row:
            return {"ok": False, "message": "Spielrunde nicht gefunden."}
        if row["finished"]:
            return {"ok": False, "message": "Diese Spielrunde ist bereits beendet."}
        if now - float(row["started_at"]) > GAME_DURATION + 2:
            return {"ok": False, "message": "Die Spielzeit ist abgelaufen."}
        conn.execute(f"UPDATE cleaning_games SET {outcome}={outcome}+1 WHERE session_id=?", (session_id,))
        conn.commit()
        updated = conn.execute("SELECT caught, missed FROM cleaning_games WHERE session_id=?", (session_id,)).fetchone()
    return {"ok": True, "caught": int(updated["caught"]), "missed": int(updated["missed"]), "score": int(updated["caught"])}



def finish_cleaning_game(session_id):
    now = datetime.now(timezone.utc).timestamp()
    with get_connection() as conn:
        row = conn.execute("SELECT started_at, caught, missed, finished FROM cleaning_games WHERE session_id=?", (session_id,)).fetchone()
        if not row:
            return {"ok": False, "message": "Spielrunde nicht gefunden."}
        if row["finished"]:
            return {"ok": False, "message": "Diese Spielrunde wurde bereits ausgewertet."}
        elapsed = now - float(row["started_at"])
        if elapsed < GAME_DURATION - 1:
            return {"ok": False, "message": "Die 30 Sekunden sind noch nicht vorbei."}
        caught, missed = int(row["caught"]), int(row["missed"])
        score = caught  # Verpasster Müll gibt 0 Punkte und zieht nichts ab.
        cleaned = max(0, min(MAX_CLEANING, score))
        conn.execute("UPDATE cleaning_games SET finished=1, score=?, cleaned=? WHERE session_id=?", (score, cleaned, session_id))
        conn.commit()
    state = get_live_state()
    before = float(state.get("dirt", 0.0))
    cleaned_actual = min(before, float(cleaned))
    state["dirt"] = clamp(before - cleaned_actual)
    state["last_update"] = now
    save_state(state)
    state = get_live_state()
    return {"ok": True, "caught": caught, "missed": missed, "score": score, "cleaning": cleaned_actual, "state": state, "message": f"Du hast {caught} Müllteile entsorgt und {missed} verpasst. Punkte: {score}. {cleaned_actual:.0f}% Schmutz entfernt!"}
