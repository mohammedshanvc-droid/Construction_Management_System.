from database import SessionLocal
from models import User
from utils.security import hash_password

database = SessionLocal()

try:
    if database.query(User).filter(User.role == "admin").first():
        print("An admin account already exists")
    else:
        admin = User(
            username="admin",
            email="admin@construction.local",
            password_hash=hash_password("admin@123"),
            role="admin",
        )
        database.add(admin)
        database.commit()
        print("Admin created: username=admin, password=admin@123")

finally:
    database.close()