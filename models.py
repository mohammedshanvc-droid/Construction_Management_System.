from sqlalchemy import Column, Integer, String, Boolean, Enum,ForeignKey
from database import Base
from sqlalchemy.orm import relationship

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(
        Enum("customer", "staff", "admin", name="user_role"),
        nullable=False,
    )
    is_active = Column(Boolean, default=True, nullable=False)
    


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer,ForeignKey("users.id"), unique=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    address = Column(String(255))

    user = relationship("User", back_populates="customer")
    

class staff(Base):
    __tablename__="staff"
    id=Column(Integer,primary_key=True,index=True)
    user_id=Column(Integer,ForeignKey("user.id"),unique=True,nullable=False)
    full_name=Column(String(20),nullable=False)
    designation=Column(String(50))
    
    user=relationship("User",back_populates="staff")
    