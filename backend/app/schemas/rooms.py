from pydantic import BaseModel
from uuid import UUID

class RoomCreateResponse(BaseModel):
    roomId: UUID
