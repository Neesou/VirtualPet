
"""Server-authoritative 4x4 memory game."""

import json
import random
import uuid
import time

from app.database.database import get_connection
from app.core.pet_logic import get_live_state, save_state
from app.core.minigame_rewards import reserve_daily_reward_slot


SYMBOLS = ["🍎", "🍪", "🍯", "🧶", "⚽", "⭐", "💎", "🌸"]

MAX_ERRORS = 10

PAIR_COINS, PAIR_FUN = 4, 2
PERFECT_BONUS_COINS, PERFECT_BONUS_FUN = 5, 5

# Spaßpunkte für jeden übrig gebliebenen Versuch
REMAINING_ATTEMPT_FUN = 1


def start_memory_game():
    deck = SYMBOLS * 2
    random.shuffle(deck)

    sid = uuid.uuid4().hex
    now = time.time()
    reward_status = reserve_daily_reward_slot()

    with get_connection() as conn:
        conn.execute(
            "DELETE FROM memory_games WHERE created_at < ?",
            (now - 86400,)
        )

        conn.execute(
            """
            INSERT INTO memory_games(
                session_id,
                deck_json,
                matched_json,
                revealed_json,
                errors,
                pairs_found,
                finished,
                created_at,
                reward_eligible
            )
            VALUES(?, ?, ?, ?, 0, 0, 0, ?, ?)
            """,
            (
                sid,
                json.dumps(deck),
                "[]",
                "[]",
                now,
                int(reward_status["reward_eligible"])
            )
        )
        conn.commit()

    return {
        "ok": True,
        "session_id": sid,
        "card_count": 16,
        "max_errors": MAX_ERRORS,
        **reward_status
    }


def flip_card(session_id, index):
    if not 0 <= index < 16:
        return {"ok": False, "message": "Ungültige Karte."}

    matched_reward = False
    error_reward = False
    perfect = False

    remaining_attempts = 0
    remaining_attempts_fun = 0

    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")

        row = conn.execute(
            "SELECT * FROM memory_games WHERE session_id=?",
            (session_id,)
        ).fetchone()

        if not row:
            conn.rollback()
            return {"ok": False, "message": "Spielrunde nicht gefunden."}

        if row["finished"]:
            conn.rollback()
            return {
                "ok": False,
                "message": "Diese Runde ist bereits beendet."
            }

        reward_eligible = bool(row["reward_eligible"])
        deck = json.loads(row["deck_json"])
        matched = set(json.loads(row["matched_json"]))
        revealed = json.loads(row["revealed_json"])

        if index in matched or index in revealed:
            conn.rollback()
            return {
                "ok": False,
                "message": "Diese Karte ist bereits aufgedeckt."
            }

        if len(revealed) >= 2:
            conn.rollback()
            return {
                "ok": False,
                "message": "Bitte warte auf die Auswertung."
            }

        revealed.append(index)
        symbol = deck[index]

        pairs = int(row["pairs_found"])
        errors = int(row["errors"])
        finished = False

        # Erste Karte wird aufgedeckt
        if len(revealed) == 1:
            conn.execute(
                "UPDATE memory_games SET revealed_json=? WHERE session_id=?",
                (json.dumps(revealed), session_id)
            )
            conn.commit()

            return {
                "ok": True,
                "symbol": symbol,
                "waiting": True,
                "matched": False,
                "pairs_found": pairs,
                "errors": errors
            }

        # Paar gefunden
        if deck[revealed[0]] == symbol:
            matched.update(revealed)
            pairs += 1
            matched_reward = True

            finished = pairs == 8
            perfect = finished and errors == 0

            # Bonus für übrig gebliebene Versuche
            if finished:
                remaining_attempts = max(0, MAX_ERRORS - errors)
                remaining_attempts_fun = (
                    remaining_attempts * REMAINING_ATTEMPT_FUN
                )

            # Drachentaler
            coins_reward = PAIR_COINS if reward_eligible else 0

            if perfect and reward_eligible:
                coins_reward += PERFECT_BONUS_COINS

            conn.execute(
                "UPDATE pet_state SET coins=coins+? WHERE id=1",
                (coins_reward,)
            )

            conn.execute(
                """
                UPDATE memory_games
                SET matched_json=?,
                    revealed_json='[]',
                    pairs_found=?,
                    finished=?
                WHERE session_id=?
                """,
                (
                    json.dumps(sorted(matched)),
                    pairs,
                    int(finished),
                    session_id
                )
            )
            conn.commit()

        # Kein Paar gefunden
        else:
            errors += 1
            finished = errors >= MAX_ERRORS
            error_reward = True

            conn.execute(
                """
                UPDATE memory_games
                SET revealed_json=?,
                    errors=?,
                    finished=?
                WHERE session_id=?
                """,
                (
                    json.dumps(revealed),
                    errors,
                    int(finished),
                    session_id
                )
            )
            conn.commit()

    # Spaß außerhalb der SQLite-Spieltransaktion anwenden
    if matched_reward or error_reward:
        state = get_live_state()

        # Spaß für gefundenes Paar
        if matched_reward:
            fun_reward = PAIR_FUN

            # Perfekt-Bonus
            if perfect:
                fun_reward += PERFECT_BONUS_FUN

            # Bonus für übrige Versuche (nur bei erfolgreichem Abschluss)
            fun_reward += remaining_attempts_fun

            state["fun"] = min(
                float(state.get("max_fun", 100.0)),
                float(state["fun"]) + fun_reward
            )

        # Fehler verursachen KEINEN Spaßabzug mehr

        # Bestehende Nebenwirkungen bleiben erhalten
        state["dirt"] = min(
            100.0,
            float(state.get("dirt", 0.0)) + 0.25
        )


        save_state(state)

    return {
        "ok": True,
        "symbol": symbol,
        "waiting": False,
        "matched": matched_reward,
        "pairs_found": pairs,
        "errors": errors,
        "finished": finished,
        "pair_coins": (PAIR_COINS if reward_eligible else 0) if matched_reward else 0,
        "reward_eligible": reward_eligible,
        "pair_fun": PAIR_FUN if matched_reward else 0,
        "bonus_coins": PERFECT_BONUS_COINS if (perfect and reward_eligible) else 0,
        "bonus_fun": PERFECT_BONUS_FUN if perfect else 0,
        "remaining_attempts": remaining_attempts,
        "remaining_attempts_fun": remaining_attempts_fun,
        "error_fun": 0
    }


def resolve_mismatch(session_id):
    """Clear the two temporarily revealed mismatching cards after the client display delay."""

    with get_connection() as conn:
        row = conn.execute(
            "SELECT revealed_json, finished FROM memory_games WHERE session_id=?",
            (session_id,)
        ).fetchone()

        if not row:
            return {
                "ok": False,
                "message": "Spielrunde nicht gefunden."
            }

        if row["finished"]:
            return {"ok": True}

        revealed = json.loads(row["revealed_json"])

        if len(revealed) == 2:
            conn.execute(
                "UPDATE memory_games SET revealed_json='[]' WHERE session_id=?",
                (session_id,)
            )
            conn.commit()

    return {"ok": True}
