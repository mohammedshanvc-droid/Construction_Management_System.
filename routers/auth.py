from fastapi import APIRouter,Depends,HTTPException,status
from sqlalchemy.orm import session

from database import get_database
from models import User,Customer
from schemas import RegisterRequest,LoginRequest
from utils.security import hash_password,verify_password

router=APIRouter(prefix="/auth",tags=["Authentication"])


@router.post("/register",status_code=status.HTTP_201_CREATED)
def register(data:RegisterRequest,database:session=Depends(get_database)):
    existing=database.query(User).filter(
        (User.username==data.username)|(User.email==data.email)).first()
    if existing:
        raise HTTPException(status_code=400,detail="Username or email already exists")
    
    user=User(
    username=data.username,
    email=data.email,
    passord_hash=hash_password(data.password),
    role="customer",
    )
    
    database.add(user)
    database.flush()
    
    
    Customer=Customer(
        user_id=user.id,
        full_name=data.full_name,
        phone=data.phone,
    )
    
    database.add(Customer)
    database.commit()
    
    return{"meassage":"Registration successful","user_id":user.id}

@router.post("/login")
def login(data:LoginRequest,database:session=Depends(get_database)):
    user=database.query(data:LoginRequest,database:session(get_database)):
    if not user or not verify_password(data.password)
    
    
    