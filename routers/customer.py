
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_database
from models import (
    User,
    Customer,
    Project,
    ProjectStage,
    Payment,
    ProjectImage,
)
from utils.dependencies import require_role

router = APIRouter(prefix="/customer", tags=["Customer"])


@router.get("/dashboard-data")
def customer_dashboard_data(
    user: User = Depends(require_role("customer"))
):
    return {
        "message": f"Welcome to your dashboard, {user.username}"
    }


@router.get("/projects")
def my_projects(
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(
        Customer.user_id == user.id
    ).first()

    if not customer_row:
        return []

    projects = database.query(Project).filter(
        Project.customer_id == customer_row.id
    ).all()

    result = []

    for project in projects:
        stages = database.query(ProjectStage).filter(
            ProjectStage.project_id == project.id
        ).all()

        completed = sum(
            1 for stage in stages
            if stage.status == "Completed"
        )

        progress_percent = (
            round(completed * 100 / len(stages))
            if stages else 0
        )

        result.append({
            "id": project.id,
            "name": project.name,
            "location": project.location,
            "status": project.status,
            "budget": project.budget,
            "progress_percent": progress_percent,
            "stages": [
                {
                    "stage_no": stage.stage_no,
                    "name": stage.name,
                    "status": stage.status,
                }
                for stage in sorted(
                    stages,
                    key=lambda item: item.stage_no
                )
            ],
        })

    return result


@router.get("/payments")
def my_payments(
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(
        Customer.user_id == user.id
    ).first()

    if not customer_row:
        return []

    payments = (
        database.query(Payment)
        .join(Project, Payment.project_id == Project.id)
        .filter(Project.customer_id == customer_row.id)
        .order_by(Payment.id.desc())
        .all()
    )

    if not payments:
        return []

    project_ids = list({
        payment.project_id
        for payment in payments
    })

    image_rows = (
        database.query(ProjectImage)
        .filter(ProjectImage.project_id.in_(project_ids))
        .order_by(
            ProjectImage.uploaded_at.desc(),
            ProjectImage.id.desc()
        )
        .all()
    )

    project_images = {}

    for image in image_rows:
        if image.project_id not in project_images:
            project_images[image.project_id] = image.image_path

    result = []

    for payment in payments:
        project = payment.project

        result.append({
            "id": payment.id,
            "project_id": payment.project_id,
            "project_name": project.name if project else "Unknown Project",
            "project_image_url": project_images.get(payment.project_id),
            "title": payment.title,
            "amount": payment.amount,
            "status": payment.status,
            "rejection_reason": payment.rejection_reason,
        })

    return result





@router.get("/me")
def get_my_profile(
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(Customer.user_id == user.id).first()
    return {
        "username": user.username,
        "full_name": customer_row.full_name if customer_row else user.username,
    }