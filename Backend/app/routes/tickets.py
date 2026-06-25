from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.ticket import Ticket, TicketHistory
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
from app.models.notification import Notification
from app.routes.notifications import create_notification

router = APIRouter()

# SLA hours per priority level
SLA_HOURS = {
    "P1": 4,    # Critical — 4 hours
    "P2": 8,    # High — 8 hours
    "P3": 24,   # Medium — 24 hours
    "P4": 72,   # Low — 72 hours
}

# ─── Schemas ───────────────────────────────────────────────────

class TicketCreate(BaseModel):
    title: str
    description: str
    category: Optional[str] = None
    priority: Optional[str] = "P3"
    reporter_name: str
    reporter_contact: str
    reporter_department: Optional[str] = None

class TicketUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution: Optional[str] = None
    priority: Optional[str] = None

# ─── Routes ────────────────────────────────────────────────────

# CREATE a new ticket
@router.post("/")
def create_ticket(ticket: TicketCreate, db: Session = Depends(get_db)):
    # Calculate SLA deadline based on priority
    sla_hours = SLA_HOURS.get(ticket.priority, 24)
    sla_deadline = datetime.now() + timedelta(hours=sla_hours)

    new_ticket = Ticket(
        title=ticket.title,
        description=ticket.description,
        category=ticket.category,
        priority=ticket.priority,
        sla_hours=sla_hours,
        sla_deadline=sla_deadline,
        reporter_name=ticket.reporter_name,
        reporter_contact=ticket.reporter_contact,
        reporter_department=ticket.reporter_department,
    )
    db.add(new_ticket)
    db.commit()
    db.refresh(new_ticket)

    # Log the creation in history
    history = TicketHistory(
        ticket_id=new_ticket.id,
        action="created",
        new_value=ticket.priority,
        changed_by=ticket.reporter_name
    )
    db.add(history)
    db.commit()

    return {
        "message": "Ticket created successfully",
        "ticket_id": new_ticket.id,
        "sla_deadline": sla_deadline,
        "sla_hours": sla_hours
    }

# GET all tickets (with filters)
@router.get("/")
def get_tickets(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assigned_to: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Ticket)

    if status:
        query = query.filter(Ticket.status == status)
    if priority:
        query = query.filter(Ticket.priority == priority)
    if assigned_to:
        query = query.filter(Ticket.assigned_to == assigned_to)

    tickets = query.order_by(Ticket.created_at.desc()).all()

    # Check SLA breaches
    now = datetime.now()
    result = []
    for t in tickets:
        sla_breached = (
            t.sla_deadline and
            now > t.sla_deadline and
            t.status not in ["resolved", "closed"]
        )
        result.append({
            "id": t.id,
            "title": t.title,
            "description": t.description,
            "category": t.category,
            "priority": t.priority,
            "sla_hours": t.sla_hours,
            "sla_deadline": t.sla_deadline,
            "sla_breached": sla_breached,
            "reporter_name": t.reporter_name,
            "reporter_contact": t.reporter_contact,
            "reporter_department": t.reporter_department,
            "assigned_to": t.assigned_to,
            "status": t.status,
            "resolution": t.resolution,
            "created_at": t.created_at,
            "resolved_at": t.resolved_at,
        })
    return result

# GET single ticket with history
@router.get("/{ticket_id}")
def get_ticket(ticket_id: int, db: Session = Depends(get_db)):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    history = db.query(TicketHistory).filter(
        TicketHistory.ticket_id == ticket_id
    ).order_by(TicketHistory.changed_at.asc()).all()

    return {
        "id": ticket.id,
        "title": ticket.title,
        "description": ticket.description,
        "priority": ticket.priority,
        "sla_deadline": ticket.sla_deadline,
        "sla_breached": ticket.sla_breached,
        "status": ticket.status,
        "assigned_to": ticket.assigned_to,
        "resolution": ticket.resolution,
        "reporter_name": ticket.reporter_name,
        "reporter_contact": ticket.reporter_contact,
        "created_at": ticket.created_at,
        "resolved_at": ticket.resolved_at,
        "history": [
            {
                "action": h.action,
                "old_value": h.old_value,
                "new_value": h.new_value,
                "changed_by": h.changed_by,
                "changed_at": h.changed_at
            }
            for h in history
        ]
    }

# UPDATE a ticket
@router.put("/{ticket_id}")
def update_ticket(
    ticket_id: int,
    data: TicketUpdate,
    changed_by: Optional[str] = "system",
    db: Session = Depends(get_db)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    # Track changes in history
    if data.status and data.status != ticket.status:
        db.add(TicketHistory(
            ticket_id=ticket_id,
            action="status_changed",
            old_value=ticket.status,
            new_value=data.status,
            changed_by=changed_by
        ))
        ticket.status = data.status
        if data.status == "resolved":
            ticket.resolved_at = datetime.now()

        create_notification(
            db=db,
            recipient=ticket.reporter_contact,
            title=f"Ticket #{ticket_id} has been resolved",
            message=f"Your ticket '{ticket.title}' has been resolved. Resolution: {data.resolution or 'See ticket for details'}",
            notif_type="ticket_resolved",
            related_id=ticket_id,
            related_type="ticket"
        )

    if data.assigned_to and data.assigned_to != ticket.assigned_to:
        db.add(TicketHistory(
            ticket_id=ticket_id,
            action="assigned",
            old_value=ticket.assigned_to,
            new_value=data.assigned_to,
            changed_by=changed_by
        ))
        ticket.assigned_to = data.assigned_to

        create_notification(
            db=db,
            recipient=data.assigned_to,
            title=f"Ticket #{ticket_id} assigned to you",
            message=f"You have been assigned ticket: {ticket.title} (Priority: {ticket.priority})",
            notif_type="ticket_assigned",
            related_id=ticket_id,
            related_type="ticket"
        )

    if data.priority and data.priority != ticket.priority:
        db.add(TicketHistory(
            ticket_id=ticket_id,
            action="priority_changed",
            old_value=ticket.priority,
            new_value=data.priority,
            changed_by=changed_by
        ))
        ticket.priority = data.priority
        # Recalculate SLA deadline
        ticket.sla_hours = SLA_HOURS.get(data.priority, 24)
        ticket.sla_deadline = datetime.now() + timedelta(hours=ticket.sla_hours)

    if data.resolution:
        ticket.resolution = data.resolution

    db.commit()
    return {"message": "Ticket updated successfully"}