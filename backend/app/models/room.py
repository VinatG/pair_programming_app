import uuid
from sqlalchemy import Text, DateTime, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base

class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid = True), primary_key = True, default = uuid.uuid4)
    code: Mapped[str] = mapped_column(Text, default = "")
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone = True), server_default = func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone = True), server_default = func.now(), onupdate = func.now())
