from pydantic import BaseModel, Field
from typing import Literal, Optional

class AutocompleteRequest(BaseModel):
    code: str = Field(default = "")
    cursorPosition: int = Field(default = 0, ge = 0)
    language: Literal["python", "javascript", "typescript", "text"] = "python"

class AutocompleteResponse(BaseModel):
    suggestion: str
