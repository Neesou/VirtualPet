"""Shared daily DT allowance for regular minigames. Cleaning is excluded."""
from datetime import date
from app.database.database import get_connection

DAILY_REWARDED_GAMES = 5

def reserve_daily_reward_slot():
    day = date.today().isoformat()
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("INSERT OR IGNORE INTO daily_minigame_rewards(reward_date, plays) VALUES(?,0)", (day,))
        row = conn.execute("SELECT plays FROM daily_minigame_rewards WHERE reward_date=?", (day,)).fetchone()
        plays = int(row["plays"]) + 1
        eligible = plays <= DAILY_REWARDED_GAMES
        conn.execute("UPDATE daily_minigame_rewards SET plays=? WHERE reward_date=?", (plays, day))
        conn.commit()
    return {"reward_eligible": eligible, "daily_minigame_plays": plays, "daily_minigame_limit": DAILY_REWARDED_GAMES}
