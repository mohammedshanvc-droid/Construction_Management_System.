from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import User, Staff, Customer, Project, ProjectStage, Payment, Complaint
from schemas import StaffCreateRequest, ProjectCreateRequest, StageUpdateRequest
from utils.dependencies import require_role
from utils.notifications import create_notification
from utils.security import hash_password
from models import User, Staff, Customer, Project, ProjectStage, Payment, Complaint,ProjectAssignment, ProgressUpdate, ProjectImage, Notification

router = APIRouter(prefix="/admin", tags=["Admin"])

PROJECT_STATUSES = ["Planning", "Active", "On hold", "Completed"]
STAGE_STATUSES = ["Pending", "In progress", "Completed"]
STAGE_NAMES = [
    "Planning and Design",
    "Site Preparation",
    "Foundation Work",
    "Basement Work",
    "Pillar and Wall Construction",
    "Roofing",
    "Electrical Work",
    "Plumbing Work",
    "Plastering",
    "Flooring",
    "Painting",
    "Final Inspection",
    "Project Completion",
]


def create_default_stages(database: Session, project_id: int):
    for number, name in enumerate(STAGE_NAMES, start=1):
        database.add(ProjectStage(
            project_id=project_id,
            stage_no=number,
            name=name,
            status="Pending",
        ))


@router.get("/dashboard")
def admin_dashboard(user: User = Depends(require_role("admin"))):
    return {"message": f"Welcome to the admin dashboard, {user.username}"}


