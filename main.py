from fastapi import FastAPI
from database import Base,engine
import models
from routers import auth,admin


Base.metadata.create_all(bind=engine)

app = FastAPI(title="Construction Company Management System")

app.include_router(auth.router)
app.include_router(admin.router)

@app.get("/")
def home():
    return {"message": "Construction Company Management System is running"}