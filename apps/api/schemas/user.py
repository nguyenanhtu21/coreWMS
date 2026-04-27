from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class RoleSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    name: str
    description: Optional[str] = None


class PermissionSummaryResponse(BaseModel):
    code: str


class UserBase(BaseModel):
    user_id: str
    full_name: str
    employee_id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool = True
    is_locked: bool = False
    expired_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    login_failed_count: int = 0
    must_change_password: bool = True
    default_warehouse_id: Optional[int] = None
    locale: str = "en"
    timezone: str = "UTC"


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    is_locked: Optional[bool] = None
    expired_at: Optional[datetime] = None
    default_warehouse_id: Optional[int] = None
    locale: Optional[str] = None
    timezone: Optional[str] = None


class UserInDB(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    password_hash: str
    created_at: datetime
    updated_at: datetime
    created_by: Optional[UUID] = None
    updated_by: Optional[UUID] = None


class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime
    created_by: Optional[UUID] = None
    updated_by: Optional[UUID] = None


class CurrentUserResponse(BaseModel):
    id: UUID
    user_id: str
    full_name: str
    email: Optional[str] = None
    must_change_password: bool
    roles: list[RoleSummaryResponse] = Field(default_factory=list)
    permissions: list[str] = Field(default_factory=list)


class ManagedUserResponse(BaseModel):
    id: UUID
    user_id: str
    full_name: str
    employee_id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    is_locked: bool
    must_change_password: bool
    default_warehouse_id: Optional[int] = None
    locale: str
    timezone: str
    expired_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    login_failed_count: int
    created_at: datetime
    updated_at: datetime
    created_by: Optional[UUID] = None
    updated_by: Optional[UUID] = None
    roles: list[RoleSummaryResponse] = Field(default_factory=list)
    role_ids: list[UUID] = Field(default_factory=list)


class PaginatedManagedUsersResponse(BaseModel):
    items: list[ManagedUserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class UserManagementCreateRequest(BaseModel):
    user_id: str
    password: str
    full_name: str
    employee_id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool = True
    is_locked: bool = False
    default_warehouse_id: Optional[int] = None
    locale: str = "en"
    timezone: str = "UTC"
    expired_at: Optional[datetime] = None
    role_ids: list[UUID] = Field(default_factory=list)


class UserManagementUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    employee_id: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    is_locked: Optional[bool] = None
    default_warehouse_id: Optional[int] = None
    locale: Optional[str] = None
    timezone: Optional[str] = None
    expired_at: Optional[datetime] = None
    password: Optional[str] = None
    role_ids: Optional[list[UUID]] = None


class LoginRequest(BaseModel):
    user_id: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    user: CurrentUserResponse


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    user_id: Optional[str] = None
