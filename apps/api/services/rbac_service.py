from sqlalchemy.orm import Session
from uuid import UUID

from core.permissions import (
    PERMISSION_SYSTEM_ACCESS,
    SYSTEM_MANAGER_PERMISSION_CODES,
    SYSTEM_MANAGERS_ROLE_CODE,
)
from models.rbac import Permission, Role, RolePermission, UserRole
from models.user import User


class RBACService:
    def __init__(self, db: Session):
        self.db = db

    def seed_defaults(self):
        permissions_by_code = {}
        for permission_code in SYSTEM_MANAGER_PERMISSION_CODES:
            permission = self.db.query(Permission).filter(Permission.code == permission_code).first()
            if not permission:
                permission = Permission(
                    code=permission_code,
                    name=permission_code.replace(".", " ").replace("_", " ").title(),
                )
                self.db.add(permission)
                self.db.flush()
            permissions_by_code[permission_code] = permission

        system_managers_role = self.db.query(Role).filter(Role.code == SYSTEM_MANAGERS_ROLE_CODE).first()
        if not system_managers_role:
            system_managers_role = Role(
                code=SYSTEM_MANAGERS_ROLE_CODE,
                name="System Managers",
                description="Full system administration access",
            )
            self.db.add(system_managers_role)
            self.db.flush()

        existing_permission_ids = {
            row.permission_id
            for row in self.db.query(RolePermission)
            .filter(RolePermission.role_id == system_managers_role.id, RolePermission.is_active.is_(True))
            .all()
        }
        for permission in permissions_by_code.values():
            if permission.id not in existing_permission_ids:
                self.db.add(
                    RolePermission(
                        role_id=system_managers_role.id,
                        permission_id=permission.id,
                        is_active=True,
                    )
                )

        self.db.commit()

    def ensure_bootstrap_system_manager(self, user: User):
        active_assignments = self.db.query(UserRole).filter(UserRole.is_active.is_(True)).first()
        if active_assignments:
            return

        system_managers_role = self.db.query(Role).filter(Role.code == SYSTEM_MANAGERS_ROLE_CODE).first()
        if not system_managers_role:
            self.seed_defaults()
            system_managers_role = self.db.query(Role).filter(Role.code == SYSTEM_MANAGERS_ROLE_CODE).first()

        self.db.add(
            UserRole(
                user_id=user.id,
                role_id=system_managers_role.id,
                is_active=True,
                created_by=user.id,
                updated_by=user.id,
            )
        )
        self.db.commit()

    def list_roles(self):
        return (
            self.db.query(Role)
            .filter(Role.is_active.is_(True))
            .order_by(Role.name.asc())
            .all()
        )

    def get_role_ids_for_user(self, user_id: UUID):
        return [
            row.role_id
            for row in self.db.query(UserRole)
            .filter(UserRole.user_id == user_id, UserRole.is_active.is_(True))
            .all()
        ]

    def get_roles_for_user(self, user_id: UUID):
        return (
            self.db.query(Role)
            .join(UserRole, UserRole.role_id == Role.id)
            .filter(
                UserRole.user_id == user_id,
                UserRole.is_active.is_(True),
                Role.is_active.is_(True),
            )
            .order_by(Role.name.asc())
            .all()
        )

    def get_permission_codes_for_user(self, user_id: UUID):
        rows = (
            self.db.query(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .join(Role, Role.id == RolePermission.role_id)
            .join(UserRole, UserRole.role_id == Role.id)
            .filter(
                UserRole.user_id == user_id,
                UserRole.is_active.is_(True),
                Role.is_active.is_(True),
                RolePermission.is_active.is_(True),
                Permission.is_active.is_(True),
            )
            .distinct()
            .all()
        )
        return [row[0] for row in rows]

    def user_has_permission(self, user_id: UUID, permission_code: str):
        permission_codes = self.get_permission_codes_for_user(user_id)
        return permission_code in permission_codes

    def can_access_system(self, user_id: UUID):
        return self.user_has_permission(user_id, PERMISSION_SYSTEM_ACCESS)

    def sync_user_roles(self, target_user_id: UUID, role_ids: list[UUID], actor_user_id: UUID):
        active_role_ids = {role.id for role in self.list_roles()}
        invalid_role_ids = list(set(role_ids) - active_role_ids)
        if invalid_role_ids:
            raise ValueError(
                f"Invalid role IDs: {', '.join(sorted(str(role_id) for role_id in invalid_role_ids))}"
            )

        existing_assignments = (
            self.db.query(UserRole)
            .filter(UserRole.user_id == target_user_id)
            .all()
        )

        for assignment in existing_assignments:
            if assignment.role_id in role_ids:
                assignment.is_active = True
                assignment.updated_by = actor_user_id
            else:
                assignment.is_active = False
                assignment.updated_by = actor_user_id

        existing_role_ids = {assignment.role_id for assignment in existing_assignments}
        for role_id in role_ids:
            if role_id not in existing_role_ids:
                self.db.add(
                    UserRole(
                        user_id=target_user_id,
                        role_id=role_id,
                        is_active=True,
                        created_by=actor_user_id,
                        updated_by=actor_user_id,
                    )
                )

        self.db.flush()
