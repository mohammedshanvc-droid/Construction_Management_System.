from typing import Optional
from datetime import date
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(max_length=100)
    password: str = Field(min_length=6, max_length=72)
    full_name: str = Field(max_length=100)
    phone: str = Field(max_length=20)


class LoginRequest(BaseModel):
    username: str
    password: str


class StaffCreateRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(max_length=100)
    password: str = Field(min_length=6, max_length=72)
    full_name: str = Field(max_length=100)
    phone: str = Field(max_length=20)
    designation: str = Field(max_length=50)


class ProjectCreateRequest(BaseModel):
    customer_id: int
    name: str = Field(min_length=3, max_length=100)
    location: str = Field(min_length=3, max_length=255)
    budget: int = Field(gt=0)
    status: str = Field(default="Planning", max_length=20)


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=100)
    location: Optional[str] = Field(default=None, min_length=3, max_length=255)
    budget: Optional[int] = Field(default=None, gt=0)
    status: Optional[str] = Field(default=None, max_length=20)


class StageUpdateRequest(BaseModel):
    status: str = Field(max_length=20)


class AssignStaffRequest(BaseModel):
    staff_id: int
    
    
    

class PaymentCreateRequest(BaseModel):
    project_id: int
    title: str = Field(min_length=3, max_length=100)
    amount: int = Field(gt=0)


class PaymentDecisionRequest(BaseModel):
    status: str = Field(pattern="^(Paid|Rejected)$")
    rejection_reason: Optional[str] = Field(default=None, max_length=255)
    
class ProgressUpdateCreate(BaseModel):
    project_id: int
    title: str = Field(min_length=3, max_length=100)
    description: str = Field(min_length=5, max_length=500)
    update_date: date


class MaterialCreate(BaseModel):
    project_id: int
    name: str = Field(min_length=2, max_length=100)
    quantity: int = Field(gt=0)
    unit: str = Field(min_length=1, max_length=20)
    price: int = Field(ge=0)
    supplier: Optional[str] = Field(default=None, max_length=100)
    
    
    
    
class ComplaintCreate(BaseModel):
    project_id: int
    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=10, max_length=1000)


class ComplaintUpdate(BaseModel):
    status: str = Field(
        pattern="^(In Progress|Resolved|Rejected)$"
    )
    response: Optional[str] = Field(
        default=None,
        max_length=1000
    )


class NotificationCreate(BaseModel):
    target: str = Field(pattern="^(user|customers|staff|all)$")
    user_id: Optional[int] = None
    title: str = Field(min_length=3, max_length=150)
    message: str = Field(min_length=5, max_length=500)
