
const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    sessionStorage.getItem("access_token");

let projects = [];
let payments = [];

async function apiRequest(url) {
    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (response.status === 401 || response.status === 403) {
        throw new Error("Your session has expired. Please log in again.");
    }

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
}

function getArray(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.projects)) return data.projects;
    if (Array.isArray(data.payments)) return data.payments;
    if (Array.isArray(data.data)) return data.data;
    return [];
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function normalizeStatus(status) {
    const value = String(status || "pending").toLowerCase();

    if (value.includes("complete")) return "completed";
    if (value.includes("progress") || value.includes("ongoing")) return "ongoing";
    if (value.includes("paid")) return "paid";
    if (value.includes("reject")) return "rejected";
    if (value.includes("pending") || value.includes("start")) return "pending";

    return value;
}

function getProgress(project) {
    let progress = Number(
        project.progress ??
        project.progress_percentage ??
        0
    );

    if (!Number.isFinite(progress)) progress = 0;

    return Math.min(100, Math.max(0, progress));
}

function formatCurrency(amount) {
    if (amount === null || amount === undefined || amount === "") {
        return "Not specified";
    }

    return "₹" + Number(amount).toLocaleString("en-IN");
}

function showMessage(elementId, message, type = "empty-state") {
    const element = document.getElementById(elementId);
    element.innerHTML = `<div class="${type}">${escapeHTML(message)}</div>`;
}

async function loadCustomer() {
    try {
        const customer = await apiRequest("/customer/me");

        const name = customer.full_name || customer.username || "Customer";

        document.getElementById("customerName").textContent = name;
        document.getElementById("welcomeName").textContent = name + ".";
        document.getElementById("profileInitials").textContent =
            name.charAt(0).toUpperCase();
    } catch (error) {
        document.getElementById("customerName").textContent = "Customer";
        document.getElementById("welcomeName").textContent = "Customer.";
        console.error("Customer details:", error);
    }
}

async function loadProjects() {
    try {
        const data = await apiRequest("/customer/projects");
        projects = getArray(data);

        document.getElementById("totalProjects").textContent = projects.length;

        const activeCount = projects.filter(project =>
            normalizeStatus(project.status) === "ongoing"
        ).length;

        const completedCount = projects.filter(project =>
            normalizeStatus(project.status) === "completed"
        ).length;

        document.getElementById("activeProjects").textContent = activeCount;
        document.getElementById("completedProjects").textContent = completedCount;

        renderRecentProjects();
        renderProgress();
    } catch (error) {
        showMessage("projectList", error.message, "error-state");
        showMessage("progressList", error.message, "error-state");
        console.error("Projects:", error);
    }
}

function renderRecentProjects() {
    const container = document.getElementById("projectList");

    if (projects.length === 0) {
        showMessage("projectList", "No projects have been assigned to you yet.");
        return;
    }

    container.innerHTML = projects.slice(0, 4).map(project => {
        const name = project.project_name || project.name || "Untitled Project";
        const location = project.location || project.address || "Location not specified";
        const status = normalizeStatus(project.status);

        return `
            <div class="project-item">
                <div>
                    <h3>${escapeHTML(name)}</h3>
                    <p>${escapeHTML(location)}</p>
                </div>
                <span class="status ${escapeHTML(status)}">
                    ${escapeHTML(status)}
                </span>
            </div>
        `;
    }).join("");
}

function renderProgress() {
    const container = document.getElementById("progressList");

    if (projects.length === 0) {
        showMessage("progressList", "Project progress will appear here once a project is assigned.");
        return;
    }

    container.innerHTML = projects.slice(0, 4).map(project => {
        const name = project.project_name || project.name || "Untitled Project";
        const progress = getProgress(project);

        return `
            <div class="progress-item">
                <div class="progress-info">
                    <strong>${escapeHTML(name)}</strong>
                    <span>${progress}%</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" style="width: ${progress}%"></div>
                </div>
            </div>
        `;
    }).join("");
}

async function loadPayments() {
    try {
        const data = await apiRequest("/customer/payments");
        payments = getArray(data);

        const pendingCount = payments.filter(payment =>
            normalizeStatus(payment.status) === "pending"
        ).length;

        document.getElementById("pendingPayments").textContent = pendingCount;

        renderPayments();
    } catch (error) {
        showMessage("paymentList", error.message, "error-state");
        console.error("Payments:", error);
    }
}

function renderPayments() {
    const container = document.getElementById("paymentList");

    if (payments.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    No payment requests available.
                </td>
            </tr>
        `;
        return;
    }

    container.innerHTML = payments.slice(0, 5).map(payment => {
        const title = payment.title || "Payment request";
        const projectName = payment.project_name || "Project";
        const amount = formatCurrency(payment.amount);
        const status = normalizeStatus(payment.status);

        return `
            <tr>
                <td><strong>${escapeHTML(title)}</strong></td>
                <td>${escapeHTML(projectName)}</td>
                <td>${escapeHTML(amount)}</td>
                <td>
                    <span class="status ${escapeHTML(status)}">
                        ${escapeHTML(status)}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".nav-link").forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");
            closeSidebar();
        });
    });
}

function setupLogout() {
    document.getElementById("logoutButton").addEventListener("click", () => {
        [
            "token",
            "access_token",
            "customer_name",
            "role"
        ].forEach(key => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });

        window.location.href = "/login";
    });
}

async function initializeDashboard() {
    if (!token) {
        document.getElementById("customerName").textContent = "Guest";
        document.getElementById("welcomeName").textContent = "Guest.";
        showMessage("projectList", "Please log in to view your projects.");
        showMessage("progressList", "Please log in to view project progress.");
        showMessage("paymentList", "Please log in to view payments.", "error-state");
        return;
    }

    await Promise.all([
        loadCustomer(),
        loadProjects(),
        loadPayments()
    ]);
}

setupSidebar();
setupLogout();
initializeDashboard();
