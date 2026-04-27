from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from core.permissions import (
    PERMISSION_USER_CREATE,
    PERMISSION_USER_DELETE,
    PERMISSION_USER_UPDATE,
    PERMISSION_USER_VIEW,
)
from models.user import User
from repositories.user_repository import UserRepository
from schemas.user import ManagedUserResponse, RoleSummaryResponse, UserManagementCreateRequest, UserManagementUpdateRequest
from services.rbac_service import RBACService


class UserManagementService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = UserRepository(db)
        self.rbac = RBACService(db)

    def assert_permission(self, current_user: User, permission_code: str):
        self.rbac.seed_defaults()
        self.rbac.ensure_bootstrap_system_manager(current_user)
        if not self.rbac.user_has_permission(current_user.id, permission_code):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to perform this action")

    def list_roles(self, current_user: User):
        self.assert_permission(current_user, PERMISSION_USER_VIEW)
        return [
            RoleSummaryResponse.model_validate(role)
            for role in self.rbac.list_roles()
        ]

    def list_users(self, current_user: User):
        self.assert_permission(current_user, PERMISSION_USER_VIEW)
        return [self._to_managed_user_response(user) for user in self.repo.list_users()]

    def list_users_paginated(self, current_user: User, skip: int = 0, limit: int = 10):
        self.assert_permission(current_user, PERMISSION_USER_VIEW)
        users, total = self.repo.list_users_paginated(skip, limit)
        page = (skip // limit) + 1 if limit > 0 else 1
        total_pages = (total + limit - 1) // limit if limit > 0 else 1
        
        return {
            "items": [self._to_managed_user_response(user) for user in users],
            "total": total,
            "page": page,
            "page_size": limit,
            "total_pages": total_pages,
        }

    def create_user(self, current_user: User, payload: UserManagementCreateRequest):
        self.assert_permission(current_user, PERMISSION_USER_CREATE)
        self._ensure_unique_user_fields(payload.user_id, payload.employee_id, payload.email)

        db_user = self.repo.create_managed_user(payload, current_user.id)
        self.rbac.sync_user_roles(db_user.id, payload.role_ids, current_user.id)
        self.db.commit()
        self.db.refresh(db_user)
        return self._to_managed_user_response(db_user)

    def update_user(self, current_user: User, user_id: str, payload: UserManagementUpdateRequest):
        self.assert_permission(current_user, PERMISSION_USER_UPDATE)
        db_user = self.repo.get_user_by_id(user_id)
        if not db_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        self._ensure_unique_user_fields(
            db_user.user_id,
            payload.employee_id,
            payload.email,
            exclude_user_id=db_user.user_id,
        )

        self.repo.update_managed_user(db_user, payload, current_user.id)
        if payload.role_ids is not None:
            self.rbac.sync_user_roles(db_user.id, payload.role_ids, current_user.id)
        self.db.commit()
        self.db.refresh(db_user)
        return self._to_managed_user_response(db_user)

    def delete_user(self, current_user: User, user_id: str):
        self.assert_permission(current_user, PERMISSION_USER_DELETE)
        db_user = self.repo.get_user_by_id(user_id)
        if not db_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        if db_user.id == current_user.id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot delete your own account")

        self.repo.deactivate_user(db_user, current_user.id)
        self.db.commit()
        return {"message": "User deactivated successfully"}

    def _ensure_unique_user_fields(
        self,
        user_id: str,
        employee_id: str | None,
        email: str | None,
        exclude_user_id: str | None = None,
    ):
        existing_user = self.repo.get_user_by_id(user_id)
        if existing_user and existing_user.user_id != exclude_user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="user_id already exists")

        if employee_id:
            existing_employee = self.repo.get_user_by_employee_id(employee_id)
            if existing_employee and existing_employee.user_id != exclude_user_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="employee_id already exists")

        if email:
            existing_email = self.repo.get_user_by_email(email)
            if existing_email and existing_email.user_id != exclude_user_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="email already exists")

    def _to_managed_user_response(self, user: User):
        roles = [RoleSummaryResponse.model_validate(role) for role in self.rbac.get_roles_for_user(user.id)]
        return ManagedUserResponse(
            id=user.id,
            user_id=user.user_id,
            full_name=user.full_name,
            employee_id=user.employee_id,
            email=user.email,
            phone=user.phone,
            is_active=user.is_active,
            is_locked=user.is_locked,
            must_change_password=user.must_change_password,
            default_warehouse_id=user.default_warehouse_id,
            locale=user.locale,
            timezone=user.timezone,
            expired_at=user.expired_at,
            last_login_at=user.last_login_at,
            login_failed_count=user.login_failed_count,
            created_at=user.created_at,
            updated_at=user.updated_at,
            created_by=user.created_by,
            updated_by=user.updated_by,
            roles=roles,
            role_ids=[role.id for role in roles],
        )
