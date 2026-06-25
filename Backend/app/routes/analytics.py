from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from app.database.db import get_db
from app.models.case import Case
from app.models.ticket import Ticket
from datetime import datetime, timedelta

router = APIRouter()

@router.get("/summary")
def get_summary(db: Session = Depends(get_db)):
    # ── Case statistics ──────────────────────────────
    total_cases = db.query(Case).count()
    open_cases = db.query(Case).filter(Case.status == "open").count()
    resolved_cases = db.query(Case).filter(Case.status == "resolved").count()

    # AI vs manual resolution rate
    ai_resolved = db.query(Case).filter(
        Case.status == "resolved",
        Case.is_escalated == False
    ).count()
    manual_resolved = db.query(Case).filter(
        Case.status == "resolved",
        Case.is_escalated == True
    ).count()

    # Average resolution time for cases (in hours)
    resolved = db.query(Case).filter(
        Case.status == "resolved",
        Case.resolved_at != None
    ).all()
    
    avg_resolution_hours = 0
    if resolved:
        total_hours = sum([
            (c.resolved_at - c.created_at).total_seconds() / 3600
            for c in resolved
            if c.resolved_at and c.created_at
        ])
        avg_resolution_hours = round(total_hours / len(resolved), 2)

    # ── Ticket statistics ────────────────────────────
    total_tickets = db.query(Ticket).count()
    open_tickets = db.query(Ticket).filter(Ticket.status == "open").count()
    resolved_tickets = db.query(Ticket).filter(Ticket.status == "resolved").count()

    # SLA breach count
    now = datetime.now()
    breached_tickets = db.query(Ticket).filter(
        Ticket.sla_deadline < now,
        Ticket.status.notin_(["resolved", "closed"])
    ).count()

    # Tickets by priority
    priority_counts = {}
    for priority in ["P1", "P2", "P3", "P4"]:
        count = db.query(Ticket).filter(Ticket.priority == priority).count()
        priority_counts[priority] = count

    # ── Daily case volume (last 7 days) ──────────────
    daily_cases = []
    for i in range(6, -1, -1):
        day = datetime.now() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59, microsecond=999999)
        
        count = db.query(Case).filter(
            Case.created_at >= day_start,
            Case.created_at <= day_end
        ).count()
        
        daily_cases.append({
            "date": day.strftime("%m/%d"),
            "cases": count
        })

    # ── Daily ticket volume (last 7 days) ────────────
    daily_tickets = []
    for i in range(6, -1, -1):
        day = datetime.now() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59, microsecond=999999)

        count = db.query(Ticket).filter(
            Ticket.created_at >= day_start,
            Ticket.created_at <= day_end
        ).count()

        daily_tickets.append({
            "date": day.strftime("%m/%d"),
            "tickets": count
        })

    # ── Cases by category ────────────────────────────
    category_data = db.query(
        Case.category,
        func.count(Case.id).label("count")
    ).group_by(Case.category).all()

    categories = [
        {"category": c.category or "Uncategorized", "count": c.count}
        for c in category_data
    ]

    return {
        "cases": {
            "total": total_cases,
            "open": open_cases,
            "resolved": resolved_cases,
            "ai_resolved": ai_resolved,
            "manual_resolved": manual_resolved,
            "avg_resolution_hours": avg_resolution_hours,
        },
        "tickets": {
            "total": total_tickets,
            "open": open_tickets,
            "resolved": resolved_tickets,
            "sla_breached": breached_tickets,
            "by_priority": priority_counts,
        },
        "daily_cases": daily_cases,
        "daily_tickets": daily_tickets,
        "categories": categories,
    }