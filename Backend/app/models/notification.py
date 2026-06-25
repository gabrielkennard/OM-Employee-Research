from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.database.db import Base

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    
    # Who receives this notification
    recipient_username = Column(String, nullable=False)
    
    # Notification content
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    
    # Type: ticket_assigned, ticket_resolved, ticket_created, case_resolved, sla_breach
    notification_type = Column(String, nullable=False)
    
    # Reference to related item
    related_id = Column(Integer, nullable=True)    # ticket or case ID
    related_type = Column(String, nullable=True)   # "ticket" or "case"
    
    # Status
    is_read = Column(Boolean, default=False)
    
    # Timestamp
    created_at = Column(DateTime, default=func.now())