"""Server-side shop, wallet and item-use logic for the Virtual Pet."""
from datetime import datetime, timezone
import sqlite3

from app.database.database import get_connection
from app.core.pet_logic import clamp, get_live_state

# Item-Katalog: Preise und Effekte können hier zentral angepasst werden.
# Verbrauchsitems landen im Inventar; Upgrades werden direkt beim Kauf dauerhaft angewendet.
SHOP_ITEMS = {
    # Standard consumables
    "apple": {"name": "Drachenapfel", "emoji": "🍎", "price": 20, "description": "Ein knackiger Apfel.", "effects": {"hunger": 20}, "category": "food"},
    "carrot": {"name": "Knackige Karotte", "emoji": "🥕", "price": 15, "description": "Knackig und ein bisschen spaßig.", "effects": {"hunger": 15, "fun": 5}, "category": "food"},
    "bread": {"name": "Drachenbrot", "emoji": "🍞", "price": 35, "description": "Macht ordentlich satt.", "effects": {"hunger": 35}, "category": "food"},
    "cookie": {"name": "Drachenkeks", "emoji": "🍪", "price": 10, "description": "Ein leckerer Keks macht satt und glücklich.", "effects": {"hunger": 20, "fun": 3}, "category": "food"},
    "honey": {"name": "Honigtöpfchen", "emoji": "🍯", "price": 15, "description": "Süßer Honig mit extra Kuschelbonus.", "effects": {"hunger": 15, "affection": 5}, "category": "food"},
    "cake": {"name": "Kuchen", "emoji": "🍰", "price": 100, "description": "Ein besonderer Leckerbissen für Drachi.", "effects": {"hunger": 80, "fun": 40, "affection": 20}, "category": "food"},
    "cocoa": {"name": "Kakao", "emoji": "☕", "price": 25, "description": "Eine warme Tasse zum Aufmuntern.", "effects": {"energy": 15}, "category": "consumable"},
    "energy_potion": {"name": "Energie-Trank", "emoji": "🧪", "price": 60, "description": "Gibt einen ordentlichen Energieschub.", "effects": {"energy": 35}, "category": "consumable"},
    "yarn": {"name": "Wollknäuel", "emoji": "🧶", "price": 10, "description": "Ein weiches Wollknäuel zum Spielen.", "effects": {"fun": 15}, "category": "toy"},
    "ball": {"name": "Drachenball", "emoji": "⚽", "price": 30, "description": "Ein Ball für eine Runde Drachenfußball.", "effects": {"fun": 20}, "category": "toy"},
    "feather": {"name": "Feder-Spielzeug", "emoji": "🪶", "price": 50, "description": "Eine Feder, die Drachi ordentlich beschäftigt.", "effects": {"fun": 30}, "category": "toy"},
    "puzzle": {"name": "Drachen-Puzzle", "emoji": "🧩", "price": 80, "description": "Ein kniffliges Puzzle für Drachi.", "effects": {"fun": 40}, "category": "toy"},
    "plush": {"name": "Plüschtier", "emoji": "🧸", "price": 35, "description": "Ein kuscheliger Freund.", "effects": {"fun": 15, "affection": 5}, "category": "toy"},
    "heart_candy": {"name": "Herzbonbon", "emoji": "💝", "price": 30, "description": "Eine süße kleine Aufmerksamkeit.", "effects": {"affection": 10, "fun": 5}, "category": "consumable"},
    "gift": {"name": "Kleines Geschenk", "emoji": "🎁", "price": 60, "description": "Ein Geschenk, das Drachi Freude macht.", "effects": {"affection": 20, "fun": 10}, "category": "consumable"},
    # Permanent cleaning robots (purchase once; passive room cleaning)
    "saug_o_matic": {"name": "Saug-O-Matic", "emoji": "🤖", "price": 750, "description": "Reinigt das Zimmer automatisch mit 1,2% Schmutz pro Stunde.", "upgrade": {}, "category": "upgrade"},
    "saug_o_dragon_2000": {"name": "Saug-O-Dragon 2000", "emoji": "🐉🤖", "price": 5000, "description": "Der Premium-Sauger: Reinigt automatisch 2% Schmutz pro Stunde.", "upgrade": {}, "category": "upgrade"},
    # Permanent upgrades (purchase once; effect applied immediately)
    "golden_apple_upgrade": {"name": "Goldener Apfel", "emoji": "🍏", "price": 250, "description": "Erhöht das Hunger-Maximum dauerhaft um 20.", "upgrade": {"max_hunger": 20}, "category": "upgrade"},
    "energy_crystal_upgrade": {"name": "Energiekristall", "emoji": "🔮", "price": 350, "description": "Erhöht das Energie-Maximum dauerhaft um 20.", "upgrade": {"max_energy": 20}, "category": "upgrade"},
    "magic_ball_upgrade": {"name": "Magischer Spielball", "emoji": "🌟", "price": 500, "description": "Erhöht das Spaß-Maximum dauerhaft um 50.", "upgrade": {"max_fun": 50}, "category": "upgrade"},
    "heart_crystal_upgrade": {"name": "Herz-Kristall", "emoji": "💎", "price": 500, "description": "Erhöht das Zuneigungs-Maximum dauerhaft um 20.", "upgrade": {"max_affection": 20}, "category": "upgrade"},
    "gold_bowl_upgrade": {"name": "Goldener Futternapf", "emoji": "🥣", "price": 1000, "description": "Erhöht die Futtertrog-Kapazität dauerhaft um 100.", "upgrade": {"max_food_bowl": 100}, "category": "upgrade"},
    "luxury_bed_upgrade": {"name": "Luxus-Drachenbett", "emoji": "🛏️", "price": 1000, "description": "Ein luxuriöses Bett. Erhöht das Energie-Maximum dauerhaft um 20.", "upgrade": {"max_energy": 20}, "category": "upgrade"},
    "toy_chest_upgrade": {"name": "Spielzeugkiste", "emoji": "🧸", "price": 750, "description": "Erhöht das Spaß-Maximum dauerhaft um 25.", "upgrade": {"max_fun": 25}, "category": "upgrade"},
}


STAT_LABELS = {"hunger": "Hunger", "fun": "Spaß", "affection": "Zuneigung", "energy": "Energie"}



def _inventory(conn):
    rows = conn.execute("SELECT item_id, quantity FROM pet_inventory ORDER BY item_id").fetchall()
    return {row["item_id"]: row["quantity"] for row in rows}



def get_shop_data():
    state = get_live_state()
    with get_connection() as conn:
        inventory = _inventory(conn)
    items = []
    with get_connection() as conn:
        purchased = {r[0] for r in conn.execute("SELECT upgrade_id FROM pet_upgrades").fetchall()}
    for item_id, item in SHOP_ITEMS.items():
        items.append({"id": item_id, **item, "quantity": inventory.get(item_id, 0), "purchased": item_id in purchased})
    return {"coins": int(state.get("coins", 100)), "currency": "DT", "items": items, "inventory": inventory}



def buy_item(item_id, quantity=1):
    if item_id not in SHOP_ITEMS:
        return {"ok": False, "message": "Dieses Item gibt es im Shop nicht."}
    if not isinstance(quantity, int) or quantity < 1 or quantity > 99:
        return {"ok": False, "message": "Ungültige Menge."}

    item = SHOP_ITEMS[item_id]
    if item.get("category") == "upgrade" and quantity != 1:
        return {"ok": False, "message": "Permanente Upgrades können nur einzeln gekauft werden."}
    total = item["price"] * quantity
    now = datetime.now(timezone.utc).timestamp()

    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT coins FROM pet_state WHERE id=1").fetchone()
        coins = int(row["coins"] if row else 0)
        if coins < total:
            conn.rollback()
            return {"ok": False, "message": "Du hast nicht genug Drachentaler."}
        if item.get("category") == "upgrade":
            already = conn.execute("SELECT 1 FROM pet_upgrades WHERE upgrade_id=?", (item_id,)).fetchone()
            if already:
                conn.rollback()
                return {"ok": False, "message": "Dieses Upgrade besitzt du bereits."}
            conn.execute("UPDATE pet_state SET coins=coins-? WHERE id=1", (total,))
            for field, amount in item["upgrade"].items():
                conn.execute(f"UPDATE pet_state SET {field}={field}+? WHERE id=1", (amount,))
            conn.execute("INSERT INTO pet_upgrades(upgrade_id, purchased_at) VALUES(?,?)", (item_id, now))
        else:
            conn.execute("UPDATE pet_state SET coins=coins-? WHERE id=1", (total,))
            conn.execute("INSERT INTO pet_inventory(item_id, quantity) VALUES(?, ?) ON CONFLICT(item_id) DO UPDATE SET quantity=quantity+excluded.quantity", (item_id, quantity))
        conn.execute("INSERT INTO pet_transactions(item_id, quantity, coins_spent, created_at) VALUES(?,?,?,?)", (item_id, quantity, total, now))
        conn.commit()

    return {"ok": True, "message": f"{item['name']} gekauft!" if item.get("category") == "upgrade" else f"{quantity}× {item['name']} gekauft!", "shop": get_shop_data()}



