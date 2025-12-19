from __future__ import annotations
import uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_session
from app.realtime.manager import manager
from app.services.rooms_service import get_room, update_room_code

router = APIRouter(tags = ["ws"])

@router.websocket("/ws/{room_id}")
async def ws_room(websocket: WebSocket, room_id: str, session: AsyncSession = Depends(get_session)):
    try:
        rid = uuid.UUID(room_id)
    except ValueError:
        await websocket.close(code = 1008)
        return

    room = await get_room(session, rid)
    if room is None:
        await websocket.close(code = 1008)
        return

    await manager.connect(rid, websocket)

    state = await manager.get_state(rid)
    if state.code == "" and room.code:
        await manager.set_code(rid, room.code)
        state = await manager.get_state(rid)

    await websocket.send_json({"type" : "sync", "roomId" : str(rid), "code" : state.code, "version" : state.version})

    try:
        while True:
            msg = await websocket.receive_json()
            mtype = msg.get("type")

            if mtype == "code_update":
                code = msg.get("code", "")
                st = await manager.set_code(rid, code)

                await update_room_code(session, rid, code)

                await manager.broadcast(
                    rid,
                    {"type" : "code_update", "roomId" : str(rid), "code" : st.code, "version" : st.version},
                    exclude = websocket
                )
            elif mtype == "ping":
                await websocket.send_json({"type" : "pong"})
            else:
                continue

    except WebSocketDisconnect:
        await manager.disconnect(rid, websocket)
