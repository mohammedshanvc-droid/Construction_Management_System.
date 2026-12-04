from fastapi import APIRouter, Depends

from models import User
from utils.dependencies import require_role

router = APIRouter(prefix="/customer", tags=["Customer"])


@router.get("/dashboard-data")
def customer_dashboard_data(user: User = Depends(require_role("customer"))):
    return {"message": f"Welcome to your dashboard, {user.username}"}