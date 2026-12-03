"""Server-authoritative bubble catching game and rewards."""
import json, random, time, uuid
from app.database.database import get_connection
from app.core.minigame_rewards import reserve_daily_reward_slot

GAME_DURATION = 35.0
NORMAL_BUBBLES = 20
BUBBLE_LIFETIME = 5.2

def start_game():
    now = time.time()
    sid = uuid.uuid4().hex
    reward_status = reserve_daily_reward_slot()
    total_gold = random.randint(2, 4)
    bubbles = []
    for i in range(NORMAL_BUBBLES):
        bubbles.append({"id": uuid.uuid4().hex, "gold": False, "spawn": round(0.5+i*1.48, 2),
                       "x": random.randint(8, 92), "size": random.randint(42, 64)})
    # Gold bubbles are interspersed, with their own +5 DT reward.
    for i in range(total_gold):
        bubbles.append({"id": uuid.uuid4().hex, "gold": True, "spawn": round(random.uniform(2, GAME_DURATION-6), 2),
                       "x": random.randint(10, 90), "size": random.randint(40, 58)})
    bubbles.sort(key=lambda b: b["spawn"])
    with get_connection() as conn:
        # Keep the game-session table from growing indefinitely.
        conn.execute("DELETE FROM bubble_games WHERE started_at < ?", (now - 7 * 86400,))
        conn.execute("INSERT INTO bubble_games(session_id, started_at, duration, bubbles_json, caught_json, reward_eligible) VALUES(?,?,?,?,?,?)",
                    (sid, now, GAME_DURATION, json.dumps(bubbles), "[]", int(reward_status["reward_eligible"])))
        conn.commit()
    return {"ok": True, "session_id": sid, "duration": GAME_DURATION, "bubbles": bubbles,
            "normal_total": NORMAL_BUBBLES, "bubble_lifetime": BUBBLE_LIFETIME, "started_at": now, **reward_status}

def catch_bubble(session_id, bubble_id):
    now = time.time()
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM bubble_games WHERE session_id=?", (session_id,)).fetchone()
        if not row:
            conn.rollback(); return {"ok": False, "message": "Spielrunde nicht gefunden."}
        if row["finished"]:
            conn.rollback(); return {"ok": False, "message": "Diese Spielrunde ist bereits beendet."}
        elapsed = now-row["started_at"]
        bubbles = json.loads(row["bubbles_json"]); caught = json.loads(row["caught_json"])
        bubble = next((b for b in bubbles if b["id"] == bubble_id), None)
        if not bubble:
            conn.rollback(); return {"ok": False, "message": "Unbekannte Blase."}
        if bubble_id in caught:
            conn.rollback(); return {"ok": False, "message": "Blase bereits gewertet."}
        if elapsed < bubble["spawn"] or elapsed > bubble["spawn"]+BUBBLE_LIFETIME:
            conn.rollback(); return {"ok": False, "message": "Blase ist gerade nicht fangbar."}
        caught.append(bubble_id)
        conn.execute("UPDATE bubble_games SET caught_json=? WHERE session_id=?", (json.dumps(caught), session_id))
        conn.commit()
    return {"ok": True, "gold": bool(bubble["gold"])}

def finish_game(session_id):
    now = time.time()
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM bubble_games WHERE session_id=?", (session_id,)).fetchone()
        if not row:
            conn.rollback(); return {"ok": False, "message": "Spielrunde nicht gefunden."}
        if row["finished"]:
            conn.rollback(); return {"ok": False, "message": "Diese Runde wurde bereits abgerechnet."}
        if now < row["started_at"]+row["duration"]:
            conn.rollback(); return {"ok": False, "message": "Die Spielrunde läuft noch."}
        bubbles = json.loads(row["bubbles_json"]); caught = set(json.loads(row["caught_json"]))
        normal_ids = {b["id"] for b in bubbles if not b["gold"]}
        gold_ids = {b["id"] for b in bubbles if b["gold"]}
        normal_caught = len(normal_ids & caught); gold_caught = len(gold_ids & caught)
        percent = int(round(100*normal_caught/NORMAL_BUBBLES))
        base_reward = int(20*normal_caught/NORMAL_BUBBLES)
        total_reward = (base_reward + gold_caught*5) if row["reward_eligible"] else 0
        fun_reward = 1 if percent < 20 else 3 if percent < 40 else 5 if percent < 60 else 8 if percent < 80 else 12 if percent < 100 else 15
        fun_reward += min(4, gold_caught)
        conn.execute("UPDATE pet_state SET coins=coins+?, fun=min(max_fun, max(0.0, fun+?)), dirt=min(100.0, max(0.0, dirt+2.0)) WHERE id=1", (total_reward, fun_reward))
        conn.execute("UPDATE bubble_games SET finished=1, reward_coins=? WHERE session_id=?", (total_reward, session_id))
        conn.commit()
        wallet = conn.execute("SELECT coins FROM pet_state WHERE id=1").fetchone()["coins"]
    return {"ok": True, "message": (f"Runde beendet! {base_reward} DT + {gold_caught*5} DT Goldbonus" if row["reward_eligible"] else "Runde beendet! Heute gibt es keine DT mehr, aber du erhältst weiterhin Spaß!"),
            "normal_caught": normal_caught, "normal_total": NORMAL_BUBBLES, "percent": percent,
            "gold_caught": gold_caught, "gold_total": len(gold_ids), "base_reward": base_reward,
            "gold_reward": (gold_caught*5) if row["reward_eligible"] else 0, "total_reward": total_reward, "reward_eligible": bool(row["reward_eligible"]), "fun_reward": fun_reward, "coins": int(wallet)}
