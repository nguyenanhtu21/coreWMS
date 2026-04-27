from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from core.auth import get_password_hash
from models.rbac import UserRole
from models.user import User
from schemas.user import UserCreate, UserManagementCreateRequest, UserManagementUpdateRequest, UserUpdate


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_user_by_id(self, user_id: str):
        return self.db.query(User).filter(User.user_id == user_id).first()

    def get_user_by_pk(self, user_pk: UUID):
        return self.db.query(User).filter(User.id == user_pk).first()

    def get_user_by_email(self, email: str):
        return self.db.query(User).filter(User.email == email).first()

    def get_user_by_employee_id(self, employee_id: str):
        return self.db.query(User).filter(User.employee_id == employee_id).first()

    def list_users(self):
        return self.db.query(User).order_by(User.created_at.desc(), User.id.desc()).all()

    def list_users_paginated(self, skip: int = 0, limit: int = 10):
        query = self.db.query(User).order_by(User.created_at.desc(), User.id.desc())
        total = query.count()
        users = query.offset(skip).limit(limit).all()
        return users, total

    def create_user(self, user: UserCreate, created_by: UUID | None = None):
        hashed_password = get_password_hash(user.password)
        db_user = User(
            user_id=user.user_id,
            password_hash=hashed_password,
            full_name=user.full_name,
            employee_id=user.employee_id,
            email=user.email,
            phone=user.phone,
            is_active=user.is_active,
            is_locked=user.is_locked,
            expired_at=user.expired_at or (datetime.utcnow() + timedelta(days=90)),
            must_change_password=True,
            default_warehouse_id=user.default_warehouse_id,
            locale=user.locale,
            timezone=user.timezone,
            created_by=created_by,
            updated_by=created_by,
        )
        self.db.add(db_user)
        self.db.commit()
        self.db.refresh(db_user)
        return db_user

    def create_managed_user(self, user: UserManagementCreateRequest, created_by: UUID):
        hashed_password = get_password_hash(user.password)
        db_user = User(
            user_id=user.user_id,
            password_hash=hashed_password,
            full_name=user.full_name,
            employee_id=user.employee_id,
            email=user.email,
            phone=user.phone,
            is_active=user.is_active,
            is_locked=user.is_locked,
            expired_at=user.expired_at or (datetime.utcnow() + timedelta(days=90)),
            must_change_password=True,
            default_warehouse_id=user.default_warehouse_id,
            locale=user.locale,
            timezone=user.timezone,
            created_by=created_by,
            updated_by=created_by,
        )
        self.db.add(db_user)
        self.db.flush()
        return db_user

    def update_user(self, user_id: str, user_update: UserUpdate, updated_by: UUID):
        db_user = self.get_user_by_id(user_id)
        if db_user:
            for key, value in user_update.model_dump(exclude_unset=True).items():
                setattr(db_user, key, value)
            db_user.updated_at = datetime.utcnow()
            db_user.updated_by = updated_by
            self.db.commit()
            self.db.refresh(db_user)
        return db_user

    def update_managed_user(self, db_user: User, user_update: UserManagementUpdateRequest, updated_by: UUID):
        payload = user_update.model_dump(exclude_unset=True, exclude={"role_ids", "password"})
        for key, value in payload.items():
            setattr(db_user, key, value)

        if user_update.password:
            db_user.password_hash = get_password_hash(user_update.password)
            db_user.must_change_password = True
            db_user.expired_at = datetime.utcnow() + timedelta(days=90)

        db_user.updated_at = datetime.utcnow()
        db_user.updated_by = updated_by
        self.db.flush()
        return db_user

    def deactivate_user(self, db_user: User, updated_by: UUID):
        db_user.is_active = False
        db_user.is_locked = True
        db_user.updated_at = datetime.utcnow()
        db_user.updated_by = updated_by

        self.db.query(UserRole).filter(UserRole.user_id == db_user.id).update(
            {
                UserRole.is_active: False,
                UserRole.updated_by: updated_by,
                UserRole.updated_at: datetime.utcnow(),
            },
            synchronize_session=False,
        )
        self.db.flush()
        return db_user

    def increment_login_failed_count(self, user_id: str):
        db_user = self.get_user_by_id(user_id)
        if db_user:
            db_user.login_failed_count += 1
            if db_user.login_failed_count >= 5:
                db_user.is_locked = True
            self.db.commit()
            self.db.refresh(db_user)
        return db_user

    def reset_login_failed_count(self, user_id: str):
        db_user = self.get_user_by_id(user_id)
        if db_user:
            db_user.login_failed_count = 0
            self.db.commit()
            self.db.refresh(db_user)
        return db_user

    def update_last_login(self, user_id: str):
        db_user = self.get_user_by_id(user_id)
        if db_user:
            db_user.last_login_at = datetime.utcnow()
            self.db.commit()
            self.db.refresh(db_user)
        return db_user

    def change_password(self, user_id: str, new_password: str):
        db_user = self.get_user_by_id(user_id)
        if db_user:
            db_user.password_hash = get_password_hash(new_password)
            db_user.must_change_password = False
            db_user.expired_at = datetime.utcnow() + timedelta(days=90)
            db_user.updated_at = datetime.utcnow()
            self.db.commit()
            self.db.refresh(db_user)
        return db_user
