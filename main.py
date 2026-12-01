from fastapi import FastAPI
from database import Base,engine
import models


Base.metadata.create_all(bind=engine)

app = FastAPI(title="Construction Company Management System")


@app.get("/")
def home():
    return {"message": "Construction Company Management System is running"}