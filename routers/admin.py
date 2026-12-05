from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Staff, Customer
from schemas import StaffCreateRequest
from utils.dependencies import require_role
from utils.security import hash_password

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/dashboard")
def admin_dashboard(user: User = Depends(require_role("admin"))):
    return {"message": f"Welcome to the admin dashboard, {user.username}"}


@router.get("/customers")
def list_customers(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Customer).all()
    return [
        {
            "id": c.id,
            "full_name": c.full_name,
            "username": c.user.username,
            "email": c.user.email,
            "phone": c.phone,
            "address": c.address or "",
            "is_active": c.user.is_active,
        }
        for c in rows
    ]


@router.get("/staff")
def list_staff(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Staff).all()
    return [
        {
            "id": s.id,
            "username": s.user.username,
            "full_name": s.full_name,
            "phone": s.phone,
            "designation": s.designation,
            "is_active": s.user.is_active,
        }
        for s in rows
    ]


@router.post("/staff", status_code=status.HTTP_201_CREATED)
def create_staff(
    data: StaffCreateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    existing = database.query(User).filter(
        (User.username == data.username) | (User.email == data.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")

    new_user = User(
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        role="staff",
    )
    database.add(new_user)
    database.flush()

    database.add(Staff(
        user_id=new_user.id,
        full_name=data.full_name,
        phone=data.phone,
        designation=data.designation,
    ))
    database.commit()
    return {"message": "Staff account created", "username": data.username}


@router.patch("/staff/{staff_id}/status")
def set_staff_status(
    staff_id: int,
    active: bool,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.id == staff_id).first()
    if not staff_row:
        raise HTTPException(status_code=404, detail="Staff not found")
    staff_row.user.is_active = active
    database.commit()
    return {"message": "Staff status updated", "is_active": active}