from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.database.db import Base

class Case(Base):
    __tablename__ = "cases"

    #Unique ID for each case
    id = Column(Integer, primary_key=True, index=True)
    
    #Who reported it
    reporter_name = Column(String, nullable=False)
    reporter_contact = Column(String, nullable=False)  # email or phone
    
    #What the problem is
    question = Column(Text, nullable=False)       # what they asked
    category = Column(String, nullable=True)      # type of problem
    
    #Case status
    status = Column(String, default="open")       # open, in_progress, resolved
    is_escalated = Column(Boolean, default=False) # transferred to human?
    
    #Staff handling it
    assigned_to = Column(String, nullable=True)   # which O&M staff member
    resolution = Column(Text, nullable=True)      # how it was solved
    
    #Timestamps
    created_at = Column(DateTime, default=func.now())
    resolved_at = Column(DateTime, nullable=True)