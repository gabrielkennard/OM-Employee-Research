from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from app.database.db import Base

class Ticket(Base):
    __tablename__ = "tickets"

    id = Column(Integer, primary_key=True, index=True)
    
    # Ticket details
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String, nullable=True)
    
    # Priority levels: P1=Critical, P2=High, P3=Medium, P4=Low
    priority = Column(String, default="P3")
    
    # SLA deadline in hours per priority level
    # P1=4hrs, P2=8hrs, P3=24hrs, P4=72hrs
    sla_hours = Column(Integer, default=24)
    sla_deadline = Column(DateTime, nullable=True)
    sla_breached = Column(Boolean, default=False)
    
    # Reporter info
    reporter_name = Column(String, nullable=False)
    reporter_contact = Column(String, nullable=False)
    reporter_department = Column(String, nullable=True)
    
    # Assignment
    assigned_to = Column(String, nullable=True)
    
    # Status tracking
    status = Column(String, default="open")  # open, in_progress, resolved, closed
    
    # Resolution
    resolution = Column(Text, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    resolved_at = Column(DateTime, nullable=True)


class TicketHistory(Base):
    __tablename__ = "ticket_history"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False)
    
    # What changed
    action = Column(String, nullable=False)    # e.g. "status_changed", "assigned", "resolved"
    old_value = Column(String, nullable=True)  # previous value
    new_value = Column(String, nullable=True)  # new value
    changed_by = Column(String, nullable=True) # who made the change
    
    changed_at = Column(DateTime, default=func.now())