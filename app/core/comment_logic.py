from datetime import datetime, timezone
import random
from app.database.database import get_connection, read_state

MOODS = ["frech", "freudig", "ueberheblich", "albern", "liebevoll", "wuetend"]

# Event-specific mood pools keep reactions coherent without making the comment
# library itself complicated.
EVENT_MOODS = {
    "bubble_gold_spawn": ["freudig", "albern"],
    "gold_caught": ["freudig", "ueberheblich", "albern"],
    "gold_missed": ["wuetend", "albern", "frech"],
    "bubble_clicked": ["freudig", "albern", "ueberheblich"],
    "bubble_missed": ["frech", "albern", "wuetend"],
    "memory_pair_found": ["freudig", "albern", "ueberheblich"],
    "memory_mistake": ["frech", "albern", "wuetend"],
    "game_success": ["freudig", "liebevoll", "ueberheblich"],
    "game_perfect": ["freudig", "liebevoll", "ueberheblich"],
    "game_fail": ["frech", "albern", "wuetend"],
    "game_close": ["frech", "albern", "wuetend"],
    "game_start": ["freudig", "albern", "liebevoll"],
}

# These events are game-specific. Their comments are never queried in the other game.
GAME_EVENTS = {
    "bubble_gold_spawn", "gold_caught", "gold_missed", "bubble_clicked", "bubble_missed",
    "memory_pair_found", "memory_mistake",
}

def choose_mood(event: str, state: dict) -> str:
    if event in EVENT_MOODS:
        return random.choice(EVENT_MOODS[event])
    if state.get("fun", 50) >= 80:
        return random.choice(["freudig", "albern"])
    if state.get("fun", 50) <= 25 or state.get("hunger", 50) <= 20:
        return random.choice(["frech", "wuetend"])
    if state.get("affection", 50) >= 85:
        return random.choice(["liebevoll", "freudig"])
    return random.choice(MOODS)

def get_comment(event: str):
    event = (event or "*")[:48]
    state = read_state()
    mood = choose_mood(event, state)
    now = datetime.now(timezone.utc).timestamp()
    with get_connection() as conn:
        # Strictly prefer event-specific comments. If none are available for the
        # chosen mood, try event-specific comments of any mood, then general (*).
        event_rows = conn.execute(
            "SELECT * FROM pet_comments WHERE enabled=1 AND event=? AND mood=?",
            (event, mood),
        ).fetchall()
        if not event_rows:
            event_rows = conn.execute(
                "SELECT * FROM pet_comments WHERE enabled=1 AND event=?", (event,)
            ).fetchall()
        rows = event_rows
        if not rows:
            rows = conn.execute(
                "SELECT * FROM pet_comments WHERE enabled=1 AND event='*' AND mood=?", (mood,)
            ).fetchall()
        if not rows:
            rows = conn.execute(
                "SELECT * FROM pet_comments WHERE enabled=1 AND event='*'",
            ).fetchall()
        recent = {r[0] for r in conn.execute(
            "SELECT comment_id FROM pet_comment_history ORDER BY id DESC LIMIT 12"
        )}
        fresh = [r for r in rows if r["id"] not in recent]
        if fresh:
            rows = fresh
        if not rows:
            return {"ok": False, "comment": "", "mood": mood, "event": event}
        weights = [max(1, int(r["weight"] or 1)) for r in rows]
        selected = random.choices(rows, weights=weights, k=1)[0]
        conn.execute("INSERT INTO pet_comment_history(comment_id,shown_at) VALUES(?,?)", (selected["id"], now))
        conn.execute("DELETE FROM pet_comment_history WHERE id NOT IN (SELECT id FROM pet_comment_history ORDER BY id DESC LIMIT 50)")
        conn.commit()
    return {"ok": True, "comment": selected["text"], "mood": selected["mood"], "event": event,
            "emotion_image": f"/static/images/emotions/emotion_{selected['mood']}.png"}
