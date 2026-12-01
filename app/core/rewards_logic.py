"""Daily bonus and capped care rewards."""
from datetime import date
from app.database.database import get_connection

DAILY_BONUS = 20
CARE_REWARD = 2
CARE_DAILY_CAP = 10

def today_key():
    return date.today().isoformat()

def _ensure_day(conn, day):
    conn.execute("INSERT OR IGNORE INTO daily_rewards(reward_date, daily_claimed, care_coins) VALUES(?,0,0)", (day,))


def get_reward_status():
    day = today_key()
    with get_connection() as conn:
        _ensure_day(conn, day)
        row = conn.execute("SELECT daily_claimed, care_coins FROM daily_rewards WHERE reward_date=?", (day,)).fetchone()
        coins = conn.execute("SELECT coins FROM pet_state WHERE id=1").fetchone()["coins"]
        conn.commit()
    return {"coins": int(coins), "daily_claimed": bool(row["daily_claimed"]),
            "daily_bonus": DAILY_BONUS, "care_coins": int(row["care_coins"]),
            "care_remaining": max(0, CARE_DAILY_CAP-int(row["care_coins"])),
            "care_cap": CARE_DAILY_CAP}

def claim_daily_bonus():
    day = today_key()
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        _ensure_day(conn, day)
        row = conn.execute("SELECT daily_claimed FROM daily_rewards WHERE reward_date=?", (day,)).fetchone()
        if row["daily_claimed"]:
            conn.rollback()
            return {"ok": False, "message": "Dein Tagesbonus wurde heute bereits abgeholt."}
        conn.execute("UPDATE daily_rewards SET daily_claimed=1 WHERE reward_date=?", (day,))
        conn.execute("UPDATE pet_state SET coins=coins+? WHERE id=1", (DAILY_BONUS,))
        conn.commit()
    return {"ok": True, "message": f"Tagesbonus abgeholt: +{DAILY_BONUS} DT 🎁", "status": get_reward_status()}

def award_care_reward():
    day = today_key()
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        _ensure_day(conn, day)
        row = conn.execute("SELECT care_coins FROM daily_rewards WHERE reward_date=?", (day,)).fetchone()
        current = int(row["care_coins"])
        reward = min(CARE_REWARD, CARE_DAILY_CAP-current)
        if reward <= 0:
            conn.commit()
            return 0
        conn.execute("UPDATE daily_rewards SET care_coins=care_coins+? WHERE reward_date=?", (reward, day))
        conn.execute("UPDATE pet_state SET coins=coins+? WHERE id=1", (reward,))
        conn.commit()
    return reward
