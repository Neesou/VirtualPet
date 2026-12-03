from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.core.pet_logic import get_live_state, perform_action
from app.core.shop_logic import get_shop_data, buy_item, use_item, rename_pet
from app.core.rewards_logic import get_reward_status, claim_daily_bonus, award_care_reward
from app.core.bubble_game_logic import start_game, catch_bubble, finish_game
from app.core.memory_game_logic import start_memory_game, flip_card, resolve_mismatch
from app.core.cleaning_game_logic import start_cleaning_game, record_cleaning_event, finish_cleaning_game
from app.core.comment_logic import get_comment
from app.database.database import read_state, save_state

router = APIRouter()


class RenameRequest(BaseModel):
    name: str = Field(min_length=1, max_length=20)


class BuyRequest(BaseModel):
    quantity: int = Field(default=1, ge=1, le=99)


class BubbleCatchRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    bubble_id: str = Field(min_length=1, max_length=64)


class BubbleFinishRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)

class CleaningEventRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    outcome: str = Field(pattern="^(caught|missed)$")

class CleaningFinishRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)


class MemoryFlipRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    index: int = Field(ge=0, le=15)

class MemoryResolveRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)



@router.get("/api/pet/state")
def pet_state():
    return get_live_state()



@router.post("/api/pet/action/{action_name}")
def pet_action(action_name: str):
    result = perform_action(action_name)
    if result.get("ok") and action_name == "pet":
        reward = award_care_reward()
        if reward:
            result["message"] += f" +{reward} DT Pflegebonus 💙"
        result["state"] = get_live_state()
    return result



@router.get("/api/shop")
def shop_state():
    return get_shop_data()



@router.post("/api/shop/buy/{item_id}")
def shop_buy(item_id: str, request: BuyRequest):
    return buy_item(item_id, request.quantity)



@router.post("/api/inventory/use/{item_id}")
def inventory_use(item_id: str):
    return use_item(item_id)



@router.post("/api/pet/name")
def pet_rename(request: RenameRequest):
    return rename_pet(request.name)


@router.get("/api/rewards/status")
def rewards_status():
    return get_reward_status()


@router.post("/api/rewards/daily")
def rewards_daily_claim():
    return claim_daily_bonus()


@router.post("/api/minigame/bubbles/start")
def bubbles_start():
    return start_game()


@router.post("/api/minigame/bubbles/catch")
def bubbles_catch(request: BubbleCatchRequest):
    return catch_bubble(request.session_id, request.bubble_id)


@router.post("/api/minigame/bubbles/finish")
def bubbles_finish(request: BubbleFinishRequest):
    return finish_game(request.session_id)


@router.post("/api/minigame/memory/start")
def memory_start():
    return start_memory_game()

@router.post("/api/minigame/memory/flip")
def memory_flip(request: MemoryFlipRequest):
    return flip_card(request.session_id, request.index)


@router.post("/api/minigame/memory/resolve")
def memory_resolve(request: MemoryResolveRequest):
    return resolve_mismatch(request.session_id)


@router.post("/api/minigame/cleaning/start")
def cleaning_start():
    return start_cleaning_game()



@router.post("/api/minigame/cleaning/event")
def cleaning_event(request: CleaningEventRequest):
    return record_cleaning_event(request.session_id, request.outcome)



@router.post("/api/minigame/cleaning/finish")
def cleaning_finish(request: CleaningFinishRequest):
    return finish_cleaning_game(request.session_id)



@router.get("/api/pet/comment/{event}")
def pet_comment(event: str):
    return get_comment(event[:48])


class DebugStateRequest(BaseModel):
    pet_name: str = Field(default="Blue", min_length=1, max_length=20)
    hunger: float = Field(ge=0, le=1000)
    energy: float = Field(ge=0, le=1000)
    fun: float = Field(ge=0, le=1000)
    affection: float = Field(ge=0, le=1000)
    bond: float = Field(ge=0, le=100)
    dirt: float = Field(ge=0, le=100)
    food_bowl: float = Field(ge=0, le=1000)
    coins: int = Field(ge=0, le=999999)
    sleeping: bool = False
    mood: str = "normal"


@router.post("/api/debug/state")
def debug_set_state(request: DebugStateRequest):
    state = read_state()
    state.update(request.model_dump())
    state["sleeping"] = int(request.sleeping)
    state["mood"] = "sleeping" if request.sleeping else (request.mood if request.mood in {"normal", "grumpy"} else "normal")
    # Reset elapsed-time anchors so forced values don't immediately get affected by old timestamps.
    import time
    now = time.time()
    state["last_update"] = now
    state["sleep_started"] = now if request.sleeping else 0.0
    state["sleep_accumulated"] = 0.0
    state["last_sleep_seconds"] = 0.0
    save_state(state)
    return {"ok": True, "state": state}
