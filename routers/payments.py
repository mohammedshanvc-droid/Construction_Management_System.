
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Project, Payment
from schemas import PaymentCreateRequest, PaymentDecisionRequest
from utils.dependencies import require_role

router = APIRouter(prefix="/admin/payments", tags=["Payments"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_payment(
    data: PaymentCreateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(
        Project.id == data.project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    payment = Payment(
        project_id=data.project_id,
        title=data.title,
        amount=data.amount,
        status="Pending",
    )

    database.add(payment)
    database.commit()
    database.refresh(payment)

    return {
        "message": "Payment request created",
        "payment_id": payment.id,
        "status": payment.status,
    }


@router.get("")
def list_payments(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    payments = database.query(Payment).all()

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
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    payment = database.query(Payment).filter(
        Payment.id == payment_id
    ).first()

    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    if payment.status != "Pending":
        raise HTTPException(
            status_code=400,
            detail="Only pending payments can be updated",
        )

    if data.status == "Rejected" and not data.rejection_reason:
        raise HTTPException(
            status_code=400,
            detail="Rejection reason is required",
        )

    payment.status = data.status
    payment.rejection_reason = (
        data.rejection_reason if data.status == "Rejected" else None
    )
    payment.decided_by_id = user.id

    database.commit()
    database.refresh(payment)

    return {
        "message": "Payment decision updated",
        "payment_id": payment.id,
        "status": payment.status,
    }
