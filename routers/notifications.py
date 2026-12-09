from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_database
from models import Notification, User
from schemas import NotificationCreate
from utils.dependencies import get_current_user, require_role
from utils.notifications import create_notification

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("")
def get_notifications(
    database: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
):
    notifications = (
        database.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.id.desc())
        .all()
    )

    return [
        {
            "id": n.id,
            "user_id": n.user_id,
            "title": n.title,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else "",
        }
        for n in notifications
    ]


@router.get("/unread-count")
def get_unread_count(
    database: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
):
    count = (
        database.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read == False,
        )
        .count()
    )

    return {"unread_count": count}


@router.get("/recipients")
def list_notification_recipients(
    database: Session = Depends(get_database),
    _: User = Depends(require_role("admin")),
):
    users = (
        database.query(User)
        .filter(User.is_active == True, User.role.in_(["customer", "staff"]))
        .order_by(User.role, User.username)
        .all()
    )
    result = []
    for u in users:
        full_name = ""
        if u.role == "customer" and u.customer:
            full_name = u.customer.full_name
        elif u.role == "staff" and u.staff:
            full_name = u.staff.full_name
        result.append(
            {
                "id": u.id,
                "username": u.username,
                "role": u.role,
                "label": f"{full_name} ({u.username})" if full_name else u.username,
            }
        )
    return result


@router.post("", status_code=status.HTTP_201_CREATED)
def send_notification(
    data: NotificationCreate,
    database: Session = Depends(get_database),
    _: User = Depends(require_role("admin")),
):
    recipients = []
    if data.target == "user":
        if not data.user_id:
            raise HTTPException(status_code=400, detail="Please select a recipient user")
        user = (
            database.query(User)
            .filter(User.id == data.user_id, User.is_active == True)
            .first()
        )
        if not user:
            raise HTTPException(status_code=404, detail="Recipient user not found")
        recipients = [user]
    elif data.target == "customers":
        recipients = (
            database.query(User)
            .filter(User.role == "customer", User.is_active == True)
            .all()
        )
    elif data.target == "staff":
        recipients = (
            database.query(User)
            .filter(User.role == "staff", User.is_active == True)
            .all()
        )
    else:
        recipients = (
            database.query(User)
            .filter(User.role.in_(["customer", "staff"]), User.is_active == True)
            .all()
        )

    if not recipients:
        raise HTTPException(status_code=400, detail="No active recipients found for target")

    for user in recipients:
        create_notification(database, user.id, data.title, data.message)

    database.commit()
    return {
        "message": f"Notification sent to {len(recipients)} recipient(s)",
        "count": len(recipients),
    }


@router.patch("/{notification_id}/read")
def mark_notification_as_read(
    notification_id: int,
    database: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
):
    notification = (
        database.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
        .first()
    )

    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.is_read = True
    database.commit()

    return {"message": "Notification marked as read"}


@router.patch("/read-all")
def mark_all_notifications_as_read(
    database: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
):
    database.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,
    ).update({"is_read": True})

    database.commit()

    return {"message": "All notifications marked as read"}
