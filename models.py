from sqlalchemy import Column, Integer, String, Boolean, Enum, ForeignKey, UniqueConstraint, Date
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(
        Enum("customer", "staff", "admin", name="user_role"),
        nullable=False,
    )
    is_active = Column(Boolean, default=True, nullable=False)

    customer = relationship("Customer", back_populates="user", uselist=False)
    staff = relationship("Staff", back_populates="user", uselist=False)


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    address = Column(String(255))

    user = relationship("User", back_populates="customer")


class Staff(Base):
    __tablename__ = "staff"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    designation = Column(String(50))

    user = relationship("User", back_populates="staff")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    name = Column(String(100), nullable=False)
    location = Column(String(255), nullable=False)
    budget = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False, default="Planning")

    customer = relationship("Customer")
    stages = relationship(
        "ProjectStage",
        back_populates="project",
        order_by="ProjectStage.stage_no",
        cascade="all, delete-orphan",
    )
    assignments = relationship(
        "ProjectAssignment",
        back_populates="project",
        cascade="all, delete-orphan",
    )


class ProjectStage(Base):
    __tablename__ = "project_stages"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    stage_no = Column(Integer, nullable=False)
    name = Column(String(100), nullable=False)
    status = Column(String(20), nullable=False, default="Pending")

    project = relationship("Project", back_populates="stages")


class ProjectAssignment(Base):
    __tablename__ = "project_assignments"
    __table_args__ = (UniqueConstraint("project_id", "staff_id", name="uq_project_staff"),)

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    staff_id = Column(Integer, ForeignKey("staff.id"), nullable=False)

    project = relationship("Project", back_populates="assignments")
    staff = relationship("Staff")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(100), nullable=False)
    amount = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False, default="Pending")
    rejection_reason = Column(String(255))
    decided_by_id = Column(Integer, ForeignKey("users.id"))

    project = relationship("Project")
    
    
    
class ProgressUpdate(Base):
    __tablename__ = "progress_updates"
    

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(100), nullable=False)
    description = Column(String(500), nullable=False)
    update_date = Column(Date, nullable=False)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    project = relationship("Project")



class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    name = Column(String(100), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit = Column(String(20), nullable=False)
    price = Column(Integer, nullable=False)
    supplier = Column(String(100))

    project = relationship("Project")




class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    title = Column(String(150), nullable=False)
    description = Column(String(1000), nullable=False)
    status = Column(
        Enum(
            "Pending",
            "In Progress",
            "Resolved",
            "Rejected",
            name="complaint_status",
        ),
        nullable=False,
        default="Pending",
    )
    response = Column(String(1000))
    created_at = Column(Date, nullable=False)
    updated_by_id = Column(Integer, ForeignKey("users.id"))

    project = relationship("Project")
    customer = relationship("Customer")
    updated_by = relationship("User")
    
    
    
    
class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    title = Column(String(150), nullable=False)
    message = Column(String(500), nullable=False)

    is_read = Column(Boolean, nullable=False, default=False)

    created_at = Column(Date, nullable=False)

    user = relationship("User")


class ProjectImage(Base):
    __tablename__ = "project_images"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(120), nullable=False)
    image_path = Column(String(255), nullable=False)
    uploaded_at = Column(Date, nullable=False)

    project = relationship("Project")
    uploaded_by = relationship("User")