@router.get("/stats")
def admin_stats(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    return {
        "customers": database.query(Customer).count(),
        "staff": database.query(Staff).count(),
        "projects": database.query(Project).count(),
        "active_projects": database.query(Project).filter(Project.status == "Active").count(),
        "pending_payments": database.query(Payment).filter(Payment.status == "Pending").count(),
        "open_complaints": database.query(Complaint).filter(Complaint.status.in_(["Pending", "In Progress"])).count(),
    }


@router.patch("/customers/{customer_id}/status")
def set_customer_status(
    customer_id: int,
    active: bool,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(Customer.id == customer_id).first()
    if not customer_row:
        raise HTTPException(status_code=404, detail="Customer not found")
    customer_row.user.is_active = active
    database.commit()
    return {"message": "Customer status updated", "is_active": active}


@router.get("/customers")
def list_customers(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Customer).all()
    return [
        {
            "id": c.id,
            "full_name": c.full_name,
            "username": c.user.username,
            "email": c.user.email,
            "phone": c.phone,
            "address": c.address or "",
            "is_active": c.user.is_active,
        }
        for c in rows
    ]


@router.get("/staff")
def list_staff(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Staff).all()
    return [
        {
            "id": s.id,
            "username": s.user.username,
            "full_name": s.full_name,
            "phone": s.phone,
            "designation": s.designation,
            "is_active": s.user.is_active,
        }
        for s in rows
    ]


@router.post("/staff", status_code=status.HTTP_201_CREATED)
def create_staff(
    data: StaffCreateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    existing = database.query(User).filter(
        (User.username == data.username) | (User.email == data.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")

    new_user = User(
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        role="staff",
    )
    database.add(new_user)
    database.flush()

    database.add(Staff(
        user_id=new_user.id,
        full_name=data.full_name,
        phone=data.phone,
        designation=data.designation,
    ))
    database.commit()
    return {"message": "Staff account created", "username": data.username}


@router.patch("/staff/{staff_id}/status")
def set_staff_status(
    staff_id: int,
    active: bool,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.id == staff_id).first()
    if not staff_row:
        raise HTTPException(status_code=404, detail="Staff not found")
    staff_row.user.is_active = active
    database.commit()
    return {"message": "Staff status updated", "is_active": active}




def _user_has_records(database, linked_user_id):
    checks = [
        database.query(ProgressUpdate).filter(ProgressUpdate.created_by_id == linked_user_id),
        database.query(ProjectImage).filter(ProjectImage.uploaded_by_id == linked_user_id),
        database.query(Payment).filter(Payment.decided_by_id == linked_user_id),
        database.query(Complaint).filter(Complaint.updated_by_id == linked_user_id),
    ]
    return any(query.first() is not None for query in checks)


@router.delete("/customers/{customer_id}")
def delete_customer(
    customer_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    customer_row = database.query(Customer).filter(Customer.id == customer_id).first()
    if not customer_row:
        raise HTTPException(status_code=404, detail="Customer not found")

    has_projects = database.query(Project).filter(Project.customer_id == customer_id).first() is not None
    has_complaints = database.query(Complaint).filter(Complaint.customer_id == customer_id).first() is not None
    if has_projects or has_complaints or _user_has_records(database, customer_row.user_id):
        raise HTTPException(
            status_code=409,
            detail="This customer has projects or records. Deactivate the account instead.",
        )

    linked_user = customer_row.user
    database.query(Notification).filter(Notification.user_id == linked_user.id).delete()
    database.delete(customer_row)
    database.delete(linked_user)
    database.commit()
    return {"message": "Customer deleted"}


@router.delete("/staff/{staff_id}")
def delete_staff(
    staff_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    staff_row = database.query(Staff).filter(Staff.id == staff_id).first()
    if not staff_row:
        raise HTTPException(status_code=404, detail="Staff not found")

    linked_user = staff_row.user
    linked_user_id = linked_user.id

    database.query(ProgressUpdate).filter(ProgressUpdate.created_by_id == linked_user_id).update(
        {"created_by_id": user.id}, synchronize_session=False
    )
    database.query(ProjectImage).filter(ProjectImage.uploaded_by_id == linked_user_id).update(
        {"uploaded_by_id": user.id}, synchronize_session=False
    )
    database.query(Payment).filter(Payment.decided_by_id == linked_user_id).update(
        {"decided_by_id": None}, synchronize_session=False
    )
    database.query(Complaint).filter(Complaint.updated_by_id == linked_user_id).update(
        {"updated_by_id": None}, synchronize_session=False
    )

    database.query(ProjectAssignment).filter(ProjectAssignment.staff_id == staff_id).delete(
        synchronize_session=False
    )
    database.query(Notification).filter(Notification.user_id == linked_user_id).delete(
        synchronize_session=False
    )

    database.delete(staff_row)
    database.delete(linked_user)
    database.commit()
    return {"message": "Staff deleted"}


@router.get("/projects")
def list_projects(
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    rows = database.query(Project).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "location": p.location,
            "budget": p.budget,
            "status": p.status,
            "customer_name": p.customer.full_name,
        }
        for p in rows
    ]


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_project(
    data: ProjectCreateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    customer = database.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    if data.status not in PROJECT_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid project status")

    project = Project(
        customer_id=customer.id,
        name=data.name,
        location=data.location,
        budget=data.budget,
        status=data.status,
    )
    database.add(project)
    database.flush()
    create_default_stages(database, project.id)
    create_notification(
        database,
        customer.user_id,
        "New Project Created",
        f"Your project '{project.name}' at {project.location} has been created ({project.status}).",
    )
    database.commit()
    return {"message": "Project created", "id": project.id}


@router.get("/projects/{project_id}/stages")
def project_stages(
    project_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Projects created before this update get their stages added on first view
    if database.query(ProjectStage).filter(ProjectStage.project_id == project.id).count() == 0:
        create_default_stages(database, project.id)
        database.commit()

    stages = (
        database.query(ProjectStage)
        .filter(ProjectStage.project_id == project.id)
        .order_by(ProjectStage.stage_no)
        .all()
    )
    return {
        "project": {
            "id": project.id,
            "name": project.name,
            "location": project.location,
            "status": project.status,
            "customer_name": project.customer.full_name,
        },
        "stages": [
            {"id": s.id, "stage_no": s.stage_no, "name": s.name, "status": s.status}
            for s in stages
        ],
    }


@router.patch("/stages/{stage_id}")
def update_stage(
    stage_id: int,
    data: StageUpdateRequest,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    stage = database.query(ProjectStage).filter(ProjectStage.id == stage_id).first()
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")
    if data.status not in STAGE_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid stage status")
    stage.status = data.status
    create_notification(
        database,
        stage.project.customer.user_id,
        "Construction Stage Updated",
        f"Stage '{stage.name}' for '{stage.project.name}' is now '{stage.status}'.",
    )
    database.commit()
    return {"message": "Stage updated", "status": stage.status}


@router.get("/projects/{project_id}/staff")
def get_project_staff(
    project_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == project_id).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    assignments = (
        database.query(ProjectAssignment)
        .filter(ProjectAssignment.project_id == project_id)
        .all()
    )

    return [
        {
            "id": assignment.staff.id,
            "full_name": assignment.staff.full_name,
            "username": assignment.staff.user.username,
            "designation": assignment.staff.designation,
        }
        for assignment in assignments
    ]


@router.post("/projects/{project_id}/assign-staff")
def assign_staff_to_project(
    project_id: int,
    staff_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    project = database.query(Project).filter(Project.id == project_id).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    staff = database.query(Staff).filter(Staff.id == staff_id).first()

    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")

    if not staff.user.is_active:
        raise HTTPException(status_code=400, detail="This staff account is inactive")

    existing = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == staff_id,
    ).first()

    if existing:
        raise HTTPException(status_code=409, detail="Staff is already assigned to this project")

    assignment = ProjectAssignment(
        project_id=project_id,
        staff_id=staff_id,
    )

    database.add(assignment)

    create_notification(
        database,
        staff.user_id,
        "New Project Assigned",
        f"You have been assigned to the project '{project.name}'.",
    )

    database.commit()

    return {
        "message": "Staff assigned successfully",
        "project_id": project_id,
        "staff_id": staff_id,
    }


@router.delete("/projects/{project_id}/assign-staff/{staff_id}")
def remove_staff_from_project(
    project_id: int,
    staff_id: int,
    user: User = Depends(require_role("admin")),
    database: Session = Depends(get_database),
):
    assignment = database.query(ProjectAssignment).filter(
        ProjectAssignment.project_id == project_id,
        ProjectAssignment.staff_id == staff_id,
    ).first()

    if not assignment:
        raise HTTPException(status_code=404, detail="Staff assignment not found")

    database.delete(assignment)
    database.commit()

    return {"message": "Staff removed from project successfully"}
