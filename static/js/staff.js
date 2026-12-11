
const API_BASE = "";

const token =
    localStorage.getItem("access_token") ||
    sessionStorage.getItem("access_token") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

if (!token) {
    window.location.href = "/login";
}

let assignedProjects = [];
let currentSection = "dashboard";

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function statusClass(status) {
    return String(status || "")
        .toLowerCase()
        .replace(/\s+/g, "-");
}

function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function showMessage(container, message) {
    container.innerHTML = `
        <div class="empty-state">${escapeHTML(message)}</div>
    `;
}

async function apiRequest(url, options = {}) {
    const headers = {
        Authorization: `Bearer ${token}`,
        ...options.headers
    };

    if (!(options.body instanceof FormData) && options.body) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${API_BASE}${url}`, {
        ...options,
        headers
    });

    const contentType = response.headers.get("content-type") || "";

    const data = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message =
            typeof data === "object"
                ? data.detail || data.message || "Something went wrong"
                : data || "Something went wrong";

        throw new Error(message);
    }

    return data;
}

function projectOptions(selected = "") {
    return assignedProjects.map(project => `
        <option value="${project.id}"
            ${String(project.id) === String(selected) ? "selected" : ""}>
            ${escapeHTML(project.name)}
        </option>
    `).join("");
}

function getProjectName(projectId) {
    const project = assignedProjects.find(
        item => String(item.id) === String(projectId)
    );

    return project ? project.name : "Project";
}

function setupNavigation() {
    document.querySelectorAll(".nav-item[data-section]").forEach(button => {
        button.addEventListener("click", () => {
            openSection(button.dataset.section);
        });
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => {
            openSection(button.dataset.goto);
        });
    });

    $("menuToggle")?.addEventListener("click", () => {
        $("sidebar")?.classList.toggle("open");
        $("sidebarOverlay")?.classList.toggle("show");
    });

    $("sidebarOverlay")?.addEventListener("click", closeSidebar);

    $("logoutButton")?.addEventListener("click", logout);

    $("refreshProjectsButton")?.addEventListener("click", loadProjects);
    $("refreshMaterialsButton")?.addEventListener("click", loadMaterials);
    $("refreshComplaintsButton")?.addEventListener("click", loadComplaints);

    $("markAllReadButton")?.addEventListener("click", markAllNotificationsRead);
}

function openSection(section) {
    const validSections = [
        "dashboard",
        "projects",
        "progress",
        "materials",
        "complaints",
        "images",
        "notifications"
    ];

    if (!validSections.includes(section)) return;

    currentSection = section;

    document.querySelectorAll(".dashboard-section").forEach(element => {
        element.classList.remove("active");
    });

    const target = $(`${section}Section`);

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll(".nav-item[data-section]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.section === section
        );
    });

    const titles = {
        dashboard: "Dashboard",
        projects: "My Projects",
        progress: "Project Progress",
        materials: "Materials",
        complaints: "Complaints",
        images: "Project Images",
        notifications: "Notifications"
    };

    if ($("pageTitle")) {
        $("pageTitle").textContent = titles[section];
    }

    closeSidebar();

    if (section === "projects") loadProjects();
    if (section === "progress") loadProgress();
    if (section === "materials") loadMaterials();
    if (section === "complaints") loadComplaints();
    if (section === "images") loadImages();
    if (section === "notifications") loadNotifications();
}

function closeSidebar() {
    $("sidebar")?.classList.remove("open");
    $("sidebarOverlay")?.classList.remove("show");
}

function logout() {
    localStorage.removeItem("access_token");
    sessionStorage.removeItem("access_token");
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");

    window.location.href = "/login";
}

function setupProfile() {
    const storedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    let user = {};

    try {
        user = storedUser ? JSON.parse(storedUser) : {};
    } catch {
        user = {};
    }

    const name =
        user.full_name ||
        user.username ||
        user.name ||
        "Staff";

    const initials = name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part[0].toUpperCase())
        .join("");

    if ($("staffName")) $("staffName").textContent = name;
    if ($("welcomeName")) $("welcomeName").textContent = name;
    if ($("staffAvatar")) $("staffAvatar").textContent = initials;
    if ($("topbarAvatar")) $("topbarAvatar").textContent = initials;

    if ($("currentDate")) {
        $("currentDate").textContent = new Date().toLocaleDateString(
            "en-IN",
            {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }
}

async function loadProjects() {
    const container = $("projectsContainer");

    if (container) {
        showMessage(container, "Loading assigned projects...");
    }

    try {
        assignedProjects = await apiRequest("/staff/projects");

        renderProjects();
        updateDashboardStats();
        renderDashboardProjects();

    } catch (error) {
        if (container) showMessage(container, error.message);
    }
}

function renderProjects() {
    const container = $("projectsContainer");

    if (!container) return;

    if (!assignedProjects.length) {
        showMessage(container, "No projects assigned yet.");
        return;
    }

    container.innerHTML = `
        <div class="project-list">
            ${assignedProjects.map(project => `
                <div class="content-card">
                    <div class="card-header">
                        <div>
                            <h3>${escapeHTML(project.name)}</h3>
                            <p>${escapeHTML(project.location || "Location not available")}</p>
                        </div>
                        <span class="status-badge status-${statusClass(project.status)}">
                            ${escapeHTML(project.status)}
                        </span>
                    </div>

                    <p>
                        Customer:
                        <strong>${escapeHTML(project.customer_name || "Not available")}</strong>
                    </p>

                    <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
                        <button class="secondary-button"
                            data-view-stages="${project.id}">
                            View Stages
                        </button>

                        <button class="secondary-button"
                            data-view-progress="${project.id}">
                            View Progress
                        </button>
                    </div>

                    <div id="stages-${project.id}" style="margin-top:15px"></div>
                </div>
            `).join("")}
        </div>
    `;

    container.querySelectorAll("[data-view-stages]").forEach(button => {
        button.addEventListener("click", () => {
            loadProjectStages(button.dataset.viewStages);
        });
    });

    container.querySelectorAll("[data-view-progress]").forEach(button => {
        button.addEventListener("click", () => {
            openSection("progress");
            setTimeout(() => {
                const select = $("progressProject");
                if (select) {
                    select.value = button.dataset.viewProgress;
                    loadProgressForProject(button.dataset.viewProgress);
                }
            }, 100);
        });
    });
}

function renderDashboardProjects() {
    const container = $("dashboardProjects");

    if (!container) return;

    if (!assignedProjects.length) {
        showMessage(container, "No assigned projects yet.");
        return;
    }

    container.innerHTML = assignedProjects.slice(0, 4).map(project => `
        <div class="project-item">
            <div>
                <h4>${escapeHTML(project.name)}</h4>
                <p>${escapeHTML(project.location || "Location not available")}</p>
                <small>Customer: ${escapeHTML(project.customer_name || "N/A")}</small>
            </div>

            <span class="status-badge status-${statusClass(project.status)}">
                ${escapeHTML(project.status)}
            </span>
        </div>
    `).join("");
}

async function loadProjectStages(projectId) {
    const container = $(`stages-${projectId}`);

    if (!container) return;

    showMessage(container, "Loading project stages...");

    try {
        const stages = await apiRequest(
            `/staff/projects/${projectId}/stages`
        );

        if (!stages.length) {
            showMessage(container, "No stages available.");
            return;
        }

        container.innerHTML = `
            <h4 style="margin-bottom:12px">Project Stages</h4>

            ${stages.map(stage => `
                <div class="project-item" style="margin-bottom:10px">
                    <div>
                        <h4>Stage ${escapeHTML(stage.stage_no)}:
                            ${escapeHTML(stage.name)}
                        </h4>
                        <span class="status-badge status-${statusClass(stage.status)}">
                            ${escapeHTML(stage.status)}
                        </span>
                    </div>

                    <select class="stage-status-select"
                        data-stage-id="${stage.id}"
                        style="padding:8px;border:1px solid var(--border);border-radius:7px">
                        ${["Pending", "In progress", "Completed"].map(status => `
                            <option value="${status}"
                                ${stage.status === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                    </select>
                </div>
            `).join("")}
        `;

        container.querySelectorAll(".stage-status-select").forEach(select => {
            select.addEventListener("change", async () => {
                const stageId = select.dataset.stageId;

                try {
                    await apiRequest(`/staff/stages/${stageId}`, {
                        method: "PATCH",
                        body: JSON.stringify({
                            status: select.value
                        })
                    });

                    alert("Project stage updated successfully.");
                    loadProjectStages(projectId);

                } catch (error) {
                    alert(error.message);
                    loadProjectStages(projectId);
                }
            });
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}

function updateDashboardStats() {
    const total = assignedProjects.length;

    const active = assignedProjects.filter(project =>
        ["active", "in progress"].includes(
            String(project.status).toLowerCase()
        )
    ).length;

    if ($("assignedProjectCount")) {
        $("assignedProjectCount").textContent = total;
    }

    if ($("activeProjectCount")) {
        $("activeProjectCount").textContent = active;
    }
}

async function loadProgress() {
    const container = $("progressContainer");

    if (!container) return;

    container.innerHTML = `
        <div class="content-card">
            <div class="card-header">
                <h3>Project Progress Updates</h3>
            </div>

            <form id="progressForm">
                <label>Project</label>
                <select id="progressProject" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">
                    <option value="">Select project</option>
                    ${projectOptions()}
                </select>

                <label>Update Title</label>
                <input id="progressTitle" required
                    placeholder="Example: Foundation completed"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Description</label>
                <textarea id="progressDescription" required rows="4"
                    placeholder="Describe the project progress..."
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px"></textarea>

                <label>Update Date</label>
                <input type="date" id="progressDate" required
                    value="${new Date().toISOString().split("T")[0]}"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <button class="secondary-button" type="submit">
                    Add Progress Update
                </button>
            </form>
        </div>

        <div class="content-card">
            <div class="card-header">
                <h3>Progress History</h3>
            </div>
            <div id="progressHistory"></div>
        </div>
    `;

    $("progressForm").addEventListener("submit", addProgress);
    $("progressProject").addEventListener("change", event => {
        loadProgressForProject(event.target.value);
    });

    if (assignedProjects.length) {
        $("progressProject").value = assignedProjects[0].id;
        loadProgressForProject(assignedProjects[0].id);
    }
}

async function addProgress(event) {
    event.preventDefault();

    const projectId = $("progressProject").value;

    if (!projectId) {
        alert("Please select a project.");
        return;
    }

    const data = {
        project_id: Number(projectId),
        title: $("progressTitle").value.trim(),
        description: $("progressDescription").value.trim(),
        update_date: $("progressDate").value
    };

    try {
        await apiRequest("/progress", {
            method: "POST",
            body: JSON.stringify(data)
        });

        alert("Progress update added successfully.");

        $("progressTitle").value = "";
        $("progressDescription").value = "";

        loadProgressForProject(projectId);
        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

async function loadProgressForProject(projectId) {
    const container = $("progressHistory");

    if (!container || !projectId) return;

    showMessage(container, "Loading progress history...");

    try {
        const updates = await apiRequest(
            `/progress/project/${projectId}`
        );

        if (!updates.length) {
            showMessage(container, "No progress updates available.");
            return;
        }

        container.innerHTML = updates.map(update => `
            <div class="project-item">
                <div>
                    <h4>${escapeHTML(update.title)}</h4>
                    <p>${escapeHTML(update.description)}</p>
                    <small>${formatDate(update.update_date)}</small>
                </div>
            </div>
        `).join("");

    } catch (error) {
        showMessage(container, error.message);
    }
}

async function loadMaterials() {
    const container = $("materialsContainer");

    if (!container) return;

    container.innerHTML = `
        <div class="content-card">
            <div class="card-header">
                <h3>Add Project Material</h3>
            </div>

            <form id="materialForm">
                <label>Project</label>
                <select id="materialProject" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">
                    <option value="">Select project</option>
                    ${projectOptions()}
                </select>

                <label>Material Name</label>
                <input id="materialName" required placeholder="Cement"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Quantity</label>
                <input id="materialQuantity" type="number" min="0" step="any" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Unit</label>
                <input id="materialUnit" required placeholder="Bags, kg, units"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Price</label>
                <input id="materialPrice" type="number" min="0" step="any" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Supplier</label>
                <input id="materialSupplier" placeholder="Supplier name"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <button class="secondary-button" type="submit">
                    Add Material
                </button>
            </form>
        </div>

        <div class="content-card">
            <div class="card-header">
                <h3>Project Materials</h3>
            </div>

            <div id="materialList"></div>
        </div>
    `;

    $("materialForm").addEventListener("submit", addMaterial);
    $("materialProject").addEventListener("change", event => {
        loadMaterialsForProject(event.target.value);
    });

    if (assignedProjects.length) {
        $("materialProject").value = assignedProjects[0].id;
        loadMaterialsForProject(assignedProjects[0].id);
    }
}

async function addMaterial(event) {
    event.preventDefault();

    const projectId = $("materialProject").value;

    if (!projectId) {
        alert("Please select a project.");
        return;
    }

    const data = {
        project_id: Number(projectId),
        name: $("materialName").value.trim(),
        quantity: Number($("materialQuantity").value),
        unit: $("materialUnit").value.trim(),
        price: Number($("materialPrice").value),
        supplier: $("materialSupplier").value.trim()
    };

    try {
        await apiRequest("/materials", {
            method: "POST",
            body: JSON.stringify(data)
        });

        alert("Material added successfully.");

        $("materialForm").reset();
        $("materialProject").value = projectId;

        loadMaterialsForProject(projectId);

    } catch (error) {
        alert(error.message);
    }
}

async function loadMaterialsForProject(projectId) {
    const container = $("materialList");

    if (!container || !projectId) return;

    showMessage(container, "Loading materials...");

    try {
        const materials = await apiRequest(
            `/materials/project/${projectId}`
        );

        if (!materials.length) {
            showMessage(container, "No materials added to this project.");
            return;
        }

        container.innerHTML = materials.map(material => `
            <div class="project-item">
                <div>
                    <h4>${escapeHTML(material.name)}</h4>
                    <p>
                        Quantity: ${escapeHTML(material.quantity)}
                        ${escapeHTML(material.unit)}
                    </p>
                    <small>Supplier: ${escapeHTML(material.supplier || "Not specified")}</small>
                </div>

                <strong>₹${Number(material.price || 0).toLocaleString("en-IN")}</strong>
            </div>
        `).join("");

    } catch (error) {
        showMessage(container, error.message);
    }
}

async function loadComplaints() {
    const container = $("complaintsContainer");

    if (!container) return;

    showMessage(container, "Loading complaints...");

    try {
        const complaints = await apiRequest("/complaints");

        if (!complaints.length) {
            showMessage(container, "No complaints available.");
            updateComplaintCount(0);
            return;
        }

        const pending = complaints.filter(item =>
            ["pending", "in progress"].includes(
                String(item.status).toLowerCase()
            )
        ).length;

        updateComplaintCount(pending);

        container.innerHTML = complaints.map(complaint => `
            <div class="content-card">
                <div class="card-header">
                    <div>
                        <h3>${escapeHTML(complaint.title)}</h3>
                        <p>${escapeHTML(complaint.project_name || "Project")}</p>
                    </div>

                    <span class="status-badge status-${statusClass(complaint.status)}">
                        ${escapeHTML(complaint.status)}
                    </span>
                </div>

                <p>${escapeHTML(complaint.description)}</p>

                <p style="margin-top:10px">
                    Customer: <strong>${escapeHTML(complaint.customer_name || "N/A")}</strong>
                </p>

                <small style="display:block;margin-top:8px;color:var(--grey)">
                    ${formatDate(complaint.created_at)}
                </small>

                <form class="complaint-form" data-complaint-id="${complaint.id}"
                    style="margin-top:18px">

                    <label>Update Status</label>
                    <select name="status" required
                        style="width:100%;padding:11px;margin:8px 0 14px;border:1px solid var(--border);border-radius:7px">
                        ${["Pending", "In Progress", "Resolved", "Rejected"].map(status => `
                            <option value="${status}"
                                ${complaint.status === status ? "selected" : ""}
                                ${(complaint.status === "Resolved" || complaint.status === "Rejected") ? "disabled" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                    </select>

                    <label>Response</label>
                    <textarea name="response" rows="3"
                        placeholder="Write a response to the customer..."
                        style="width:100%;padding:11px;margin:8px 0 14px;border:1px solid var(--border);border-radius:7px"
                        ${(complaint.status === "Resolved" || complaint.status === "Rejected") ? "disabled" : ""}
                    >${escapeHTML(complaint.response || "")}</textarea>

                    ${(complaint.status === "Resolved" || complaint.status === "Rejected")
                        ? `<p class="empty-state">This complaint is closed.</p>`
                        : `<button class="secondary-button" type="submit">Update Complaint</button>`
                    }
                </form>
            </div>
        `).join("");

        container.querySelectorAll(".complaint-form").forEach(form => {
            form.addEventListener("submit", updateComplaint);
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}

function updateComplaintCount(count) {
    if ($("pendingComplaintCount")) {
        $("pendingComplaintCount").textContent = count;
    }
}

async function updateComplaint(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const complaintId = form.dataset.complaintId;

    const data = {
        status: form.elements.status.value,
        response: form.elements.response.value.trim()
    };

    try {
        await apiRequest(`/complaints/${complaintId}`, {
            method: "PATCH",
            body: JSON.stringify(data)
        });

        alert("Complaint updated successfully.");
        loadComplaints();
        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

async function loadImages() {
    const container = $("imagesContainer");

    if (!container) return;

    container.innerHTML = `
        <div class="content-card">
            <div class="card-header">
                <h3>Upload Project Image</h3>
            </div>

            <form id="imageForm">
                <label>Project</label>
                <select id="imageProject" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">
                    <option value="">Select project</option>
                    ${projectOptions()}
                </select>

                <label>Image Title</label>
                <input id="imageTitle" required placeholder="Construction progress"
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <label>Select Image</label>
                <input id="imageFile" type="file"
                    accept=".jpg,.jpeg,.png,.webp,.avif" required
                    style="width:100%;padding:12px;margin:8px 0 16px;border:1px solid var(--border);border-radius:7px">

                <button class="secondary-button" type="submit">
                    Upload Image
                </button>
            </form>
        </div>

        <div class="content-card">
            <div class="card-header">
                <h3>Project Image Gallery</h3>
                <select id="imageFilter"
                    style="padding:9px;border:1px solid var(--border);border-radius:7px">
                    <option value="">All Projects</option>
                    ${projectOptions()}
                </select>
            </div>

            <div id="imageGallery"></div>
        </div>
    `;

    $("imageForm").addEventListener("submit", uploadImage);

    $("imageFilter").addEventListener("change", event => {
        loadImageGallery(event.target.value);
    });

    loadImageGallery();
}

async function uploadImage(event) {
    event.preventDefault();

    const projectId = $("imageProject").value;
    const file = $("imageFile").files[0];

    if (!projectId || !file) {
        alert("Please select a project and image.");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Image size must not exceed 5 MB.");
        return;
    }

    const formData = new FormData();

    formData.append("project_id", projectId);
    formData.append("title", $("imageTitle").value.trim());
    formData.append("file", file);

    try {
        await apiRequest("/project-images", {
            method: "POST",
            body: formData
        });

        alert("Project image uploaded successfully.");

        $("imageForm").reset();
        $("imageProject").value = projectId;

        loadImageGallery($("imageFilter").value);

    } catch (error) {
        alert(error.message);
    }
}

async function loadImageGallery(projectId = "") {
    const container = $("imageGallery");

    if (!container) return;

    showMessage(container, "Loading project images...");

    try {
        const url = projectId
            ? `/project-images?project_id=${encodeURIComponent(projectId)}`
            : "/project-images";

        const images = await apiRequest(url);

        if (!images.length) {
            showMessage(container, "No project images available.");
            return;
        }

        container.innerHTML = `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px">
                ${images.map(image => `
                    <div class="content-card">
                        <img src="${escapeHTML(image.image_url)}"
                            alt="${escapeHTML(image.title)}"
                            style="width:100%;height:180px;object-fit:cover;border-radius:9px">

                        <h4 style="margin-top:12px">
                            ${escapeHTML(image.title)}
                        </h4>

                        <p style="color:var(--grey);font-size:12px;margin-top:6px">
                            ${escapeHTML(image.project_name || "Project")}
                        </p>

                        <small style="display:block;margin:8px 0;color:var(--grey)">
                            ${formatDate(image.uploaded_at)}
                        </small>

                        <button class="secondary-button"
                            data-delete-image="${image.id}">
                            Delete Image
                        </button>
                    </div>
                `).join("")}
            </div>
        `;

        container.querySelectorAll("[data-delete-image]").forEach(button => {
            button.addEventListener("click", () => {
                deleteImage(button.dataset.deleteImage);
            });
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}

async function deleteImage(imageId) {
    if (!confirm("Are you sure you want to delete this image?")) return;

    try {
        await apiRequest(`/project-images/${imageId}`, {
            method: "DELETE"
        });

        alert("Image deleted successfully.");
        loadImageGallery($("imageFilter")?.value || "");

    } catch (error) {
        alert(error.message);
    }
}

async function loadNotifications() {
    const container = $("notificationsContainer");

    if (container) {
        showMessage(container, "Loading notifications...");
    }

    try {
        const notifications = await apiRequest("/notifications");

        renderNotifications(notifications);
        updateUnreadCount(notifications);

    } catch (error) {
        if (container) showMessage(container, error.message);
    }
}

function renderNotifications(notifications) {
    const container = $("notificationsContainer");
    const dashboardContainer = $("dashboardNotifications");

    const unread = notifications.filter(item => !item.is_read).length;

    const html = notifications.length
        ? notifications.map(item => `
            <div class="notification-item"
                style="${item.is_read ? "" : "background:#F8F5F0"}">

                <div>
                    <h4>${escapeHTML(item.title)}</h4>
                    <p>${escapeHTML(item.message)}</p>
                    <small>${formatDate(item.created_at)}</small>
                </div>

                ${item.is_read
                    ? `<span class="status-badge status-completed">Read</span>`
                    : `<button class="secondary-button"
                        data-read-notification="${item.id}">
                        Mark Read
                    </button>`
                }
            </div>
        `).join("")
        : `<div class="empty-state">No notifications available.</div>`;

    if (container) {
        container.innerHTML = html;
    }

    if (dashboardContainer) {
        dashboardContainer.innerHTML = notifications.length
            ? notifications.slice(0, 4).map(item => `
                <div class="notification-item">
                    <div>
                        <h4>${escapeHTML(item.title)}</h4>
                        <p>${escapeHTML(item.message)}</p>
                        <small>${formatDate(item.created_at)}</small>
                    </div>
                </div>
            `).join("")
            : `<div class="empty-state">No notifications available.</div>`;
    }

    document.querySelectorAll("[data-read-notification]").forEach(button => {
        button.addEventListener("click", () => {
            markNotificationRead(button.dataset.readNotification);
        });
    });

    updateUnreadCount(notifications, unread);
}

function updateUnreadCount(notifications, count = null) {
    const unread = count === null
        ? notifications.filter(item => !item.is_read).length
        : count;

    if ($("notificationCount")) {
        $("notificationCount").textContent = unread;
        $("notificationCount").style.display = unread ? "grid" : "none";
    }

    if ($("unreadNotificationCount")) {
        $("unreadNotificationCount").textContent = unread;
    }
}

async function markNotificationRead(notificationId) {
    try {
        await apiRequest(`/notifications/${notificationId}/read`, {
            method: "PATCH"
        });

        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

async function markAllNotificationsRead() {
    try {
        await apiRequest("/notifications/read-all", {
            method: "PATCH"
        });

        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

async function loadDashboardNotifications() {
    try {
        const notifications = await apiRequest("/notifications");

        renderNotifications(notifications);

    } catch (error) {
        console.error("Notifications:", error.message);
    }
}

async function initializeDashboard() {
    setupNavigation();
    setupProfile();

    await loadProjects();

    await Promise.all([
        loadNotifications(),
        loadComplaints()
    ]);

    renderDashboardProjects();
}

document.addEventListener("DOMContentLoaded", initializeDashboard);
