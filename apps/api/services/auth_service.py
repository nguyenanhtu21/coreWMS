from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from core.auth import create_access_token, verify_password
from repositories.user_repository import UserRepository
from schemas.user import ChangePasswordRequest, CurrentUserResponse, LoginRequest, RoleSummaryResponse
from services.rbac_service import RBACService


class AuthService:
    def __init__(self, db: Session):
        self.repo = UserRepository(db)
        self.rbac = RBACService(db)

    def authenticate_user(self, login_data: LoginRequest):
        user = self.repo.get_user_by_id(login_data.user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect user_id or password",
            )
        if user.is_locked:
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="Account is locked due to too many failed login attempts",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is inactive",
            )
        if not verify_password(login_data.password, user.password_hash):
            self.repo.increment_login_failed_count(login_data.user_id)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect user_id or password",
            )

        self.rbac.seed_defaults()
        self.rbac.ensure_bootstrap_system_manager(user)

        self.repo.reset_login_failed_count(login_data.user_id)
        self.repo.update_last_login(login_data.user_id)
        access_token = create_access_token(data={"sub": user.user_id})
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": self.build_current_user_response(user),
        }

    def build_current_user_response(self, user):
        self.rbac.seed_defaults()
        self.rbac.ensure_bootstrap_system_manager(user)
        roles = [RoleSummaryResponse.model_validate(role) for role in self.rbac.get_roles_for_user(user.id)]
        permissions = self.rbac.get_permission_codes_for_user(user.id)
        return CurrentUserResponse(
            id=user.id,
            user_id=user.user_id,
            full_name=user.full_name,
            email=user.email,
            must_change_password=user.must_change_password,
            roles=roles,
            permissions=permissions,
        )

    def change_password(self, user_id: str, change_data: ChangePasswordRequest):
        user = self.repo.get_user_by_id(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        if not verify_password(change_data.old_password, user.password_hash):
            raise HTTPException(status_code=400, detail="Incorrect old password")
        self.repo.change_password(user_id, change_data.new_password)
        return {"message": "Password changed successfully"}

    def check_password_expiry(self, user_id: str):
        user = self.repo.get_user_by_id(user_id)
        if not user:
            return None
        if not user.expired_at:
            return {
                "expired": False,
                "warning": False,
                "expires_at": None,
                "days_remaining": None,
                "message": "No password expiry date is configured",
            }

        now = datetime.utcnow()
        delta = user.expired_at - now
        days_remaining = max(0, delta.days)
        expired = now > user.expired_at
        warning = not expired and days_remaining <= 7

        if expired:
            message = "Password has expired"
        elif warning:
            message = "Password will expire soon"
        else:
            message = "Password is active"

        return {
            "expired": expired,
            "warning": warning,
            "expires_at": user.expired_at.isoformat(),
            "days_remaining": days_remaining,
            "message": message,
        }
