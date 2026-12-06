from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_database
from models import User, Staff, ProjectAssignment
from utils.dependencies import require_role

router = APIRouter(prefix="/staff", tags=["Staff"])


@router.get("/projects")
def my_projects(
    user: User = Depends(require_role("staff")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
    if not staff_row:
        return []

    assignments = database.query(ProjectAssignment).filter(
        ProjectAssignment.staff_id == staff_row.id
    ).all()
    return [
        {
            "id": a.project.id,
            "name": a.project.name,
            "location": a.project.location,
            "status": a.project.status,
            "customer_name": a.project.customer.full_name,
        }
        for a in assignments
    ]