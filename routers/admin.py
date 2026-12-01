from fastapi import APIRouter , Depends

from models import User
from utils.dependencies import require_role

router=APIRouter(prefix="/admin",tags=["Admin"])

@router.get("/dashborad")
def admin_dashboard(user: User = Depends(require_role("admin"))):
        return {"message": f"Welcome to the admin dashboard, {user.username}"}