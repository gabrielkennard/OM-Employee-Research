from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

#database file, will be created automatically
SQLALCHEMY_DATABASE_URL = "sqlite:///./om_employee.db"

#Create the database engine (like starting the filing cabinet)
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, 
    connect_args={"check_same_thread": False}
)

#Each request gets its own session
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

#Base class that all our tables will inherit from
Base = declarative_base()

#This function gives us a database session when we need one
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()