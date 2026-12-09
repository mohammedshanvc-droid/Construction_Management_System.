from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_database
from models import User, Staff, ProjectAssignment, ProjectStage
from schemas import StageUpdateRequest
from utils.dependencies import require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/staff", tags=["Staff"])

STAGE_STATUSES = ["Pending", "In progress", "Completed"]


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


@router.patch("/stages/{stage_id}")
def update_my_stage(
    stage_id: int,
    data: StageUpdateRequest,
    user: User = Depends(require_role("staff")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
    if not staff_row:
        raise HTTPException(status_code=403, detail="No staff profile found")

    stage = database.query(ProjectStage).filter(ProjectStage.id == stage_id).first()
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")

    assigned = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == stage.project_id,
        ProjectAssignment.staff_id == staff_row.id,
    ).first()
    if not assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this project")

    if data.status not in STAGE_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid stage status")

    stage.status = data.status
    create_notification(
        database,
        stage.project.customer.user_id,
        "Construction Stage Updated",
        f"Stage '{stage.name}' for '{stage.project.name}' was updated to '{stage.status}'.",
    )
    database.commit()
    return {"message": "Stage updated", "status": stage.status}


@router.get("/projects/{project_id}/stages")
def my_project_stages(
    project_id: int,
    user: User = Depends(require_role("staff")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
    if not staff_row:
        raise HTTPException(status_code=403, detail="No staff profile found")

    assigned = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == staff_row.id,
    ).first()
    if not assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this project")

    stages = (
        database.query(ProjectStage)
        .filter(ProjectStage.project_id == project_id)
        .order_by(ProjectStage.stage_no)
        .all()
    )
    return [
        {"id": s.id, "stage_no": s.stage_no, "name": s.name, "status": s.status}
        for s in stages
    ]