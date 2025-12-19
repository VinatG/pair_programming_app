import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.room import Room

async def create_room(session: AsyncSession) -> uuid.UUID:
    room = Room(code = "")
    session.add(room)
    await session.commit()
    await session.refresh(room)
    return room.id

async def get_room(session: AsyncSession, room_id: uuid.UUID) -> Room | None:
    res = await session.execute(select(Room).where(Room.id == room_id))
    return res.scalar_one_or_none()

async def update_room_code(session: AsyncSession, room_id: uuid.UUID, code: str) -> None:
    room = await get_room(session, room_id)
    if room is None:
        return
    room.code = code
    session.add(room)
    await session.commit()
