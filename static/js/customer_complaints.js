
const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

if (!token) {
    window.location.href = "/login";
}

const headers = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json"
};

let complaints = [];

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...headers,
            ...(options.headers || {})
        }
    });

    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error("Session expired. Please login again.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.detail || "Something went wrong.");
    }

    return data;
}

async function loadProfile() {
    const profile = await apiRequest("/customer/me");
    const name = profile.full_name || profile.username || "Customer";

    document.getElementById("customerName").textContent = name;

    document.getElementById("profileInitials").textContent =
        name.trim().split(/\s+/).slice(0, 2)
            .map(part => part[0])
            .join("")
            .toUpperCase();
}

async function loadProjects() {
    const projects = await apiRequest("/customer/projects");
    const select = document.getElementById("projectSelect");

    select.innerHTML = '<option value="">Select your project</option>';

    projects.forEach(project => {
        const option = document.createElement("option");
        option.value = project.id;
        option.textContent = project.name;
        select.appendChild(option);
    });

    if (projects.length === 0) {
        select.innerHTML = '<option value="">No projects available</option>';
    }
}

async function loadComplaints() {
    const list = document.getElementById("complaintList");
    const emptyState = document.getElementById("emptyState");

    list.innerHTML = '<p class="loading">Loading complaints...</p>';
    emptyState.hidden = true;

    try {
        complaints = await apiRequest("/complaints/my");

        updateSummary();
        renderComplaints();

    } catch (error) {
        list.textContent = error.message;
    }
}

function updateSummary() {
    const pending = complaints.filter(
        item => item.status.toLowerCase() === "pending"
    ).length;

    const resolved = complaints.filter(
        item => item.status.toLowerCase() === "resolved"
    ).length;

    document.getElementById("totalCount").textContent = complaints.length;
    document.getElementById("pendingCount").textContent = pending;
    document.getElementById("resolvedCount").textContent = resolved;
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function renderComplaints() {
    const list = document.getElementById("complaintList");
    const emptyState = document.getElementById("emptyState");
    const filter = document.getElementById("statusFilter").value;

    list.innerHTML = "";

    const filtered = complaints.filter(item => {
        return filter === "All" || item.status === filter;
    });

    if (filtered.length === 0) {
        emptyState.hidden = false;
        return;
    }

    emptyState.hidden = true;

    filtered.forEach(complaint => {
        const card = document.createElement("article");
        card.className = "complaint-card";

        const header = document.createElement("div");
        header.className = "complaint-header";

        const titleArea = document.createElement("div");

        const title = document.createElement("h3");
        title.textContent = complaint.title;

        const project = document.createElement("p");
        project.className = "complaint-project";
        project.textContent = `Project: ${complaint.project_name}`;

        titleArea.append(title, project);

        const status = document.createElement("span");
        const statusClass = complaint.status.toLowerCase().replace(/\s+/g, "-");
        status.className = `status ${statusClass}`;
        status.textContent = complaint.status;

        header.append(titleArea, status);

        const description = document.createElement("p");
        description.className = "complaint-description";
        description.textContent = complaint.description;

        const date = document.createElement("p");
        date.className = "complaint-date";
        date.textContent = `Submitted: ${formatDate(complaint.created_at)}`;

        card.append(header, description);

        if (complaint.response) {
            const response = document.createElement("div");
            response.className = "complaint-response";

            const responseTitle = document.createElement("strong");
            responseTitle.textContent = "Admin / Staff Response";

            const responseText = document.createElement("p");
            responseText.textContent = complaint.response;

            response.append(responseTitle, responseText);
            card.appendChild(response);
        }

        card.appendChild(date);
        list.appendChild(card);
    });
}

document.getElementById("complaintForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = document.getElementById("submitButton");
    const message = document.getElementById("formMessage");

    const projectId = document.getElementById("projectSelect").value;
    const title = document.getElementById("complaintTitle").value.trim();
    const description = document.getElementById("complaintDescription").value.trim();

    if (!projectId || !title || !description) {
        message.textContent = "Please complete all fields.";
        return;
    }

    button.disabled = true;
    button.textContent = "Submitting...";
    message.textContent = "";

    try {
        const result = await apiRequest("/complaints", {
            method: "POST",
            body: JSON.stringify({
                project_id: Number(projectId),
                title,
                description
            })
        });

        message.textContent = result.message || "Complaint submitted successfully.";
        message.style.color = "green";

        event.target.reset();

        await loadComplaints();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";
    } finally {
        button.disabled = false;
        button.textContent = "Submit Complaint";
    }
});

document.getElementById("statusFilter").addEventListener("change", renderComplaints);

document.getElementById("refreshButton").addEventListener("click", loadComplaints);

function logout() {
    ["token", "access_token", "customer_name", "role"].forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
    });

    window.location.href = "/login";
}

document.getElementById("logoutButton").addEventListener("click", logout);

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");

document.getElementById("menuButton").addEventListener("click", () => {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("show");
});

overlay.addEventListener("click", () => {
    sidebar.classList.remove("open");
    overlay.classList.remove("show");
});

async function initializePage() {
    try {
        await loadProfile();
        await loadProjects();
        await loadComplaints();
    } catch (error) {
        document.getElementById("complaintList").textContent = error.message;
    }
}

initializePage();
