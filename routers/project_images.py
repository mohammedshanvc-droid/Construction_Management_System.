from datetime import date
from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from database import get_database
from models import Customer, Project, ProjectAssignment, ProjectImage, Staff, User
from utils.dependencies import require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/project-images", tags=["Project Images"])

UPLOAD_DIR = Path("uploads/project_images")
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".avif"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


def _verify_staff_project(database: Session, user_id: int, project_id: int) -> None:
    staff_row = database.query(Staff).filter(Staff.user_id == user_id).first()
    assigned = staff_row and database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == staff_row.id,
    ).first()
    if not assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this project")


def _serialize_image(img: ProjectImage) -> dict:
    return {
        "id": img.id,
        "project_id": img.project_id,
        "project_name": img.project.name if img.project else "",
        "customer_name": img.project.customer.full_name if img.project and img.project.customer else "",
        "title": img.title,
        "image_url": img.image_path,
        "uploaded_at": img.uploaded_at.isoformat() if img.uploaded_at else "",
        "uploaded_by": img.uploaded_by.username if img.uploaded_by else "",
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_project_image(
    project_id: int = Form(...),
    title: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_role("staff", "admin")),
    database: Session = Depends(get_database),
):
    clean_title = title.strip()
    if len(clean_title) < 2 or len(clean_title) > 120:
        raise HTTPException(
            status_code=400,
            detail="Image title must be between 2 and 120 characters",
        )

    project = database.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if user.role == "staff":
        _verify_staff_project(database, user.id, project.id)

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Allowed: JPG, JPEG, PNG, WEBP, AVIF",
        )

    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty")
    if len(contents) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Image size must be 5 MB or smaller")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{ext}"
    file_path = UPLOAD_DIR / filename
    file_path.write_bytes(contents)

    record = ProjectImage(
        project_id=project.id,
        uploaded_by_id=user.id,
        title=clean_title,
        image_path=f"/uploads/project_images/{filename}",
        uploaded_at=date.today(),
    )
    database.add(record)
    create_notification(
        database,
        project.customer.user_id,
        "New Property Photo Uploaded",
        f"A new photo '{clean_title}' has been uploaded for your project '{project.name}'.",
    )
    database.commit()
    database.refresh(record)

    return {"message": "Property photo uploaded", "image": _serialize_image(record)}


@router.get("")
def list_all_project_images(
    project_id: Optional[int] = Query(default=None),
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    query = database.query(ProjectImage)

    if user.role == "staff":
        staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
        if not staff_row:
            return []
        assigned_ids = [
            row[0]
            for row in database.query(ProjectAssignment.project_id)
            .filter(ProjectAssignment.staff_id == staff_row.id)
            .all()
        ]
        if not assigned_ids:
            return []
        query = query.filter(ProjectImage.project_id.in_(assigned_ids))

    if project_id is not None:
        if user.role == "staff":
            _verify_staff_project(database, user.id, project_id)
        query = query.filter(ProjectImage.project_id == project_id)

    images = query.order_by(ProjectImage.id.desc()).all()
    return [_serialize_image(img) for img in images]


@router.get("/project/{project_id}")
def list_project_images(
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
        _verify_staff_project(database, user.id, project.id)

    images = (
        database.query(ProjectImage)
        .filter(ProjectImage.project_id == project_id)
        .order_by(ProjectImage.id.desc())
        .all()
    )
    return [_serialize_image(img) for img in images]


@router.delete("/{image_id}")
def delete_project_image(
    image_id: int,
    user: User = Depends(require_role("staff", "admin")),
    database: Session = Depends(get_database),
):
    image = database.query(ProjectImage).filter(ProjectImage.id == image_id).first()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    if user.role == "staff":
        _verify_staff_project(database, user.id, image.project_id)

    disk_path = Path(image.image_path.lstrip("/"))
    database.delete(image)
    database.commit()

    if disk_path.exists() and disk_path.is_file():
        disk_path.unlink()

    return {"message": "Property photo deleted"}
