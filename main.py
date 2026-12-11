
import os

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from database import Base, engine
import models

from routers import (
    auth,
    admin,
    customer,
    staff,
    projects,
    payments,
    progress,
    materials,
    complaints,
    notifications,
    project_images,
)

Base.metadata.create_all(bind=engine)

os.makedirs("uploads/project_images", exist_ok=True)

app = FastAPI(title="Construction Company Management System")

app.mount("/static", StaticFiles(directory="static"), name="static")
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

templates = Jinja2Templates(directory="templates")

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(projects.router)
app.include_router(customer.router)
app.include_router(staff.router)
app.include_router(payments.router)
app.include_router(progress.router)
app.include_router(materials.router)
app.include_router(complaints.router)
app.include_router(notifications.router)
app.include_router(project_images.router)


@app.get("/", response_class=HTMLResponse)
def home(request: Request):
    return templates.TemplateResponse(request, "home.html")


@app.get("/login", response_class=HTMLResponse)
def login_page(request: Request):
    return templates.TemplateResponse(
        request,
        "login.html",
        {"expected_role": "any", "login_title": "Welcome back"},
    )


@app.get("/customer/login")
def customer_login_redirect():
    return RedirectResponse(url="/login")


@app.get("/admin/login")
def admin_login_redirect():
    return RedirectResponse(url="/login")


@app.get("/staff/login")
def staff_login_redirect():
    return RedirectResponse(url="/login")


@app.get("/register", response_class=HTMLResponse)
def register_page(request: Request):
    return templates.TemplateResponse(request, "register.html")


@app.get("/customer/dashboard", response_class=HTMLResponse)
def customer_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "customer_dashboard.html")


@app.get("/customer/projects-page", response_class=HTMLResponse)
def customer_projects_page(request: Request):
    return templates.TemplateResponse(request, "customer_projects.html")


@app.get("/customer/payments-page", response_class=HTMLResponse)
def customer_payments_page(request: Request):
    return templates.TemplateResponse(request, "customer_payments.html")


@app.get("/admin/dashboard-page", response_class=HTMLResponse)
def admin_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "admin_dashboard.html")


@app.get("/admin/staff-page", response_class=HTMLResponse)
def admin_staff_page(request: Request):
    return templates.TemplateResponse(request, "admin_staff.html")


@app.get("/admin/customers-page", response_class=HTMLResponse)
def admin_customers_page(request: Request):
    return templates.TemplateResponse(request, "admin_customers.html")


@app.get("/admin/projects-page", response_class=HTMLResponse)
def admin_projects_page(request: Request):
    return templates.TemplateResponse(
        request,
        "admin_projects.html"
    )


@app.get("/admin/projects-page/{project_id}", response_class=HTMLResponse)
def admin_project_detail_page(request: Request, project_id: int):
    return templates.TemplateResponse(
        request,
        "admin_project_detail.html",
        {"project_id": project_id},
    )


@app.get("/staff/dashboard", response_class=HTMLResponse)
def staff_dashboard_page(request: Request):
    return templates.TemplateResponse(request, "staff_dashboard.html")


@app.get("/admin/payments-page", response_class=HTMLResponse)
def admin_payments_page(request: Request):
    return templates.TemplateResponse(request, "admin_payments.html")


@app.get("/admin/materials-page", response_class=HTMLResponse)
def admin_materials_page(request: Request):
    return templates.TemplateResponse(request, "admin_materials.html")


@app.get("/admin/images-page", response_class=HTMLResponse)
def admin_images_page(request: Request):
    return templates.TemplateResponse(request, "admin_images.html")


@app.get("/admin/edit-project/{project_id}", response_class=HTMLResponse)
def admin_edit_project_page(request: Request, project_id: int):
    return templates.TemplateResponse(
        request,
        "admin_edit_project.html",
        {"project_id": project_id},
    )


@app.get("/customer/notifications-page", response_class=HTMLResponse)
def customer_notifications_page(request: Request):
    return templates.TemplateResponse(request, "customer_notifications.html")


@app.get("/customer/complaints-page", response_class=HTMLResponse)
def customer_complaints_page(request: Request):
    return templates.TemplateResponse(request, "customer_complaints.html")


@app.get("/customer/profile-page", response_class=HTMLResponse)
def customer_profile_page(request: Request):
    return templates.TemplateResponse(request, "customer_profile.html")
