from datetime import date
from sqlalchemy.orm import Session

from models import Notification, ProjectAssignment, Staff, User


def create_notification(
    database: Session,
    user_id: int,
    title: str,
    message: str,
) -> Notification:
    """Queue a notification record for a single user."""
    notification = Notification(
        user_id=user_id,
        title=title[:150],
        message=message[:500],
        is_read=False,
        created_at=date.today(),
    )
    database.add(notification)
    return notification


def notify_project_staff(
    database: Session,
    project_id: int,
    title: str,
    message: str,
) -> None:
    """Notify every active staff member assigned to a project."""
    assignments = (
        database.query(ProjectAssignment)
        .join(Staff, ProjectAssignment.staff_id == Staff.id)
        .join(User, Staff.user_id == User.id)
        .filter(
            ProjectAssignment.project_id == project_id,
            User.is_active == True,
        )
        .all()
    )
    for assignment in assignments:
        create_notification(database, assignment.staff.user_id, title, message)


def notify_admins(
    database: Session,
    title: str,
    message: str,
) -> None:
    """Notify all active admin accounts."""
    admins = (
        database.query(User)
        .filter(User.role == "admin", User.is_active == True)
        .all()
    )
    for admin in admins:
        create_notification(database, admin.id, title, message)
