from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database.db import engine, Base
from app.routes import accounts, cases, chat, tickets, notifications, analytics

#Create the FastAPI app
app = FastAPI(
    title="Digital O&M Employee API",
    description="Backend API for the Operations and Maintenance system",
    version="1.0.0"
)

#This allows our frontend to talk to our backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

#Create all database tables automatically on startup
Base.metadata.create_all(bind=engine)

#Register our routes (departments)
app.include_router(accounts.router, prefix="/api/accounts", tags=["Accounts"])
app.include_router(cases.router, prefix="/api/cases", tags=["Cases"])
app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])
app.include_router(tickets.router, prefix="/api/tickets", tags=["Tickets"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["Notifications"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])

#Home page of our API
@app.get("/")
def read_root():
    return {"message": "Digital O&M Employee API is running! 🚀"}