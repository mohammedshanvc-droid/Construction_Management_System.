from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_database
from models import User, Customer, Project, ProjectStage, Payment
from utils.dependencies import require_role

router = APIRouter(prefix="/customer", tags=["Customer"])


@router.get("/dashboard-data")
def customer_dashboard_data(user: User = Depends(require_role("customer"))):
    return {"message": f"Welcome to your dashboard, {user.username}"}


@router.get("/projects")
def my_projects(
    user: User = Depends(require_role("customer")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(Customer.user_id == user.id).first()
    if not customer_row:
        return []

    projects = database.query(Project).filter(Project.customer_id == customer_row.id).all()
    result = []
    for p in projects:
        stages = database.query(ProjectStage).filter(ProjectStage.project_id == p.id).all()
        done = sum(1 for s in stages if s.status == "Completed")
        percent = round(done * 100 / len(stages)) if stages else 0
        result.append({
            "id": p.id,
            "name": p.name,
            "location": p.location,
            "status": p.status,
            "budget": p.budget,
            "progress_percent": percent,
            "stages": [
                {"stage_no": s.stage_no, "name": s.name, "status": s.status}
                for s in sorted(stages, key=lambda s: s.stage_no)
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
        .all()
    )

    return [
        {
            "id": payment.id,
            "project_name": payment.project.name,
            "title": payment.title,
            "amount": payment.amount,
            "status": payment.status,
            "rejection_reason": payment.rejection_reason,
        }
        for payment in payments
    ]
    
    
    
    