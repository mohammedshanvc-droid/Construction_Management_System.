from database import SessionLocal
from models import User, Staff
from utils.security import hash_password

db = SessionLocal()
try:
    if db.query(User).filter(User.username == "staff1").first():
        print("Staff account already exists.")
    else:
        user = User(
            username="staff1",
            email="staff1@buildright.local",
            password_hash=hash_password("staff@123"),
            role="staff",
        )
        db.add(user)
        db.flush()
        db.add(Staff(user_id=user.id, full_name="Staff One", phone="9000000001", designation="Site Engineer"))
        db.commit()
        print("Staff created: username=staff1, password=staff@123")
finally:
    db.close()