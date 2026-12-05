from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Staff, Customer, Project
from schemas import StaffCreateRequest, ProjectCreateRequest
from utils.dependencies import require_role
from utils.security import hash_password

router = APIRouter(prefix="/admin", tags=["Admin"])

PROJECT_STATUSES = ["Planning", "Active", "On hold", "Completed"]


@router.get("/dashboard")
def admin_dashboard(user: User = Depends(require_role("admin"))):
    return {"message": f"Welcome to the admin dashboard, {user.username}"}


@router.get("/stats")
def admin_stats(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    return {
        "customers": database.query(Customer).count(),
        "staff": database.query(Staff).count(),
        "projects": database.query(Project).count(),
        "active_projects": database.query(Project).filter(Project.status == "Active").count(),
    }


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


@router.get("/projects")
def list_projects(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Project).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "location": p.location,
            "budget": p.budget,
            "status": p.status,
            "customer_name": p.customer.full_name,
        }
        for p in rows
    ]


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_project(
    data: ProjectCreateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    customer = database.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    if data.status not in PROJECT_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid project status")

    project = Project(
        customer_id=customer.id,
        name=data.name,
        location=data.location,
        budget=data.budget,
        status=data.status,
    )
    database.add(project)
    database.commit()
    return {"message": "Project created", "id": project.id}