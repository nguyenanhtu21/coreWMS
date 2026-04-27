from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.auth import get_current_user
from core.database import get_db
from models.user import User
from schemas.user import ManagedUserResponse, PaginatedManagedUsersResponse, RoleSummaryResponse, UserManagementCreateRequest, UserManagementUpdateRequest
from services.user_management_service import UserManagementService

router = APIRouter()


@router.get("/roles", response_model=list[RoleSummaryResponse])
def list_roles(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = UserManagementService(db)
    return service.list_roles(current_user)


@router.get("", response_model=PaginatedManagedUsersResponse)
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
):
    service = UserManagementService(db)
    return service.list_users_paginated(current_user, skip, limit)


@router.post("", response_model=ManagedUserResponse)
def create_user(
    payload: UserManagementCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = UserManagementService(db)
    return service.create_user(current_user, payload)


@router.put("/{user_id}", response_model=ManagedUserResponse)
def update_user(
    user_id: str,
    payload: UserManagementUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = UserManagementService(db)
    return service.update_user(current_user, user_id, payload)


@router.delete("/{user_id}", response_model=dict)
def delete_user(user_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = UserManagementService(db)
    return service.delete_user(current_user, user_id)
