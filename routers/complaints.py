
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import (
    User,
    Customer,
    Staff,
    Project,
    ProjectAssignment,
    Complaint,
)
from schemas import ComplaintCreate, ComplaintUpdate
from utils.dependencies import require_role
from utils.notifications import create_notification, notify_admins, notify_project_staff


router = APIRouter(prefix="/complaints", tags=["Complaints"])


def complaint_data(complaint):
    return {
        "id": complaint.id,
        "project_id": complaint.project_id,
        "project_name": complaint.project.name,
        "customer_id": complaint.customer_id,
        "customer_name": complaint.customer.full_name,
        "title": complaint.title,
        "description": complaint.description,
        "status": complaint.status,
        "response": complaint.response,
        "created_at": complaint.created_at,
    }


# Customer submits a complaint
@router.post("", status_code=status.HTTP_201_CREATED)
def create_complaint(
    data: ComplaintCreate,
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer = database.query(Customer).filter(
        Customer.user_id == user.id
    ).first()

    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")

    project = database.query(Project).filter(
        Project.id == data.project_id,
        Project.customer_id == customer.id,
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    complaint = Complaint(
        project_id=project.id,
        customer_id=customer.id,
        title=data.title,
        description=data.description,
        status="Pending",
        created_at=date.today(),
    )

    database.add(complaint)
    notify_project_staff(
        database,
        project.id,
        "New Customer Complaint",
        f"{customer.full_name} submitted complaint '{data.title}' for {project.name}.",
    )
    notify_admins(
        database,
        "New Customer Complaint",
        f"{customer.full_name} submitted complaint '{data.title}' for {project.name}.",
    )
    database.commit()
    database.refresh(complaint)

    return {
        "message": "Complaint submitted successfully",
        "complaint": complaint_data(complaint),
    }


# Customer views their own complaints
@router.get("/my")
def my_complaints(
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer = database.query(Customer).filter(
        Customer.user_id == user.id
    ).first()

    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")

    complaints = database.query(Complaint).filter(
        Complaint.customer_id == customer.id
    ).order_by(Complaint.id.desc()).all()

    return [complaint_data(c) for c in complaints]


# Admin views all complaints; staff views assigned project complaints
@router.get("")
def list_complaints(
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    query = database.query(Complaint)

    if user.role == "staff":
        staff = database.query(Staff).filter(
            Staff.user_id == user.id
        ).first()

        if not staff:
            raise HTTPException(status_code=404, detail="Staff profile not found")

        assigned_project_ids = database.query(
            ProjectAssignment.project_id
        ).filter(
            ProjectAssignment.staff_id == staff.id
        ).all()

        project_ids = [row[0] for row in assigned_project_ids]

        query = query.filter(Complaint.project_id.in_(project_ids))

    complaints = query.order_by(Complaint.id.desc()).all()

    return [complaint_data(c) for c in complaints]


# Admin or assigned staff updates a complaint
@router.patch("/{complaint_id}")
def update_complaint(
    complaint_id: int,
    data: ComplaintUpdate,
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    complaint = database.query(Complaint).filter(
        Complaint.id == complaint_id
    ).first()

    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if user.role == "staff":
        staff = database.query(Staff).filter(
            Staff.user_id == user.id
        ).first()

        if not staff:
            raise HTTPException(status_code=404, detail="Staff profile not found")

        assigned = database.query(ProjectAssignment).filter(
            ProjectAssignment.project_id == complaint.project_id,
            ProjectAssignment.staff_id == staff.id,
        ).first()

        if not assigned:
            raise HTTPException(
                status_code=403,
                detail="You are not assigned to this project",
            )

    if complaint.status in ("Resolved", "Rejected"):
        raise HTTPException(
            status_code=400,
            detail="This complaint has already been closed",
        )

    complaint.status = data.status
    complaint.response = data.response
    complaint.updated_by_id = user.id

    create_notification(
        database,
        complaint.customer.user_id,
        f"Complaint {complaint.status}",
        f"Your complaint '{complaint.title}' for {complaint.project.name} was updated to '{complaint.status}'.",
    )

    database.commit()
    database.refresh(complaint)

    return {
        "message": "Complaint updated successfully",
        "complaint": complaint_data(complaint),
    }
