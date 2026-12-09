from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Project, ProgressUpdate, Staff, ProjectAssignment, Customer
from schemas import ProgressUpdateCreate
from utils.dependencies import require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/progress", tags=["Progress"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_progress_update(
    data: ProgressUpdateCreate,
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == data.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Staff can only post on projects they are assigned to
    if user.role == "staff":
        staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
        assigned = staff_row and database.query(ProjectAssignment).filter(
            ProjectAssignment.project_id == project.id,
            ProjectAssignment.staff_id == staff_row.id,
        ).first()
        if not assigned:
            raise HTTPException(status_code=403, detail="You are not assigned to this project")

    update = ProgressUpdate(
        project_id=project.id,
        title=data.title,
        description=data.description,
        update_date=data.update_date,
        created_by_id=user.id,
    )
    database.add(update)
    create_notification(
        database,
        project.customer.user_id,
        "New Progress Update",
        f"{data.title} — progress update posted for {project.name}.",
    )
    database.commit()
    return {"message": "Progress update added", "id": update.id}


@router.get("/project/{project_id}")
def list_progress_updates(
    project_id: int,
    user: User = Depends(require_role("admin", "staff", "customer")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    
    if user.role == "customer":
        customer_row = database.query(Customer).filter(Customer.user_id == user.id).first()
        if not customer_row or project.customer_id != customer_row.id:
            raise HTTPException(status_code=403, detail="Not your project")
    elif user.role == "staff":
        staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
        assigned = staff_row and database.query(ProjectAssignment).filter(
            ProjectAssignment.project_id == project.id,
            ProjectAssignment.staff_id == staff_row.id,
        ).first()
        if not assigned:
            raise HTTPException(status_code=403, detail="You are not assigned to this project")

    updates = (
        database.query(ProgressUpdate)
        .filter(ProgressUpdate.project_id == project_id)
        .order_by(ProgressUpdate.update_date.desc(), ProgressUpdate.id.desc())
        .all()
    )
    return [
        {
            "id": u.id,
            "title": u.title,
            "description": u.description,
            "update_date": u.update_date.isoformat(),
        }
        for u in updates
    ]