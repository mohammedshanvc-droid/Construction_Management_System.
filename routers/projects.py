from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_database
from models import User, Project
from schemas import ProjectUpdateRequest
from utils.dependencies import require_role

router = APIRouter(prefix="/admin/projects", tags=["Admin Projects"])

PROJECT_STATUSES = ["Planning", "Active", "On hold", "Completed"]


@router.patch("/{project_id}")
def update_project(
    project_id: int,
    data: ProjectUpdateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    changes = data.model_dump(exclude_none=True)
    if "status" in changes and changes["status"] not in PROJECT_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid project status")

    for field, value in changes.items():
        setattr(project, field, value)

    database.commit()
    return {"message": "Project updated", "id": project.id}