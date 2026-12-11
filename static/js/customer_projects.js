const API = "";

const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    sessionStorage.getItem("access_token");

const projectsContainer = document.getElementById("projectsContainer");
const emptyMessage = document.getElementById("emptyMessage");
const errorMessage = document.getElementById("errorMessage");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

let allProjects = [];

async function apiRequest(url) {
    const response = await fetch(API + url, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (response.status === 401 || response.status === 403) {
        throw new Error("Your session has expired. Please log in again.");
    }

    if (!response.ok) {
        throw new Error(`Unable to load data. Server returned ${response.status}.`);
    }

    return response.json();
}

function getArray(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.projects)) return data.projects;
    if (Array.isArray(data.data)) return data.data;
    return [];
}

function formatCurrency(amount) {
    if (amount === null || amount === undefined || amount === "") {
        return "Not specified";
    }

    return "₹" + Number(amount).toLocaleString("en-IN");
}

function normalizeStatus(status) {
    const value = String(status || "pending").toLowerCase();

    if (value.includes("complete")) return "completed";
    if (value.includes("progress") || value.includes("ongoing")) return "ongoing";
    if (value.includes("pending") || value.includes("start")) return "pending";

    return value;
}

function getProgress(project) {
    let progress = Number(project.progress ?? project.progress_percentage ?? 0);

    if (!Number.isFinite(progress)) progress = 0;

    return Math.min(100, Math.max(0, progress));
}

function updateSummary() {
    document.getElementById("totalProjects").textContent = allProjects.length;

    document.getElementById("ongoingProjects").textContent =
        allProjects.filter(project => normalizeStatus(project.status) === "ongoing").length;

    document.getElementById("completedProjects").textContent =
        allProjects.filter(project => normalizeStatus(project.status) === "completed").length;

    document.getElementById("pendingProjects").textContent =
        allProjects.filter(project => normalizeStatus(project.status) === "pending").length;
}

function renderStages(stages) {
    if (!Array.isArray(stages) || stages.length === 0) {
        return `
            <div class="stage-item">
                <span class="stage-dot"></span>
                <span>No construction stages available.</span>
            </div>
        `;
    }

    return stages.map(stage => {
        const name = typeof stage === "string"
            ? stage
            : stage.name || stage.stage_name || stage.title || "Construction stage";

        const status = typeof stage === "string"
            ? ""
            : normalizeStatus(stage.status);

        const dotClass = status === "completed"
            ? "done"
            : status === "ongoing"
                ? "active"
                : "";

        const label = status
            ? `${name} - ${status}`
            : name;

        return `
            <div class="stage-item">
                <span class="stage-dot ${dotClass}"></span>
                <span>${escapeHTML(label)}</span>
            </div>
        `;
    }).join("");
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

function renderProjects(projects) {
    projectsContainer.innerHTML = "";
    emptyMessage.hidden = projects.length !== 0;

    if (projects.length === 0) return;

    projectsContainer.innerHTML = projects.map(project => {
        const name = project.project_name || project.name || "Untitled Project";
        const location = project.location || project.address || "Location not specified";
        const status = normalizeStatus(project.status);
        const progress = getProgress(project);
        const budget = project.budget ?? project.total_budget;
        const stages = project.stages || project.progress_stages || [];

        return `
            <article class="project-card">
                <div class="project-card-top">
                    <div>
                        <h3>${escapeHTML(name)}</h3>
                        <p class="project-location">${escapeHTML(location)}</p>
                    </div>
                    <span class="status ${escapeHTML(status)}">
                        ${escapeHTML(status)}
                    </span>
                </div>

                <div class="project-details">
                    <div class="detail-item">
                        <p>Project Budget</p>
                        <h4>${formatCurrency(budget)}</h4>
                    </div>

                    <div class="detail-item">
                        <p>Project Progress</p>
                        <h4>${progress}%</h4>
                    </div>
                </div>

                <div class="progress-section">
                    <div class="progress-heading">
                        <span>Construction Progress</span>
                        <strong>${progress}%</strong>
                    </div>

                    <div class="progress-track">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                </div>

                <div class="stages-section">
                    <h4>Construction Stages</h4>
                    <div class="stage-list">
                        ${renderStages(stages)}
                    </div>
                </div>
            </article>
        `;
    }).join("");
}

function filterProjects() {
    const search = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const filtered = allProjects.filter(project => {
        const name = String(project.project_name || project.name || "").toLowerCase();
        const location = String(project.location || project.address || "").toLowerCase();
        const projectStatus = normalizeStatus(project.status);

        const matchesSearch =
            name.includes(search) || location.includes(search);

        const matchesStatus =
            status === "all" || projectStatus === status;

        return matchesSearch && matchesStatus;
    });

    renderProjects(filtered);
}

async function loadCustomerDetails() {
    try {
        const customer = await apiRequest("/customer/me");

        const name = customer.full_name || customer.username || "Customer";

        document.getElementById("customerName").textContent = name;
        document.getElementById("userAvatar").textContent =
            name.charAt(0).toUpperCase();
    } catch (error) {
        console.error("Customer details:", error);
    }
}

async function loadProjects() {
    if (!token) {
        errorMessage.textContent = "Please log in to view your projects.";
        errorMessage.hidden = false;
        projectsContainer.innerHTML = "";
        return;
    }

    try {
        const data = await apiRequest("/customer/projects");

        allProjects = getArray(data);

        updateSummary();
        filterProjects();
    } catch (error) {
        projectsContainer.innerHTML = "";
        errorMessage.textContent = error.message;
        errorMessage.hidden = false;
    }
}

searchInput.addEventListener("input", filterProjects);
statusFilter.addEventListener("change", filterProjects);

document.getElementById("menuToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});

document.getElementById("logoutBtn").addEventListener("click", () => {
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

async function initializePage() {
    await loadCustomerDetails();
    await loadProjects();
}

initializePage();