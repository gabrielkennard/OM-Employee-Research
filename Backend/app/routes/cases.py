import os
import requests as http_requests
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.case import Case
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.routes.notifications import create_notification

router = APIRouter()

#Schemas
class CaseCreate(BaseModel):
    reporter_name: str
    reporter_contact: str
    question: str
    category: Optional[str] = None

class CaseUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution: Optional[str] = None
    is_escalated: Optional[bool] = None


#Routes
#CREATE a new case (when AI can't answer)
@router.post("/")
def create_case(case: CaseCreate, db: Session = Depends(get_db)):
    new_case = Case(
        reporter_name=case.reporter_name,
        reporter_contact=case.reporter_contact,
        question=case.question,
        category=case.category
    )
    db.add(new_case)
    db.commit()
    db.refresh(new_case)
    return {"message": "Case logged successfully", "case_id": new_case.id}

#GET all cases (with optional filters)
@router.get("/")
def get_cases(
    status: Optional[str] = None,
    is_escalated: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Case)

    #Filter by status if provided (open, in_progress, resolved)
    if status:
        query = query.filter(Case.status == status)

    #Filter by escalated cases if provided
    if is_escalated is not None:
        query = query.filter(Case.is_escalated == is_escalated)

    cases = query.all()
    return [
        {
            "id": c.id,
            "reporter_name": c.reporter_name,
            "reporter_contact": c.reporter_contact,
            "question": c.question,
            "category": c.category,
            "status": c.status,
            "is_escalated": c.is_escalated,
            "assigned_to": c.assigned_to,
            "resolution": c.resolution,
            "created_at": c.created_at,
            "resolved_at": c.resolved_at
        }
        for c in cases
    ]

#GET a single case by ID
@router.get("/{case_id}")
def get_case(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return {
        "id": case.id,
        "reporter_name": case.reporter_name,
        "reporter_contact": case.reporter_contact,
        "question": case.question,
        "category": case.category,
        "status": case.status,
        "is_escalated": case.is_escalated,
        "assigned_to": case.assigned_to,
        "resolution": case.resolution,
        "created_at": case.created_at,
        "resolved_at": case.resolved_at
    }

#UPDATE a case (staff handles it)
@router.put("/{case_id}")
def update_case(case_id: int, data: CaseUpdate, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if data.status: case.status = data.status
    if data.assigned_to: case.assigned_to = data.assigned_to
    if data.resolution: case.resolution = data.resolution
    if data.is_escalated is not None: case.is_escalated = data.is_escalated

    #If status is resolved, record the time and update knowledge base
    if data.status == "resolved" and data.resolution:
        case.resolved_at = datetime.now()

        create_notification(
            db=db,
            recipient=case.reporter_contact,
            title=f"Case #{case_id} has been resolved",
            message=f"Your question '{case.question[:50]}...' has been resolved by our O&M team.",
            notif_type="case_resolved",
            related_id=case_id,
            related_type="case"
        )
        
        #Step 1: Add the Q&A to the knowledge base file
        try:
            kb_path = os.path.join(os.path.dirname(__file__), '..', '..', 'knowledge_base', 'om_faq.txt')
            kb_path = os.path.abspath(kb_path)
            
            #Create knowledge_base folder if it doesn't exist
            os.makedirs(os.path.dirname(kb_path), exist_ok=True)
            
            #Append new Q&A to the file
            with open(kb_path, 'a', encoding='utf-8') as f:
                f.write(f"\nQ: {case.question}\n")
                f.write(f"A: {data.resolution}\n")
            
            print(f"✅ Knowledge base updated with case #{case_id}")

        except Exception as e:
            print(f"⚠️ Could not update knowledge base file: {e}")

        #Step 2: Tell AnythingLLM to re-upload the updated file
        try:
            ANYTHINGLLM_URL = os.getenv("ANYTHINGLLM_URL")
            ANYTHINGLLM_API_KEY = os.getenv("ANYTHINGLLM_API_KEY")
            WORKSPACE_SLUG = os.getenv("WORKSPACE_SLUG")

            # Upload the updated file to AnythingLLM
            with open(kb_path, 'rb') as f:
                upload_response = http_requests.post(
                    f"{ANYTHINGLLM_URL}/api/v1/document/upload",
                    headers={"Authorization": f"Bearer {ANYTHINGLLM_API_KEY}"},
                    files={"file": ("om_faq.txt", f, "text/plain")},
                    timeout=30
                )
            
            print(f"📤 Upload response: {upload_response.status_code}")

            #Move document to workspace so it gets embedded
            if upload_response.status_code == 200:
                upload_data = upload_response.json()
                doc_name = upload_data.get('documents', [{}])[0].get('location', '')
                
                embed_response = http_requests.post(
                    f"{ANYTHINGLLM_URL}/api/v1/workspace/{WORKSPACE_SLUG}/update-embeddings",
                    headers={
                        "Authorization": f"Bearer {ANYTHINGLLM_API_KEY}",
                        "Content-Type": "application/json"
                    },
                    json={"adds": [doc_name], "deletes": []},
                    timeout=30
                )
                print(f"🧠 Embed response: {embed_response.status_code}")

        except Exception as e:
            print(f"⚠️ Could not sync with AnythingLLM: {e}")

    db.commit()
    return {"message": "Case updated successfully"}