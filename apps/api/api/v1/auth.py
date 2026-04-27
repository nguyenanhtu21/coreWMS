from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from core.database import get_db
from core.auth import get_current_user
from services.auth_service import AuthService
from schemas.user import ChangePasswordRequest, CurrentUserResponse, LoginRequest, LoginResponse
from models.user import User

router = APIRouter()

@router.post("/login", response_model=LoginResponse)
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    service = AuthService(db)
    return service.authenticate_user(login_data)

@router.post("/change-password")
def change_password(change_data: ChangePasswordRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = AuthService(db)
    return service.change_password(current_user.user_id, change_data)

@router.get("/me", response_model=CurrentUserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = AuthService(db)
    return service.build_current_user_response(current_user)

@router.get("/password-expiry")
def check_password_expiry(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = AuthService(db)
    return service.check_password_expiry(current_user.user_id)
