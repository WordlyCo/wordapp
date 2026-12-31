from fastapi import APIRouter, HTTPException, Response

from app.services import photos

router = APIRouter()


# No login needed: image tags can't send one, and the names can't be guessed.
@router.get("/{name}")
async def get_photo(name: str) -> Response:
    key = f"photos/{name}"
    if not photos.KEY_PATTERN.match(key):
        raise HTTPException(status_code=404, detail="Photo not found")
    try:
        data = await photos.read(key)
    except photos.PhotoNotFoundError:
        raise HTTPException(status_code=404, detail="Photo not found")
    except photos.PhotosUnavailableError as e:
        print(f"Could not read photo: {e}")
        raise HTTPException(status_code=503, detail="Photos are unavailable")
    return Response(
        data,
        media_type="image/png" if name.endswith(".png") else "image/jpeg",
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )
