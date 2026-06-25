from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.account import Account
import bcrypt
from pydantic import BaseModel
from typing import Optional

router = APIRouter()

#Handles password encryption
#pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

#Schemas
# Define what data we expect to receive from the frontend
class AccountCreate(BaseModel):
    full_name: str
    employee_id: str
    email: str
    phone: Optional[str] = None
    department: Optional[str] = None
    username: str
    password: str
    is_admin: Optional[bool] = False

class AccountUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    is_active: Optional[bool] = None


#Routes
#ADD a new account
@router.post("/")
def create_account(account: AccountCreate, db: Session = Depends(get_db)):
    #Check if username already exists
    existing = db.query(Account).filter(Account.username == account.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    #Check if employee ID already exists
    existing_emp = db.query(Account).filter(Account.employee_id == account.employee_id).first()
    if existing_emp:
        raise HTTPException(status_code=400, detail="Employee ID already exists")

    #Encrypt the password before saving
    hashed = bcrypt.hashpw(account.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    #Create the new account
    new_account = Account(
        full_name=account.full_name,
        employee_id=account.employee_id,
        email=account.email,
        phone=account.phone,
        department=account.department,
        username=account.username,
        hashed_password=hashed,
        is_admin=account.is_admin
    )
    db.add(new_account)
    db.commit()
    db.refresh(new_account)
    return {"message": "Account created successfully", "id": new_account.id}

#GET all accounts (with optional search)
@router.get("/")
def get_accounts(
    search: Optional[str] = None,
    department: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Account)
    
    #Filter by search term if provided
    if search:
        query = query.filter(
            Account.full_name.contains(search) |
            Account.username.contains(search) |
            Account.employee_id.contains(search)
        )
    
    #Filter by department if provided
    if department:
        query = query.filter(Account.department == department)
    
    accounts = query.all()
    return [
        {
            "id": a.id,
            "full_name": a.full_name,
            "employee_id": a.employee_id,
            "email": a.email,
            "phone": a.phone,
            "department": a.department,
            "username": a.username,
            "is_active": a.is_active,
            "is_admin": a.is_admin,
            "created_at": a.created_at
        }
        for a in accounts
    ]

#UPDATE an account
@router.put("/{account_id}")
def update_account(account_id: int, data: AccountUpdate, db: Session = Depends(get_db)):
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    
    #Only update fields that were actually provided
    if data.full_name: account.full_name = data.full_name
    if data.email: account.email = data.email
    if data.phone: account.phone = data.phone
    if data.department: account.department = data.department
    if data.is_active is not None: account.is_active = data.is_active
    
    db.commit()
    return {"message": "Account updated successfully"}

#FREEZE (delete) an account
@router.delete("/{account_id}")
def freeze_account(account_id: int, db: Session = Depends(get_db)):
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    
    # We don't actually delete — we just freeze it
    # Think of it like suspending someone's badge instead of throwing it away
    account.is_active = False
    db.commit()
    return {"message": "Account frozen successfully"}

#LOGIN endpoint
class LoginRequest(BaseModel):
    username: str
    password: str

@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    #Find the account
    account = db.query(Account).filter(
        Account.username == request.username
    ).first()

    #Check account exists and password is correct
    if not account or not bcrypt.checkpw(
        request.password.encode('utf-8'),
        account.hashed_password.encode('utf-8')
    ):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    #Check account is not frozen
    if not account.is_active:
        raise HTTPException(status_code=403, detail="Account is frozen")

    #Return user info
    return {
        "token": f"user-{account.id}",
        "user": {
            "id": account.id,
            "full_name": account.full_name,
            "username": account.username,
            "is_admin": account.is_admin
        }
    }