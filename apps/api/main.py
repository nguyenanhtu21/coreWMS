from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from core.database import engine, Base
from models.user import User  # noqa: F401
from models.rbac import Permission, Role, RolePermission, UserRole  # noqa: F401
from api.v1.router import api_router
from core.database import SessionLocal
from services.rbac_service import RBACService

Base.metadata.create_all(bind=engine)

db = SessionLocal()
try:
    RBACService(db).seed_defaults()
finally:
    db.close()

app = FastAPI(title="CoreWMS API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Next.js dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {"message": "Welcome to CoreWMS API"}
