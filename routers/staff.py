from fastapi import APIRouter, Depends

from models import User
from utils.dependencies import require_role

router = APIRouter(prefix="/staff", tags=["Staff"])


@router.get("/dashboard-data")
def staff_dashboard_data(user: User = Depends(require_role("staff"))):
    return {"message": f"Welcome to the staff dashboard, {user.username}"}