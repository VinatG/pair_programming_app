from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.autocomplete_service import mocked_suggestion

router = APIRouter(tags=["autocomplete"])

class AutocompleteRequest(BaseModel):
    code: str
    cursorPosition: int | None = None
    language: str | None = None

class AutocompleteResponse(BaseModel):
    suggestion: str

@router.post("/autocomplete", response_model=AutocompleteResponse)
async def autocomplete(req: AutocompleteRequest):
    try:
        result = mocked_suggestion(req.code)
        if hasattr(result, "suggestion"):
            suggestion = result.suggestion
        else:
            suggestion = str(result)

        return AutocompleteResponse(suggestion=suggestion)

    except Exception as e:
        raise HTTPException(status_code = 500, detail = f"Autocomplete crashed: {type(e).__name__}: {e}")
