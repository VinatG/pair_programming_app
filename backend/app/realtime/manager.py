from __future__ import annotations
import asyncio
import uuid
from dataclasses import dataclass
from typing import Dict, Set, Optional
from fastapi import WebSocket

@dataclass
class RoomState:
    code: str = ""
    version: int = 0

class ConnectionManager:
    #Manages websocket connections per room

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._connections: Dict[uuid.UUID, Set[WebSocket]] = {}
        self._state: Dict[uuid.UUID, RoomState] = {}

    async def connect(self, room_id: uuid.UUID, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.setdefault(room_id, set()).add(websocket)
            self._state.setdefault(room_id, RoomState())

    async def disconnect(self, room_id: uuid.UUID, websocket: WebSocket) -> None:
        async with self._lock:
            if room_id in self._connections:
                self._connections[room_id].discard(websocket)
                if not self._connections[room_id]:
                    self._connections.pop(room_id, None)

    async def set_code(self, room_id: uuid.UUID, code: str) -> RoomState:
        async with self._lock:
            st = self._state.setdefault(room_id, RoomState())
            st.code = code
            st.version += 1
            return st

    async def get_state(self, room_id: uuid.UUID) -> RoomState:
        async with self._lock:
            return self._state.setdefault(room_id, RoomState())

    async def broadcast(self, room_id: uuid.UUID, message: dict, exclude: Optional[WebSocket] = None) -> None:
        async with self._lock:
            sockets = list(self._connections.get(room_id, set()))
        dead = []
        for ws in sockets:
            if exclude is not None and ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(room_id, ws)

manager = ConnectionManager()
