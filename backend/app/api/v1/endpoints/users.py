from fastapi import APIRouter, Depends
from app.core.deps import get_current_active_user, get_user_service
from app.schemas.user import UserResponse, UserUpdate
from app.services.user import UserService
from app.models.user import User

router = APIRouter()


@router.get("/me", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_profile(
    data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    user_service: UserService = Depends(get_user_service),
):
    return await user_service.update(current_user, data)
