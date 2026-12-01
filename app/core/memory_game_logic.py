"""Server-authoritative 4x4 memory game."""
import json, random, uuid, time
from app.database.database import get_connection
from app.core.pet_logic import get_live_state, save_state
SYMBOLS = ["🍎", "🍪", "🍯", "🧶", "⚽", "⭐", "💎", "🌸"]
MAX_ERRORS = 6
PAIR_COINS, PAIR_FUN = 4, 2
PERFECT_BONUS_COINS, PERFECT_BONUS_FUN = 5, 5

def start_memory_game():
    deck = SYMBOLS * 2; random.shuffle(deck); sid = uuid.uuid4().hex; now = time.time()
    with get_connection() as conn:
        conn.execute("DELETE FROM memory_games WHERE created_at < ?", (now-86400,))
        conn.execute("INSERT INTO memory_games(session_id,deck_json,matched_json,revealed_json,errors,pairs_found,finished,created_at) VALUES(?,?,?, ?,0,0,0,?)", (sid,json.dumps(deck),"[]","[]",now)); conn.commit()
    return {"ok":True,"session_id":sid,"card_count":16,"max_errors":MAX_ERRORS}

def flip_card(session_id,index):
    if not 0 <= index < 16: return {"ok":False,"message":"Ungültige Karte."}
    matched_reward = False; error_reward = False; perfect = False
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row=conn.execute("SELECT * FROM memory_games WHERE session_id=?",(session_id,)).fetchone()
        if not row: conn.rollback(); return {"ok":False,"message":"Spielrunde nicht gefunden."}
        if row["finished"]: conn.rollback(); return {"ok":False,"message":"Diese Runde ist bereits beendet."}
        deck=json.loads(row["deck_json"]); matched=set(json.loads(row["matched_json"])); revealed=json.loads(row["revealed_json"])
        if index in matched or index in revealed: conn.rollback(); return {"ok":False,"message":"Diese Karte ist bereits aufgedeckt."}
        if len(revealed)>=2: conn.rollback(); return {"ok":False,"message":"Bitte warte auf die Auswertung."}
        revealed.append(index); symbol=deck[index]; pairs=int(row["pairs_found"]); errors=int(row["errors"]); finished=False
        if len(revealed)==1:
            conn.execute("UPDATE memory_games SET revealed_json=? WHERE session_id=?",(json.dumps(revealed),session_id)); conn.commit()
            return {"ok":True,"symbol":symbol,"waiting":True,"matched":False,"pairs_found":pairs,"errors":errors}
        if deck[revealed[0]]==symbol:
            matched.update(revealed); pairs+=1; matched_reward=True; finished=(pairs==8); perfect=finished and errors==0
            conn.execute("UPDATE pet_state SET coins=coins+? WHERE id=1",(PAIR_COINS+(PERFECT_BONUS_COINS if perfect else 0),))
            conn.execute("UPDATE memory_games SET matched_json=?,revealed_json='[]',pairs_found=?,finished=? WHERE session_id=?",(json.dumps(sorted(matched)),pairs,int(finished),session_id)); conn.commit()
        else:
            errors+=1; finished=errors>=MAX_ERRORS; error_reward=True
            conn.execute("UPDATE memory_games SET revealed_json=?,errors=?,finished=? WHERE session_id=?",(json.dumps(revealed),errors,int(finished),session_id)); conn.commit()
    # Apply fun outside the SQLite game transaction.
    if matched_reward or error_reward:
        state=get_live_state()
        if matched_reward: state["fun"]=min(float(state.get("max_fun", 100.0)), float(state["fun"])+PAIR_FUN+(PERFECT_BONUS_FUN if perfect else 0))
        if error_reward: state["fun"]=max(0,float(state["fun"])-1)
        state["dirt"]=min(100.0,float(state.get("dirt",0.0))+0.25)
        state["bond"]=min(100.0,float(state.get("bond",0.0))+0.1)
        save_state(state)
    return {"ok":True,"symbol":symbol,"waiting":False,"matched":matched_reward,"pairs_found":pairs,"errors":errors,"finished":finished,"pair_coins":PAIR_COINS if matched_reward else 0,"pair_fun":PAIR_FUN if matched_reward else 0,"bonus_coins":PERFECT_BONUS_COINS if perfect else 0,"bonus_fun":PERFECT_BONUS_FUN if perfect else 0,"error_fun":-1 if error_reward else 0}


def resolve_mismatch(session_id):
    """Clear the two temporarily revealed mismatching cards after the client display delay."""
    with get_connection() as conn:
        row = conn.execute("SELECT revealed_json, finished FROM memory_games WHERE session_id=?", (session_id,)).fetchone()
        if not row:
            return {"ok": False, "message": "Spielrunde nicht gefunden."}
        if row["finished"]:
            return {"ok": True}
        revealed = json.loads(row["revealed_json"])
        if len(revealed) == 2:
            conn.execute("UPDATE memory_games SET revealed_json='[]' WHERE session_id=?", (session_id,))
            conn.commit()
    return {"ok": True}
