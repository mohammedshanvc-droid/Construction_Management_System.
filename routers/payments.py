from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_database
from models import Payment, Project, ProjectAssignment, Staff, User
from schemas import PaymentCreateRequest, PaymentDecisionRequest
from utils.dependencies import require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/admin/payments", tags=["Payments"])


def _verify_staff_project(database: Session, user_id: int, project_id: int) -> None:
    staff_row = database.query(Staff).filter(Staff.user_id == user_id).first()
    assigned = staff_row and database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == staff_row.id,
    ).first()
    if not assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this project")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_payment(
    data: PaymentCreateRequest,
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(
        Project.id == data.project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if user.role == "staff":
        _verify_staff_project(database, user.id, project.id)

    payment = Payment(
        project_id=data.project_id,
        title=data.title,
        amount=data.amount,
        status="Pending",
    )

    database.add(payment)
    create_notification(
        database,
        project.customer.user_id,
        "New Payment Request",
        f"A payment request '{data.title}' for Rs. {data.amount:,} has been raised for {project.name}.",
    )
    database.commit()
    database.refresh(payment)

    return {
        "message": "Payment request created",
        "payment_id": payment.id,
        "status": payment.status,
    }


@router.get("")
def list_payments(
    project_id: Optional[int] = Query(default=None),
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    query = database.query(Payment)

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
        query = query.filter(Payment.project_id.in_(assigned_ids))

    if project_id is not None:
        query = query.filter(Payment.project_id == project_id)

    payments = query.order_by(Payment.id.desc()).all()

    return [
        {
            "id": p.id,
            "project_id": p.project_id,
            "project_name": p.project.name,
            "customer_name": p.project.customer.full_name,
            "title": p.title,
            "amount": p.amount,
            "status": p.status,
            "rejection_reason": p.rejection_reason,
        }
        for p in payments
    ]


@router.patch("/{payment_id}/decision")
def decide_payment(
    payment_id: int,
    data: PaymentDecisionRequest,
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    payment = database.query(Payment).filter(
        Payment.id == payment_id
    ).first()

    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    if user.role == "staff":
        _verify_staff_project(database, user.id, payment.project_id)

    if payment.status != "Pending":
        raise HTTPException(
            status_code=400,
            detail="Only pending payments can be updated",
        )

    rejection_reason = (data.rejection_reason or "").strip()
    if data.status == "Rejected" and not rejection_reason:
        raise HTTPException(
            status_code=400,
            detail="Rejection reason is required",
        )

    payment.status = data.status
    payment.rejection_reason = (
        rejection_reason if data.status == "Rejected" else None
    )
    payment.decided_by_id = user.id

    reason_note = f" Reason: {payment.rejection_reason}." if payment.rejection_reason else ""
    create_notification(
        database,
        payment.project.customer.user_id,
        f"Payment {data.status}",
        f"Payment '{payment.title}' (Rs. {payment.amount:,}) for {payment.project.name} was marked as {data.status}.{reason_note}",
    )

    database.commit()
    database.refresh(payment)

    return {
        "message": "Payment decision updated",
        "payment_id": payment.id,
        "status": payment.status,
    }
