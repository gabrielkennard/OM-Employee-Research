from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.notification import Notification
from pydantic import BaseModel
from typing import Optional

router = APIRouter()

# ─── Schemas ───────────────────────────────────────────────────

class NotificationCreate(BaseModel):
    recipient_username: str
    title: str
    message: str
    notification_type: str
    related_id: Optional[int] = None
    related_type: Optional[str] = None

# ─── Helper function (used by other routes) ────────────────────

def create_notification(db: Session, recipient: str, title: str,
                        message: str, notif_type: str,
                        related_id: int = None, related_type: str = None):
    notif = Notification(
        recipient_username=recipient,
        title=title,
        message=message,
        notification_type=notif_type,
        related_id=related_id,
        related_type=related_type
    )
    db.add(notif)
    db.commit()
    return notif

# ─── Routes ────────────────────────────────────────────────────

# GET notifications for a user
@router.get("/{username}")
def get_notifications(
    username: str,
    unread_only: Optional[bool] = False,
    db: Session = Depends(get_db)
):
    query = db.query(Notification).filter(
        Notification.recipient_username == username
    )

    if unread_only:
        query = query.filter(Notification.is_read == False)

    notifications = query.order_by(
        Notification.created_at.desc()
    ).limit(20).all()

    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "notification_type": n.notification_type,
            "related_id": n.related_id,
            "related_type": n.related_type,
            "is_read": n.is_read,
            "created_at": n.created_at
        }
        for n in notifications
    ]

# GET unread count for a user
@router.get("/{username}/count")
def get_unread_count(username: str, db: Session = Depends(get_db)):
    count = db.query(Notification).filter(
        Notification.recipient_username == username,
        Notification.is_read == False
    ).count()
    return {"unread_count": count}

# MARK a notification as read
@router.put("/{notification_id}/read")
def mark_as_read(notification_id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(
        Notification.id == notification_id
    ).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return {"message": "Marked as read"}

# MARK ALL notifications as read for a user
@router.put("/{username}/read-all")
def mark_all_read(username: str, db: Session = Depends(get_db)):
    db.query(Notification).filter(
        Notification.recipient_username == username,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read"}