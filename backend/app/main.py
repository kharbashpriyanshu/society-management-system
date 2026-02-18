from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import os
from sqlalchemy import inspect, text

from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from .routes import auth, visitors, admin, manager, notices, maintenance, enhanced_features

from .database import engine, Base, get_db
from . import models, schemas
from .core.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)
from .services.ai_service import analyze_visitor
from .services.qr_service import generate_qr_code

app = FastAPI()

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:3004",
    "http://127.0.0.1:3004",
    "http://localhost:7266",
    "http://127.0.0.1:7266",
    "http://localhost:7267",
    "http://127.0.0.1:7267",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Create tables
Base.metadata.create_all(bind=engine)

# Ensure old databases get new visitor columns without requiring manual reset.
def ensure_schema_compatibility():
    inspector = inspect(engine)

    if "visitors" not in inspector.get_table_names():
        return

    existing_columns = {column["name"] for column in inspector.get_columns("visitors")}
    alter_statements = []

    if "phone_number" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN phone_number VARCHAR")
    if "id_proof" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN id_proof VARCHAR")
    if "id_proof_image_path" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN id_proof_image_path VARCHAR")
    if "is_blacklisted" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN is_blacklisted BOOLEAN DEFAULT FALSE")
    if "blacklist_reason" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN blacklist_reason TEXT")
    if "guard_comments" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN guard_comments TEXT")

    if "society_id" not in existing_columns:
        alter_statements.append("ALTER TABLE visitors ADD COLUMN society_id INTEGER REFERENCES societies(id)")

    if "users" in inspector.get_table_names():
        user_columns = {column["name"] for column in inspector.get_columns("users")}
        if "society_id" not in user_columns:
            alter_statements.append("ALTER TABLE users ADD COLUMN society_id INTEGER REFERENCES societies(id)")

    if not alter_statements:
        return

    with engine.begin() as connection:
        for statement in alter_statements:
            connection.execute(text(statement))

    print(f"Schema compatibility: added {len(alter_statements)} missing visitors column(s)")

# Create default admin user on startup
def create_default_admin():
    db = SessionLocal()
    try:
        admin_exists = db.query(models.User).filter(
            models.User.email == "admin@sms.com"
        ).first()
        
        if not admin_exists:
            from .core.security import hash_password
            default_admin = models.User(
                name="Admin",
                email="admin@sms.com",
                password=hash_password("admin123"),
                role="admin"
            )
            db.add(default_admin)
            db.commit()
            print("✅ Default admin created: admin@sms.com / admin123")
        else:
            print("✅ Admin already exists")
    except Exception as e:
        print(f"Error creating default admin: {e}")
    finally:
        db.close()

# Import SessionLocal here
from .database import SessionLocal

ensure_schema_compatibility()
create_default_admin()

# Register routers
app.include_router(auth.router)
app.include_router(visitors.router)
app.include_router(admin.router)
app.include_router(manager.router)
app.include_router(notices.router)
app.include_router(maintenance.router)
app.include_router(enhanced_features.router)

# Mount static files for uploaded images
uploads_dir = Path("uploads")
uploads_dir.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

@app.get("/")
def read_root():
    return {"message": "Society Management System Running 🚀"}
