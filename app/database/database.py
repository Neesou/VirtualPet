from pathlib import Path
import sqlite3
from datetime import datetime, timezone
from app.core.comment_seed import COMMENT_SEED

BASE_DIR = Path(__file__).resolve().parents[2]
DB_PATH = BASE_DIR / "data" / "pet.db"

DEFAULT_STATE = {
    "pet_name": "Blue", "hunger": 80.0, "energy": 80.0,
    "fun": 70.0, "affection": 60.0, "dirt": 0.0, "food_bowl": 0.0, "bond": 0.0, "sleeping": 0,
    "mood": "normal", "last_sleep_seconds": 0.0,
    "max_hunger": 100.0, "max_energy": 100.0, "max_fun": 100.0, "max_affection": 100.0, "max_food_bowl": 100.0,
    "last_update": datetime.now(timezone.utc).timestamp(),
}

def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1), pet_name TEXT NOT NULL,
        hunger REAL NOT NULL, energy REAL NOT NULL, fun REAL NOT NULL,
        affection REAL NOT NULL, sleeping INTEGER NOT NULL DEFAULT 0,
        mood TEXT NOT NULL DEFAULT 'normal', last_sleep_seconds REAL NOT NULL DEFAULT 0,
        sleep_accumulated REAL NOT NULL DEFAULT 0, sleep_started REAL NOT NULL DEFAULT 0,
        last_update REAL NOT NULL, coins INTEGER NOT NULL DEFAULT 100,
        dirt REAL NOT NULL DEFAULT 0, food_bowl REAL NOT NULL DEFAULT 0, bond REAL NOT NULL DEFAULT 0,
        max_hunger REAL NOT NULL DEFAULT 100, max_energy REAL NOT NULL DEFAULT 100,
        max_fun REAL NOT NULL DEFAULT 100, max_affection REAL NOT NULL DEFAULT 100,
        max_food_bowl REAL NOT NULL DEFAULT 100
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS cleaning_games (
        session_id TEXT PRIMARY KEY, started_at REAL NOT NULL, caught INTEGER NOT NULL DEFAULT 0,
        missed INTEGER NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0,
        score INTEGER, cleaned REAL
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS memory_games (
        session_id TEXT PRIMARY KEY, deck_json TEXT NOT NULL, matched_json TEXT NOT NULL,
        revealed_json TEXT NOT NULL, errors INTEGER NOT NULL DEFAULT 0,
        pairs_found INTEGER NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0,
        created_at REAL NOT NULL, reward_eligible INTEGER NOT NULL DEFAULT 1
    )""")
    # Shared daily allowance for regular minigames (cleaning is excluded).
    conn.execute("CREATE TABLE IF NOT EXISTS daily_minigame_rewards (reward_date TEXT PRIMARY KEY, plays INTEGER NOT NULL DEFAULT 0)")
    bubble_cols = {r[1] for r in conn.execute("PRAGMA table_info(bubble_games)")}
    if "reward_eligible" not in bubble_cols: conn.execute("ALTER TABLE bubble_games ADD COLUMN reward_eligible INTEGER NOT NULL DEFAULT 1")
    memory_cols = {r[1] for r in conn.execute("PRAGMA table_info(memory_games)")}
    if "reward_eligible" not in memory_cols: conn.execute("ALTER TABLE memory_games ADD COLUMN reward_eligible INTEGER NOT NULL DEFAULT 1")
    columns = {r[1] for r in conn.execute("PRAGMA table_info(pet_state)")}
    if "coins" not in columns:
        conn.execute("ALTER TABLE pet_state ADD COLUMN coins INTEGER NOT NULL DEFAULT 100")
    for column, definition in (("dirt", "REAL NOT NULL DEFAULT 0"), ("food_bowl", "REAL NOT NULL DEFAULT 0"), ("bond", "REAL NOT NULL DEFAULT 0"), ("max_hunger", "REAL NOT NULL DEFAULT 100"), ("max_energy", "REAL NOT NULL DEFAULT 100"), ("max_fun", "REAL NOT NULL DEFAULT 100"), ("max_affection", "REAL NOT NULL DEFAULT 100"), ("max_food_bowl", "REAL NOT NULL DEFAULT 100")):
        if column not in columns:
            conn.execute(f"ALTER TABLE pet_state ADD COLUMN {column} {definition}")
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_upgrades (upgrade_id TEXT PRIMARY KEY, purchased_at REAL NOT NULL)""")
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_inventory (
        item_id TEXT PRIMARY KEY, quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0)
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, item_id TEXT NOT NULL,
        quantity INTEGER NOT NULL, coins_spent INTEGER NOT NULL,
        created_at REAL NOT NULL
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT, event TEXT NOT NULL DEFAULT '*', mood TEXT NOT NULL,
        text TEXT NOT NULL UNIQUE, weight INTEGER NOT NULL DEFAULT 1,
        enabled INTEGER NOT NULL DEFAULT 1, created_at REAL NOT NULL
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS pet_comment_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT, comment_id INTEGER NOT NULL,
        shown_at REAL NOT NULL, FOREIGN KEY(comment_id) REFERENCES pet_comments(id)
    )""")
    # Seed the starter comment library only once; later additions are preserved.
    if conn.execute("SELECT COUNT(*) FROM pet_comments").fetchone()[0] == 0:
        seed_comments = [
            ("*", mood, quote, 1, 1, datetime.now(timezone.utc).timestamp())
            for mood, quotes in COMMENT_SEED.items() for quote in quotes
        ]
        conn.executemany("INSERT INTO pet_comments(event,mood,text,weight,enabled,created_at) VALUES(?,?,?,?,?,?)", seed_comments)

    # Reclassify the few existing starter comments that clearly belong to Bubble.
    bubble_reclassifications = {
        "Pssst. Ich glaube, die Blase war schneller als du.": "bubble_missed",
        "Wenn Blasen Gedanken wären, wäre ich jetzt sehr weise.": "bubble_clicked",
        "Ohhh, das glitzert!": "bubble_gold_spawn",
        "HEY! Das war meine Blase!": "bubble_missed",
    }
    for comment_text, event_name in bubble_reclassifications.items():
        conn.execute("UPDATE pet_comments SET event=? WHERE text=?", (event_name, comment_text))

    # Gold-bubble event comments are inserted idempotently; existing user edits remain.
    gold_comments = [
        ("bubble_gold_spawn", "freudig", "OH! OH! OH! Da glitzert was!"),
        ("bubble_gold_spawn", "freudig", "Eine goldene Blase! Die will ich haben!"),
        ("bubble_gold_spawn", "albern", "Hast du das gesehen?! GOLDDDDD!"),
        ("bubble_gold_spawn", "freudig", "Okay, jetzt wird's interessant!"),
        ("bubble_gold_spawn", "albern", "Die da! Die glitzernde! Nicht aus den Augen verlieren!"),
        ("gold_caught", "freudig", "JAAAA! Die gehört UNS!"),
        ("gold_caught", "ueberheblich", "HA! Gold geschnappt! Wir sind einfach genial!"),
        ("gold_caught", "freudig", "WOOHOO! Hast du gesehen, wie ich das gemacht habe?!"),
        ("gold_caught", "freudig", "GOLD! Ich wusste, dass wir das schaffen!"),
        ("gold_caught", "ueberheblich", "Gib's zu, du bist ein bisschen beeindruckt von mir."),
        ("gold_missed", "wuetend", "NEIN! NEEEIN! DAS GOLD!"),
        ("gold_missed", "wuetend", "Sie war direkt vor unserer Nase!"),
        ("gold_missed", "albern", "Ich möchte kurz mit niemandem darüber reden."),
        ("gold_missed", "albern", "…Wir tun einfach so, als wäre das nicht passiert."),
        ("gold_missed", "wuetend", "Ich hatte sie schon in meinen kleinen Drachenpfoten!"),
    ]
    created_at = datetime.now(timezone.utc).timestamp()
    conn.executemany(
        "INSERT OR IGNORE INTO pet_comments(event,mood,text,weight,enabled,created_at) VALUES(?,?,?,1,1,?)",
        [(event, mood, text, created_at) for event, mood, text in gold_comments],
    )

    conn.execute("""CREATE TABLE IF NOT EXISTS daily_rewards (
        reward_date TEXT PRIMARY KEY, daily_claimed INTEGER NOT NULL DEFAULT 0,
        care_coins INTEGER NOT NULL DEFAULT 0
    )""")
    conn.execute("""CREATE TABLE IF NOT EXISTS bubble_games (
        session_id TEXT PRIMARY KEY, started_at REAL NOT NULL, duration REAL NOT NULL,
        bubbles_json TEXT NOT NULL, caught_json TEXT NOT NULL DEFAULT '[]',
        finished INTEGER NOT NULL DEFAULT 0, reward_coins INTEGER NOT NULL DEFAULT 0, reward_eligible INTEGER NOT NULL DEFAULT 1
    )""")
    columns = {r[1] for r in conn.execute("PRAGMA table_info(pet_state)")}
    if "sleep_accumulated" not in columns: conn.execute("ALTER TABLE pet_state ADD COLUMN sleep_accumulated REAL NOT NULL DEFAULT 0")
    if "sleep_started" not in columns: conn.execute("ALTER TABLE pet_state ADD COLUMN sleep_started REAL NOT NULL DEFAULT 0")
    conn.execute("INSERT OR IGNORE INTO pet_state (id, pet_name, hunger, energy, fun, affection, sleeping, mood, last_sleep_seconds, sleep_accumulated, sleep_started, last_update, dirt, food_bowl, bond, max_hunger, max_energy, max_fun, max_affection, max_food_bowl) VALUES (1,?,?,?,?,?,?,?,?,?,?,?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (DEFAULT_STATE["pet_name"], DEFAULT_STATE["hunger"], DEFAULT_STATE["energy"], DEFAULT_STATE["fun"], DEFAULT_STATE["affection"], DEFAULT_STATE["sleeping"], DEFAULT_STATE["mood"], DEFAULT_STATE["last_sleep_seconds"], 0.0, 0.0, DEFAULT_STATE["last_update"], DEFAULT_STATE["dirt"], DEFAULT_STATE["food_bowl"], DEFAULT_STATE["bond"], DEFAULT_STATE["max_hunger"], DEFAULT_STATE["max_energy"], DEFAULT_STATE["max_fun"], DEFAULT_STATE["max_affection"], DEFAULT_STATE["max_food_bowl"]))
    conn.commit()
    return conn


def read_state():
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM pet_state WHERE id=1").fetchone()
        return dict(row)


def save_state(state):
    with get_connection() as conn:
        conn.execute("""UPDATE pet_state SET pet_name=?, hunger=?, energy=?, fun=?, affection=?, sleeping=?, mood=?, last_sleep_seconds=?, sleep_accumulated=?, sleep_started=?, last_update=?, dirt=?, food_bowl=?, bond=?, max_hunger=?, max_energy=?, max_fun=?, max_affection=?, max_food_bowl=? WHERE id=1""",
          (state["pet_name"], state["hunger"], state["energy"], state["fun"], state["affection"], int(state["sleeping"]), state["mood"], state["last_sleep_seconds"], state.get("sleep_accumulated", 0.0), state.get("sleep_started", 0.0), state["last_update"], state.get("dirt", 0.0), state.get("food_bowl", 0.0), state.get("bond", 0.0), state.get("max_hunger", 100.0), state.get("max_energy", 100.0), state.get("max_fun", 100.0), state.get("max_affection", 100.0), state.get("max_food_bowl", 100.0)))
        conn.commit()