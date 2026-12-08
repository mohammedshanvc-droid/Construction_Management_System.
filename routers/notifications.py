
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_database
from models import Notification, User
from utils.dependencies import get_current_user

router = APIRouter(prefix="/notifications", tags=["Notifications"])


# Get logged-in user's notifications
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

    return notifications


# Get unread notification count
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


# Mark one notification as read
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
