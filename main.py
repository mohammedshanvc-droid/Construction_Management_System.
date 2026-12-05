from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from database import Base, engine
import models  # noqa: F401
from routers import auth, admin, customer

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Construction Company Management System")

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(customer.router)


@app.get("/", response_class=HTMLResponse)
def home(request: Request):
    return templates.TemplateResponse(request, "home.html")


@app.get("/login", response_class=HTMLResponse)
def login_page(request: Request):
    return templates.TemplateResponse(
        request, "login.html", {"expected_role": "any", "login_title": "Welcome back"}
    )


@app.get("/customer/login", response_class=HTMLResponse)
def customer_login_page(request: Request):
    return templates.TemplateResponse(
        request, "login.html", {"expected_role": "customer", "login_title": "Customer Login"}
    )


@app.get("/admin/login", response_class=HTMLResponse)
def admin_login_page(request: Request):
    return templates.TemplateResponse(
        request, "login.html", {"expected_role": "admin", "login_title": "Admin Login"}
    )
@app.get("/staff/login", response_class=HTMLResponse)
def staff_login_page(request: Request):
    return templates.TemplateResponse(
        request, "login.html", {"expected_role": "staff", "login_title": "Staff Login"}
    )

@app.get("/register", response_class=HTMLResponse)
def register_page(request: Request):
    return templates.TemplateResponse(request, "register.html")


@app.get("/customer/dashboard", response_class=HTMLResponse)
def customer_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "customer_dashboard.html")


@app.get("/admin/dashboard-page", response_class=HTMLResponse)
def admin_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "admin_dashboard.html")


@app.get("/staff/dashboard", response_class=HTMLResponse)
def staff_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "staff_dashboard.html")