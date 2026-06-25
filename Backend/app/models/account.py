from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from app.database.db import Base

class Account(Base):
    __tablename__ = "accounts"

    #Unique ID for each account (auto-generated)
    id = Column(Integer, primary_key=True, index=True)
    
    #Basic info
    full_name = Column(String, nullable=False)
    employee_id = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String, nullable=True)
    department = Column(String, nullable=True)
    
    #Login info
    username = Column(String, unique=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    
    #Account status
    is_active = Column(Boolean, default=True)   # False = frozen/deleted
    is_admin = Column(Boolean, default=False)   # True = O&M staff, False = regular user
    
    #Timestamps
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())