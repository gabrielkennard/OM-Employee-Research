from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.case import Case
from pydantic import BaseModel
from typing import Optional
import requests
import re
import os
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

ANYTHINGLLM_URL = os.getenv("ANYTHINGLLM_URL")
ANYTHINGLLM_API_KEY = os.getenv("ANYTHINGLLM_API_KEY")
WORKSPACE_SLUG = os.getenv("WORKSPACE_SLUG")

#Schemas

class ChatRequest(BaseModel):
    question: str
    reporter_name: str
    reporter_contact: str

#Routes

#CHAT endpoint — user asks a question
@router.post("/")
def chat(request: ChatRequest, db: Session = Depends(get_db)):
    
    #Step 1: Send the question to AnythingLLM
    try:
        print(f"Using API key: {ANYTHINGLLM_API_KEY[:8]}...")
        response = requests.post(
            f"{ANYTHINGLLM_URL}/api/v1/workspace/{WORKSPACE_SLUG}/chat",
            headers={
                "Authorization": f"Bearer {ANYTHINGLLM_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "message": request.question,
                "mode": "query"
            },
            timeout=300
        )

        #DEBUG: print what we got back
        print("=== DEBUG ===")
        print("Status code:", response.status_code)
        print("Response text:", response.text)
        print("=============")

        data = response.json()
        ai_answer = data.get("textResponse", "")
        import re
        ai_answer = re.sub(r'<think>.*?</think>', '', ai_answer, flags=re.DOTALL).strip()
        sources = data.get("sources", [])

        #Step 2: Check if AI found a good answer, If no sources were found, the AI was guessing — log it as a case
        if not sources or len(sources) == 0:
            # Log as unresolved case
            new_case = Case(
                reporter_name=request.reporter_name,
                reporter_contact=request.reporter_contact,
                question=request.question,
                status="open",
                is_escalated=True
            )
            db.add(new_case)
            db.commit()

            return {
                "answer": ai_answer,
                "confidence": "low",
                "case_logged": True,
                "message": "Our AI wasn't fully confident. Your question has been logged and an O&M staff member will follow up with you."
            }

        #Step 3: AI found a good answer — return it
        return {
            "answer": ai_answer,
            "confidence": "high",
            "case_logged": False,
            "sources": [s.get("title", "") for s in sources]
        }

    except Exception as e:
        print(f"❌ Chat error: {type(e).__name__}: {str(e)}")
        new_case = Case(
            reporter_name=request.reporter_name,
            reporter_contact=request.reporter_contact,
            question=request.question,
            status="open",
            is_escalated=True
        )
        db.add(new_case)
        db.commit()

        return {
            "answer": "Sorry, I am unable to process your question right now.",
            "confidence": "error",
            "case_logged": True,
            "message": "Your question has been logged. An O&M staff member will contact you shortly."
        }