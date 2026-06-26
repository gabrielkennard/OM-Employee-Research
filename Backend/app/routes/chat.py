from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.case import Case
from pydantic import BaseModel
from typing import Optional, List
import requests
import re
import os
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()
def expand_query(question: str) -> str:
    """Expand user query with related keywords to improve RAG retrieval"""
    # Keyword mapping for common O&M topics
    expansions = {
        "frozen": "account frozen locked suspended unable login unfreeze",
        "password": "password reset forgot change credentials login",
        "vpn": "vpn virtual private network connect remote access",
        "slow": "slow performance speed system lagging browser",
        "virus": "virus malware infected security threat disconnect",
        "access": "access permission denied request approval system",
        "outage": "outage down system failure emergency report",
        "error": "error message screenshot report portal",
        "hours": "support hours helpdesk available time emergency",
        "login": "login unable cannot access credentials username password",
    }
    
    expanded = question
    question_lower = question.lower()
    
    for keyword, expansion in expansions.items():
        if keyword in question_lower:
            expanded = f"{question} {expansion}"
            break
    
    return expanded

ANYTHINGLLM_URL = os.getenv("ANYTHINGLLM_URL")
ANYTHINGLLM_API_KEY = os.getenv("ANYTHINGLLM_API_KEY")
WORKSPACE_SLUG = os.getenv("WORKSPACE_SLUG")

# ── Schemas ───────────────────────────────────────────────────

class ConversationMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    question: str
    reporter_name: str
    reporter_contact: str
    conversation_history: List[ConversationMessage] = []

# ── Routes ────────────────────────────────────────────────────

@router.post("/")
def chat(request: ChatRequest, db: Session = Depends(get_db)):

    try:
        print(f"Using API key: {ANYTHINGLLM_API_KEY[:8]}...")

        # Step 1: Build message with conversation history
        if request.conversation_history:
            history_text = "\n".join([
                f"{'User' if msg.role == 'user' else 'Assistant'}: {msg.content}"
                for msg in request.conversation_history[-6:]
            ])
            expanded_question = expand_query(request.question)
            full_message = f"""Previous conversation:
{history_text}

Current question: {expanded_question}"""
        else:
            expanded_question = expand_query(request.question)
            full_message = expanded_question

        # Step 2: Send to AnythingLLM
        llm_response = requests.post(
            f"{ANYTHINGLLM_URL}/api/v1/workspace/{WORKSPACE_SLUG}/chat",
            headers={
                "Authorization": f"Bearer {ANYTHINGLLM_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "message": full_message,
                "mode": "query",
                "temperature": 0.3,
                "systemPrompt": """You are a professional Operations and Maintenance (O&M) digital assistant. Your name is OM Assistant.

                IMPORTANT: Only answer based on the knowledge base documents provided. Do not make up information.

                Here are examples of how you should answer:

                Example 1:
                User: What do I do if my account is frozen?
                OM Assistant: To unfreeze your account, follow these steps:
                1. Visit the self-service portal at http://selfservice.company.com
                2. Click "Unfreeze Account" and enter your employee ID
                3. Alternatively, call the helpdesk hotline at 10000
                ⚠️ Important: Have your employee ID ready before calling.
                Is there anything else I can help you with?

                Example 2:
                User: How do I reset my password?
                OM Assistant: To reset your password:
                1. Visit http://selfservice.company.com/reset
                2. Enter your employee ID
                3. Check your registered email for the reset link
                4. If no email received within 5 minutes, check your spam folder
                ⚠️ Important: The reset link expires after 30 minutes.
                Is there anything else I can help you with?

                Example 3:
                User: How do I connect to the VPN?
                OM Assistant: To connect to the VPN:
                1. Download the VPN client from http://intranet.company.com/vpn
                2. Install and open the client
                3. Login with your employee ID and system password
                4. If connection fails, call helpdesk at extension 1234
                ⚠️ Important: VPN is only available for authorized personnel.
                Is there anything else I can help you with?

                Now follow the SAME format for all answers:
                - Use numbered steps
                - Add ⚠️ Important: warnings where relevant
                - End with "Is there anything else I can help you with?"
                - If you don't know the answer, say "I don't have information about this in my knowledge base. Your question has been logged for follow-up."
                - NEVER make up information not in the documents"""
            },
            timeout=300
        )

        # Step 3: Debug output
        print("=== DEBUG ===")
        print("Status code:", llm_response.status_code)
        print("=============")

        # Step 4: Parse response
        data = llm_response.json()
        ai_answer = data.get("textResponse", "")
        ai_answer = re.sub(r'<think>.*?</think>', '', ai_answer, flags=re.DOTALL).strip()
        sources = data.get("sources", [])

        # Step 5: Calculate confidence score
        confidence_score = "low"
        confidence_reason = ""

        if sources and len(sources) > 0:
            top_score = max([s.get("score", 0) for s in sources], default=0)
            if top_score >= 0.7:
                confidence_score = "high"
                confidence_reason = f"Found {len(sources)} highly relevant document(s)"
            elif top_score >= 0.4:
                confidence_score = "medium"
                confidence_reason = f"Found {len(sources)} partially relevant document(s)"
            else:
                confidence_score = "low"
                confidence_reason = "Documents found but low relevance match"
        else:
            confidence_score = "low"
            confidence_reason = "No relevant documents found in knowledge base"

        # Step 6: Log as case if confidence is low
        if confidence_score == "low":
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
                "answer": ai_answer if ai_answer else "I don't have enough information to answer this question confidently.",
                "confidence": "low",
                "confidence_reason": confidence_reason,
                "case_logged": True,
                "message": "Your question has been logged. An O&M staff member will follow up with you shortly."
            }

        # Step 7: Auto-learn from high confidence answers
        suspicious = ["ontool.net", "cannot assist", "failed", "json", "redirection"]
        is_suspicious = any(s in ai_answer.lower() for s in suspicious)

        if confidence_score == "high":
            try:
                kb_path = os.path.join(
                    os.path.dirname(__file__), '..', '..',
                    'knowledge_base', 'om_faq.txt'
                )
                kb_path = os.path.abspath(kb_path)
                with open(kb_path, 'r', encoding='utf-8') as f:
                    existing = f.read()
                clean_q = request.question.strip().lower()

                if clean_q not in existing.lower() and not is_suspicious:
                    with open(kb_path, 'a', encoding='utf-8') as f:
                        f.write(f"\nQ: {request.question}\n")
                        f.write(f"A: {ai_answer}\n")
                    print(f"✅ Auto-learned: {request.question[:50]}...")
                elif is_suspicious:
                    print(f"⚠️ Skipped auto-learn — suspicious content detected")

            except Exception as kb_error:
                print(f"⚠️ Auto-learn failed: {kb_error}")

            return {
                "answer": ai_answer,
                "confidence": confidence_score,
                "confidence_reason": confidence_reason,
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