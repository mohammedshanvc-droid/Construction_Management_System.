from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Customer
from schemas import RegisterRequest, LoginRequest
from utils.security import hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_database)):
    existing = db.query(User).filter(
        (User.username == data.username) | (User.email == data.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")

    user = User(
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        role="customer",
    )
    db.add(user)
    db.flush()  # assigns user.id before the commit

    customer = Customer(
        user_id=user.id,
        full_name=data.full_name,
        phone=data.phone,
    )
    db.add(customer)
    db.commit()

    return {"message": "Registration successful", "user_id": user.id}


@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_database)):
    user = db.query(User).filter(User.username == data.username).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    return {"message": "Login successful", "username": user.username, "role": user.role}