def use_item(item_id):
    if item_id not in SHOP_ITEMS:
        return {"ok": False, "message": "Dieses Item ist unbekannt."}

    item = SHOP_ITEMS[item_id]
    state = get_live_state()
    if state.get("sleeping"):
        return {"ok": False, "message": f"{state['pet_name']} schläft gerade. 🌙", "state": state}

    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT quantity FROM pet_inventory WHERE item_id=?", (item_id,)).fetchone()
        if not row or row["quantity"] <= 0:
            conn.rollback()
            return {"ok": False, "message": "Du hast dieses Item nicht im Inventar."}
        conn.execute("UPDATE pet_inventory SET quantity=quantity-1 WHERE item_id=?", (item_id,))
        conn.commit()

    overflow_to_bowl = 0.0
    spoiled_overflow = 0.0
    applied_effects = {}
    for stat, change in item["effects"].items():
        if stat == "hunger" and item.get("category") == "food":
            current_hunger = clamp(state["hunger"], state.get("max_hunger", 100.0))
            hunger_added = min(float(change), max(0.0, float(state.get("max_hunger", 100.0)) - current_hunger))
            state["hunger"] = max(0.0, min(float(state.get("max_hunger", 100.0)), current_hunger + hunger_added))
            excess = max(0.0, float(change) - hunger_added)
            bowl_space = max(0.0, float(state.get("max_food_bowl", 100.0)) - float(state.get("food_bowl", 0.0)))
            overflow_to_bowl = min(excess, bowl_space)
            state["food_bowl"] = max(0.0, min(float(state.get("max_food_bowl", 100.0)), float(state.get("food_bowl", 0.0)) + overflow_to_bowl))
            spoiled_overflow = max(0.0, excess - overflow_to_bowl)
            applied_effects[stat] = hunger_added
        else:
            state[stat] = max(0.0, min(float(state.get(f"max_{stat}", 100.0)), float(state[stat]) + change))
            applied_effects[stat] = change

    # Futter, das weder Hunger auffüllen noch in den begrenzten Napf passt,
    # verursacht Zimmer-Schmutz statt einfach zu verschwinden.
    if spoiled_overflow > 0:
        state["dirt"] = clamp(float(state.get("dirt", 0.0)) + spoiled_overflow)
    state["mood"] = "happy"
    state["last_update"] = datetime.now(timezone.utc).timestamp()

    from app.database.database import save_state
    save_state(state)
    effect_text = ", ".join(f"{STAT_LABELS[k]} {v:+.0f}" for k, v in applied_effects.items() if k in STAT_LABELS and v)
    message = f"{state['pet_name']} hat {item['name']} benutzt!"
    if effect_text:
        message += f" {effect_text}"
    if overflow_to_bowl:
        message += f" 🥣 +{overflow_to_bowl:.0f} Futter im Trog."
    if spoiled_overflow:
        message += f" 🧹 {spoiled_overflow:.0f} Futterreste haben Schmutz verursacht."
    care_reward = 0
    if item.get("category") == "food":
        from app.core.rewards_logic import award_care_reward
        care_reward = award_care_reward()
        if care_reward:
            message += f" +{care_reward} DT Pflegebonus 💙"
    state = get_live_state()
    return {"ok": True, "message": message, "state": state, "shop": get_shop_data()}


def rename_pet(new_name):
    name = str(new_name or "").strip()
    if not name:
        return {"ok": False, "message": "Der Name darf nicht leer sein."}
    if len(name) > 20:
        return {"ok": False, "message": "Der Name darf maximal 20 Zeichen lang sein."}
    with get_connection() as conn:
        conn.execute("UPDATE pet_state SET pet_name=? WHERE id=1", (name,))
        conn.commit()
    return {"ok": True, "message": f"Dein Drache heißt jetzt {name}!", "state": get_live_state()}
