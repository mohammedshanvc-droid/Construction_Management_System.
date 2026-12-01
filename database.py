import os 
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

DATABASE_URL=os.getenv("DATABASE_URL")

engine=create_engine(DATABASE_URL,pool_pre_ping=True)

sessionlocal=sessionmaker(autocommit=False,autoflush=False,bind=engine)

Base=declarative_base()


def get_database():
    database=sessionlocal()
    try:
        yield database
    finally:
        database.close()
        