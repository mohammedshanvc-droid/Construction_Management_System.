
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Project, Staff, ProjectAssignment
from schemas import ProjectUpdateRequest, AssignStaffRequest
from utils.dependencies import require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/admin/projects", tags=["Admin Projects"])

PROJECT_STATUSES = ["Planning", "Active", "On hold", "Completed"]


# GET ONE PROJECT
@router.get("/{project_id}")
def get_project(
    project_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return {
        "id": project.id,
        "name": project.name,
        "location": project.location,
        "budget": project.budget,
        "status": project.status,
    }


# UPDATE PROJECT
@router.patch("/{project_id}")
def update_project(
    project_id: int,
    data: ProjectUpdateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    changes = data.model_dump(exclude_none=True)

    if "status" in changes and changes["status"] not in PROJECT_STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Invalid project status"
        )

    for field, value in changes.items():
        setattr(project, field, value)

    database.commit()

    return {
        "message": "Project updated",
        "id": project.id
    }


# LIST PROJECT STAFF ASSIGNMENTS
@router.get("/{project_id}/assignments")
def list_assignments(
    project_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id
    ).all()

    return [
        {
            "id": a.id,
            "staff_id": a.staff.id,
            "full_name": a.staff.full_name,
            "username": a.staff.user.username,
            "designation": a.staff.designation or "",
            "is_active": a.staff.user.is_active,
        }
        for a in rows
    ]


# LIST AVAILABLE STAFF
@router.get("/{project_id}/available-staff")
def available_staff(
    project_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    assigned_ids = [
        a.staff_id
        for a in database.query(ProjectAssignment)
        .filter(ProjectAssignment.project_id == project_id)
        .all()
    ]

    rows = database.query(Staff).all()

    return [
        {
            "id": s.id,
            "full_name": s.full_name,
            "username": s.user.username
        }
        for s in rows
        if s.id not in assigned_ids and s.user.is_active
    ]


# ASSIGN STAFF TO PROJECT
@router.post(
    "/{project_id}/assignments",
    status_code=status.HTTP_201_CREATED
)
def assign_staff(
    project_id: int,
    data: AssignStaffRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    staff_row = database.query(Staff).filter(
        Staff.id == data.staff_id
    ).first()

    if not staff_row:
        raise HTTPException(status_code=404, detail="Staff not found")

    if not staff_row.user.is_active:
        raise HTTPException(
            status_code=400,
            detail="This staff account is deactivated"
        )

    exists = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == data.staff_id,
    ).first()

    if exists:
        raise HTTPException(
            status_code=400,
            detail="Staff already assigned to this project"
        )

    database.add(
        ProjectAssignment(
            project_id=project_id,
            staff_id=data.staff_id
        )
    )

    create_notification(
        database,
        staff_row.user_id,
        "New Project Assignment",
        f"You have been assigned to project '{project.name}' at {project.location}.",
    )

    database.commit()

    return {"message": "Staff assigned"}


# REMOVE STAFF FROM PROJECT
@router.delete("/{project_id}/assignments/{assignment_id}")
def remove_assignment(
    project_id: int,
    assignment_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    assignment = database.query(ProjectAssignment).filter(
        ProjectAssignment.id == assignment_id,
        ProjectAssignment.project_id == project_id,
    ).first()

    if not assignment:
        raise HTTPException(
            status_code=404,
            detail="Assignment not found"
        )

    database.delete(assignment)
    database.commit()

    return {"message": "Staff removed from project"}
