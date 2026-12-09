from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Project, Material, Staff, ProjectAssignment, Customer
from schemas import MaterialCreate
from utils.dependencies import require_role

router = APIRouter(prefix="/materials", tags=["Materials"])


@router.post("", status_code=status.HTTP_201_CREATED)
def add_material(
    data: MaterialCreate,
    user: User = Depends(require_role("admin", "staff")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == data.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Staff can only add materials to projects they are assigned to
    if user.role == "staff":
        staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
        assigned = staff_row and database.query(ProjectAssignment).filter(
            ProjectAssignment.project_id == project.id,
            ProjectAssignment.staff_id == staff_row.id,
        ).first()
        if not assigned:
            raise HTTPException(status_code=403, detail="You are not assigned to this project")

    material = Material(
        project_id=project.id,
        name=data.name,
        quantity=data.quantity,
        unit=data.unit,
        price=data.price,
        supplier=data.supplier,
    )
    database.add(material)
    database.commit()
    return {"message": "Material added", "id": material.id}


@router.get("/project/{project_id}")
def list_materials(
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
        staff_row = database.query(Staff).filter(Staff.user_id == user.id).first()
        assigned = staff_row and database.query(ProjectAssignment).filter(
            ProjectAssignment.project_id == project.id,
            ProjectAssignment.staff_id == staff_row.id,
        ).first()
        if not assigned:
            raise HTTPException(status_code=403, detail="You are not assigned to this project")

    materials = database.query(Material).filter(Material.project_id == project_id).all()
    return [
        {
            "id": m.id,
            "name": m.name,
            "quantity": m.quantity,
            "unit": m.unit,
            "price": m.price,
            "supplier": m.supplier or "",
        }
        for m in materials
    ]