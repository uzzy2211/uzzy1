"""CSV and Excel upload API endpoint."""
import json
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.services.upload_service import process_upload_file

router = APIRouter(prefix="/api/upload", tags=["Upload"])
settings = get_settings()


@router.post("/transactions")
async def upload_transactions(
    file: UploadFile = File(...),
    mapping_json: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB limit.",
        )

    manual_mapping = None
    if mapping_json:
        try:
            manual_mapping = json.loads(mapping_json)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid mapping_json.")

    try:
        result = process_upload_file(
            file_bytes=content,
            filename=file.filename or "upload.csv",
            user_id=current_user.id,
            db=db,
            manual_mapping=manual_mapping,
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
