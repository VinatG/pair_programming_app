from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_session
from app.schemas.rooms import RoomCreateResponse
from app.services.rooms_service import create_room

router = APIRouter(prefix = "", tags = ["rooms"])

@router.post("/rooms", response_model=RoomCreateResponse)
async def post_rooms(session: AsyncSession = Depends(get_session)) -> RoomCreateResponse:
    room_id = await create_room(session)
    return RoomCreateResponse(roomId = room_id)