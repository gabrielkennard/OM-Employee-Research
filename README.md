# Digital O&M Employee System

An AI-powered Operations & Maintenance portal built with:
- 🤖 DeepSeek AI (local LLM via Ollama)
- 📚 RAG Knowledge Base (AnythingLLM)
- ⚡ FastAPI Backend
- ⚛️ React Frontend

## Features
- AI chatbot that answers O&M questions from knowledge base
- Auto-logs unanswered questions as cases for staff follow-up
- Admin dashboard to manage accounts and resolve cases
- Feedback loop — resolved cases automatically update the AI knowledge base
- Role-based login (admin vs regular user)

## Tech Stack
| Layer | Technology |
|---|---|
| AI Model | DeepSeek R1 1.5b (via Ollama) |
| RAG Tool | AnythingLLM |
| Backend | Python FastAPI |
| Database | SQLite |
| Frontend | React.js |
| Container | Docker |

## How to Run

### Prerequisites
- Docker Desktop
- Ollama
- Python 3.14.3
- Node.js

### Startup Order
1. Start Docker Desktop
2. `docker start anythingllm`
3. `set OLLAMA_HOST=0.0.0.0 && set OLLAMA_ORIGINS=* && set OLLAMA_KEEP_ALIVE=60m && ollama serve`
4. `ollama run deepseek-r1:1.5b` → type hello → /bye (pre-warm)
5. Backend: `cd backend && venv\Scripts\activate && uvicorn main:app --reload`
6. Frontend: `cd Frontend/om-portal && npm start`

### Access
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000/docs
- AnythingLLM: http://localhost:3001

## System Architecture
- Frontend (React) → Backend (FastAPI) → AnythingLLM → DeepSeek AI
- When AI can't answer → auto-logged as case
- When staff resolves case → knowledge base auto-updated