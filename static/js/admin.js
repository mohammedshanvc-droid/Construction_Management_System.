
document.addEventListener("DOMContentLoaded", () => {
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    const getElement = id => document.getElementById(id);

    const sidebar = getElement("sidebar");
    const menuToggle = getElement("menuToggle");
    const overlay = getElement("sidebarOverlay");
    const logoutButton = getElement("logoutButton");

    const navLinks = document.querySelectorAll("[data-section]");
    const sections = document.querySelectorAll("[data-section-panel]");
    const currentSectionLabel = getElement("currentSectionLabel");

    const adminName =
        localStorage.getItem("admin_name") ||
        sessionStorage.getItem("admin_name") ||
        "Administrator";

    if (getElement("sidebarAdminName")) {
        getElement("sidebarAdminName").textContent = adminName;
    }

    if (getElement("welcomeAdminName")) {
        getElement("welcomeAdminName").textContent = adminName;
    }

    function getInitials(name) {
        return name.trim().split(/\s+/).slice(0, 2)
            .map(word => word.charAt(0).toUpperCase())
            .join("");
    }

    const initials = getInitials(adminName);

    if (getElement("sidebarInitials")) {
        getElement("sidebarInitials").textContent = initials;
    }

    if (getElement("topbarInitials")) {
        getElement("topbarInitials").textContent = initials;
    }

    const currentDate = getElement("currentDate");

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    const welcomeDate = getElement("welcomeDate");

    if (welcomeDate) {
        welcomeDate.textContent = new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    const allowedSections = [
        "dashboard",
        "staff",
        "customers",
        "projects",
        "payments",
        "materials",
        "images",
        "complaints"
    ];

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function getErrorMessage(data) {
        if (typeof data.detail === "string") {
            return data.detail;
        }

        if (Array.isArray(data.detail)) {
            return data.detail.map(item => item.msg).join(", ");
        }

        return data.message || "Something went wrong.";
    }

    async function apiRequest(url, options = {}) {
        const headers = {
            Authorization: `Bearer ${token}`,
            ...options.headers
        };

        if (options.body instanceof FormData) {
            delete headers["Content-Type"];
        } else if (options.body && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(url, {
            ...options,
            headers
        });

        if (response.status === 401 || response.status === 403) {
            window.location.href = "/login";
            throw new Error("Your session has expired. Please log in again.");
        }

        const text = await response.text();
        let data = {};

        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = { message: text };
            }
        }

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        return data;
    }

    function formatCurrency(value) {
        const amount = Number(value);

        if (!Number.isFinite(amount)) {
            return "—";
        }

        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(amount);
    }

    function statusClass(status) {
        const value = String(status || "").toLowerCase();

        if (
            value === "active" ||
            value === "completed" ||
            value === "approved" ||
            value === "paid" ||
            value === "resolved"
        ) {
            return "active";
        }

        if (value === "planning" || value === "pending") {
            return "planning";
        }

        if (
            value === "on hold" ||
            value === "in progress" ||
            value === "rejected"
        ) {
            return "inactive";
        }

        return "planning";
    }

    async function loadAdminStats() {
        const statFields = {
            totalProjects: "projects",
            activeProjects: "active_projects",
            totalCustomers: "customers",
            totalStaff: "staff",
            pendingPayments: "pending_payments",
            openComplaints: "open_complaints"
        };

        try {
            const stats = await apiRequest("/admin/stats");

            Object.entries(statFields).forEach(([elementId, field]) => {
                const element = getElement(elementId);

                if (element) {
                    element.textContent = stats[field] ?? 0;
                }
            });
        } catch (error) {
            console.error("Dashboard statistics error:", error);

            Object.keys(statFields).forEach(elementId => {
                const element = getElement(elementId);

                if (element) {
                    element.textContent = "Error";
                }
            });
        }
    }

    const staffForm = getElement("staffForm");
    const staffTableBody = getElement("staffTableBody");
    const staffSearch = getElement("staffSearch");
    const staffStatusFilter = getElement("staffStatusFilter");
    const staffRefreshButton = getElement("staffRefreshButton");
    const staffFormMessage = getElement("staffFormMessage");
    const staffMessage = getElement("staffMessage");
    const staffEmptyState = getElement("staffEmptyState");
    const staffSubmitButton = getElement("staffSubmitButton");

    let staffMembers = [];
    let staffLoading = false;

    function showStaffMessage(message, isError = false) {
        if (!staffMessage) return;

        staffMessage.textContent = message;
        staffMessage.classList.toggle("error", isError);
    }

    async function loadStaff() {
        if (!staffTableBody || staffLoading) return;

        staffLoading = true;

        staffTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="table-loading">
                    Loading staff members...
                </td>
            </tr>
        `;

        if (staffEmptyState) {
            staffEmptyState.hidden = true;
        }

        showStaffMessage("");

        try {
            const response = await apiRequest("/admin/staff");

            staffMembers = Array.isArray(response) ? response : [];

            renderStaff();
        } catch (error) {
            staffTableBody.innerHTML = "";

            if (staffEmptyState) {
                staffEmptyState.hidden = false;
            }

            showStaffMessage(error.message, true);
            console.error("Staff loading error:", error);
        } finally {
            staffLoading = false;
        }
    }

    function renderStaff() {
        if (!staffTableBody) return;

        const searchValue = staffSearch
            ? staffSearch.value.trim().toLowerCase()
            : "";

        const statusValue = staffStatusFilter
            ? staffStatusFilter.value
            : "all";

        const filteredStaff = staffMembers.filter(staff => {
            const searchableText = [
                staff.full_name,
                staff.username,
                staff.phone,
                staff.designation
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesStatus =
                statusValue === "all" ||
                (statusValue === "active" && staff.is_active) ||
                (statusValue === "inactive" && !staff.is_active);

            return matchesSearch && matchesStatus;
        });

        staffTableBody.innerHTML = "";

        if (filteredStaff.length === 0) {
            if (staffEmptyState) {
                staffEmptyState.hidden = false;
            }

            return;
        }

        if (staffEmptyState) {
            staffEmptyState.hidden = true;
        }

        filteredStaff.forEach(staff => {
            const row = document.createElement("tr");
            const active = staff.is_active === true;

            row.innerHTML = `
                <td>
                    <div class="staff-name">
                        ${escapeHTML(staff.full_name)}
                    </div>
                </td>
                <td class="staff-username">${escapeHTML(staff.username)}</td>
                <td>${escapeHTML(staff.phone)}</td>
                <td>${escapeHTML(staff.designation)}</td>
                <td>
                    <span class="staff-status ${active ? "active" : "inactive"}">
                        ${active ? "Active" : "Inactive"}
                    </span>
                </td>
                <td>
                    <div class="staff-actions">
                        <button type="button" class="staff-action-button"
                            data-staff-action="toggle"
                            data-staff-id="${escapeHTML(staff.id)}"
                            data-active="${!active}">
                            ${active ? "Deactivate" : "Activate"}
                        </button>
                        <button type="button" class="staff-action-button delete"
                            data-staff-action="delete"
                            data-staff-id="${escapeHTML(staff.id)}">
                            Delete
                        </button>
                    </div>
                </td>
            `;

            staffTableBody.appendChild(row);
        });
    }

    if (staffForm) {
        staffForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (staffFormMessage) {
                staffFormMessage.textContent = "";
                staffFormMessage.classList.remove("error");
            }

            const staffData = {
                full_name: getElement("staffFullName").value.trim(),
                username: getElement("staffUsername").value.trim(),
                email: getElement("staffEmail").value.trim(),
                phone: getElement("staffPhone").value.trim(),
                designation: getElement("staffDesignation").value.trim(),
                password: getElement("staffPassword").value
            };

            if (staffSubmitButton) {
                staffSubmitButton.disabled = true;
                staffSubmitButton.textContent = "Adding...";
            }

            try {
                await apiRequest("/admin/staff", {
                    method: "POST",
                    body: JSON.stringify(staffData)
                });

                if (staffFormMessage) {
                    staffFormMessage.textContent =
                        "Staff member added successfully.";
                }

                staffForm.reset();

                await loadStaff();
                await loadAdminStats();
            } catch (error) {
                if (staffFormMessage) {
                    staffFormMessage.textContent = error.message;
                    staffFormMessage.classList.add("error");
                }
            } finally {
                if (staffSubmitButton) {
                    staffSubmitButton.disabled = false;
                    staffSubmitButton.textContent = "Add Staff";
                }
            }
        });
    }

    if (staffTableBody) {
        staffTableBody.addEventListener("click", async event => {
            const button = event.target.closest("[data-staff-action]");

            if (!button) return;

            const staffId = button.dataset.staffId;
            const action = button.dataset.staffAction;

            if (action === "toggle") {
                const active = button.dataset.active === "true";

                const confirmed = confirm(
                    `Are you sure you want to ${active ? "activate" : "deactivate"} this staff account?`
                );

                if (!confirmed) return;

                button.disabled = true;

                try {
                    await apiRequest(
                        `/admin/staff/${encodeURIComponent(staffId)}/status?active=${active}`,
                        { method: "PATCH" }
                    );

                    showStaffMessage("Staff status updated successfully.");

                    await loadStaff();
                    await loadAdminStats();
                } catch (error) {
                    showStaffMessage(error.message, true);
                } finally {
                    button.disabled = false;
                }
            }

            if (action === "delete") {
                const confirmed = confirm(
                    "Are you sure you want to permanently delete this staff member?"
                );

                if (!confirmed) return;

                button.disabled = true;

                try {
                    await apiRequest(
                        `/admin/staff/${encodeURIComponent(staffId)}`,
                        { method: "DELETE" }
                    );

                    showStaffMessage("Staff member deleted successfully.");

                    await loadStaff();
                    await loadAdminStats();
                } catch (error) {
                    showStaffMessage(error.message, true);
                } finally {
                    button.disabled = false;
                }
            }
        });
    }

    if (staffSearch) {
        staffSearch.addEventListener("input", renderStaff);
    }

    if (staffStatusFilter) {
        staffStatusFilter.addEventListener("change", renderStaff);
    }

    if (staffRefreshButton) {
        staffRefreshButton.addEventListener("click", loadStaff);
    }

    const projectForm = getElement("projectForm");
    const projectCustomer = getElement("projectCustomer");
    const projectTableBody = getElement("projectTableBody");
    const projectSearch = getElement("projectSearch");
    const projectStatusFilter = getElement("projectStatusFilter");
    const projectRefreshButton = getElement("projectRefreshButton");
    const projectFormMessage = getElement("projectFormMessage");
    const projectMessage = getElement("projectMessage");
    const projectEmptyState = getElement("projectEmptyState");
    const projectSubmitButton = getElement("projectSubmitButton");

    const projectStagesPanel = getElement("projectStagesPanel");
    const projectStagesTitle = getElement("projectStagesTitle");
    const projectStagesMessage = getElement("projectStagesMessage");
    const projectStagesList = getElement("projectStagesList");
    const closeProjectStagesButton = getElement("closeProjectStagesButton");

    let projects = [];
    let customers = [];
    let projectsLoading = false;
    let customersLoading = false;

    function showProjectMessage(message, isError = false) {
        if (!projectMessage) return;

        projectMessage.textContent = message;
        projectMessage.classList.toggle("error", isError);
    }

    function updateProjectStats() {
        const stats = {
            projectTotalCount: projects.length,
            projectActiveCount: projects.filter(project =>
                String(project.status).toLowerCase() === "active"
            ).length,
            projectPlanningCount: projects.filter(project =>
                String(project.status).toLowerCase() === "planning"
            ).length,
            projectCompletedCount: projects.filter(project =>
                String(project.status).toLowerCase() === "completed"
            ).length
        };

        Object.entries(stats).forEach(([id, value]) => {
            const element = getElement(id);

            if (element) {
                element.textContent = value;
            }
        });
    }

    function updateCustomerStats() {
        const active = customers.filter(customer =>
            customer.is_active === true
        ).length;

        const inactive = customers.filter(customer =>
            customer.is_active === false
        ).length;

        if (getElement("customerTotalCount")) {
            getElement("customerTotalCount").textContent = customers.length;
        }

        if (getElement("customerActiveCount")) {
            getElement("customerActiveCount").textContent = active;
        }

        if (getElement("customerInactiveCount")) {
            getElement("customerInactiveCount").textContent = inactive;
        }
    }

    function renderCustomers() {
        const customerTableBody = getElement("customerTableBody");

        if (!customerTableBody) return;

        const customerSearch = getElement("customerSearch");
        const customerStatusFilter = getElement("customerStatusFilter");
        const customerEmptyState = getElement("customerEmptyState");

        const searchValue = customerSearch
            ? customerSearch.value.trim().toLowerCase()
            : "";

        const statusValue = customerStatusFilter
            ? customerStatusFilter.value
            : "all";

        const filteredCustomers = customers.filter(customer => {
            const searchableText = [
                customer.full_name,
                customer.username,
                customer.email,
                customer.phone,
                customer.address
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesStatus =
                statusValue === "all" ||
                (statusValue === "active" && customer.is_active === true) ||
                (statusValue === "inactive" && customer.is_active === false);

            return matchesSearch && matchesStatus;
        });

        customerTableBody.innerHTML = "";

        if (filteredCustomers.length === 0) {
            if (customerEmptyState) {
                customerEmptyState.hidden = false;
            }

            return;
        }

        if (customerEmptyState) {
            customerEmptyState.hidden = true;
        }

        filteredCustomers.forEach(customer => {
            const row = document.createElement("tr");
            const active = customer.is_active === true;

            row.innerHTML = `
                <td>
                    <div class="staff-name">
                        ${escapeHTML(customer.full_name || "—")}
                    </div>
                </td>
                <td>${escapeHTML(customer.username || "—")}</td>
                <td>${escapeHTML(customer.email || "—")}</td>
                <td>${escapeHTML(customer.phone || "—")}</td>
                <td>${escapeHTML(customer.address || "—")}</td>
                <td>
                    <span class="staff-status ${active ? "active" : "inactive"}">
                        ${active ? "Active" : "Inactive"}
                    </span>
                </td>
            `;

            customerTableBody.appendChild(row);
        });
    }

    async function loadProjectCustomers() {
        if (customersLoading) return;

        customersLoading = true;

        const customerTableBody = getElement("customerTableBody");
        const customerMessage = getElement("customerMessage");

        if (projectCustomer) {
            projectCustomer.innerHTML = `
                <option value="">Loading customers...</option>
            `;
        }

        if (customerTableBody) {
            customerTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-loading">
                        Loading customers...
                    </td>
                </tr>
            `;
        }

        if (customerMessage) {
            customerMessage.textContent = "";
            customerMessage.classList.remove("error");
        }

        try {
            const response = await apiRequest("/admin/customers");

            customers = Array.isArray(response) ? response : [];

            if (projectCustomer) {
                projectCustomer.innerHTML = `
                    <option value="">Select customer</option>
                `;

                customers.forEach(customer => {
                    const option = document.createElement("option");

                    option.value = customer.id;
                    option.textContent =
                        customer.full_name ||
                        customer.username ||
                        `Customer ${customer.id}`;

                    projectCustomer.appendChild(option);
                });

                if (customers.length === 0) {
                    projectCustomer.innerHTML = `
                        <option value="">No customers available</option>
                    `;
                }
            }

            updateCustomerStats();
            renderCustomers();
        } catch (error) {
            customers = [];

            if (projectCustomer) {
                projectCustomer.innerHTML = `
                    <option value="">Unable to load customers</option>
                `;
            }

            if (customerTableBody) {
                customerTableBody.innerHTML = "";
            }

            const customerEmptyState = getElement("customerEmptyState");

            if (customerEmptyState) {
                customerEmptyState.hidden = false;
            }

            if (customerMessage) {
                customerMessage.textContent = error.message;
                customerMessage.classList.add("error");
            }

            updateCustomerStats();

            console.error("Customer loading error:", error);
        } finally {
            customersLoading = false;
        }
    }

    const customerSearch = getElement("customerSearch");
    const customerStatusFilter = getElement("customerStatusFilter");
    const customerRefreshButton = getElement("customerRefreshButton");

    if (customerSearch) {
        customerSearch.addEventListener("input", renderCustomers);
    }

    if (customerStatusFilter) {
        customerStatusFilter.addEventListener("change", renderCustomers);
    }

    if (customerRefreshButton) {
        customerRefreshButton.addEventListener("click", loadProjectCustomers);
    }

    async function loadProjects() {
        if (!projectTableBody || projectsLoading) return;

        projectsLoading = true;

        projectTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="table-loading">
                    Loading projects...
                </td>
            </tr>
        `;

        if (projectEmptyState) {
            projectEmptyState.hidden = true;
        }

        showProjectMessage("");

        try {
            const response = await apiRequest("/admin/projects");

            projects = Array.isArray(response) ? response : [];

            renderProjects();
            updateProjectStats();
        } catch (error) {
            projects = [];
            projectTableBody.innerHTML = "";

            if (projectEmptyState) {
                projectEmptyState.hidden = false;
            }

            updateProjectStats();
            showProjectMessage(error.message, true);

            console.error("Project loading error:", error);
        } finally {
            projectsLoading = false;
        }
    }

    function renderProjects() {
        if (!projectTableBody) return;

        const searchValue = projectSearch
            ? projectSearch.value.trim().toLowerCase()
            : "";

        const statusValue = projectStatusFilter
            ? projectStatusFilter.value
            : "all";

        const filteredProjects = projects.filter(project => {
            const searchableText = [
                project.name,
                project.customer_name,
                project.location,
                project.status
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesStatus =
                statusValue === "all" ||
                String(project.status).toLowerCase() === statusValue.toLowerCase();

            return matchesSearch && matchesStatus;
        });

        projectTableBody.innerHTML = "";

        if (filteredProjects.length === 0) {
            if (projectEmptyState) {
                projectEmptyState.hidden = false;
            }

            return;
        }

        if (projectEmptyState) {
            projectEmptyState.hidden = true;
        }

        filteredProjects.forEach(project => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>
                    <div class="staff-name">${escapeHTML(project.name)}</div>
                </td>
                <td>${escapeHTML(project.customer_name || "—")}</td>
                <td>${escapeHTML(project.location || "—")}</td>
                <td>${escapeHTML(formatCurrency(project.budget))}</td>
                <td>
                    <span class="staff-status ${statusClass(project.status)}">
                        ${escapeHTML(project.status || "Unknown")}
                    </span>
                </td>
                <td>
                    <div class="staff-actions">
                        <button type="button"
                            class="staff-action-button"
                            data-project-action="assign"
                            data-project-id="${escapeHTML(project.id)}">
                            Assign Staff
                        </button>

                        <button type="button"
                            class="staff-action-button"
                            data-project-action="stages"
                            data-project-id="${escapeHTML(project.id)}">
                            View Stages
                        </button>
                    </div>
                </td>
            `;

            projectTableBody.appendChild(row);
        });
    }

    function createAssignmentModal() {
        const existingModal = getElement("staffAssignmentModal");

        if (existingModal) {
            existingModal.remove();
        }

        const modal = document.createElement("div");

        modal.id = "staffAssignmentModal";

        modal.style.cssText = `
            position:fixed;
            inset:0;
            z-index:99999;
            display:flex;
            align-items:center;
            justify-content:center;
            padding:20px;
            background:rgba(20,24,28,0.58);
        `;

        modal.innerHTML = `
            <div style="
                width:100%;
                max-width:520px;
                max-height:85vh;
                overflow-y:auto;
                background:#ffffff;
                border:1px solid #e7eaed;
                border-radius:16px;
                padding:24px;
                box-shadow:0 20px 60px rgba(0,0,0,0.18);
            ">
                <div style="
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    gap:16px;
                    margin-bottom:22px;
                ">
                    <div>
                        <h2 style="
                            margin:0;
                            color:#252a30;
                            font-size:21px;
                        ">Assign Project Staff</h2>
                        <p id="assignmentProjectName" style="
                            margin:6px 0 0;
                            color:#737b84;
                            font-size:13px;
                        ">Manage staff assigned to this project</p>
                    </div>

                    <button type="button"
                        id="closeAssignmentModal"
                        style="
                            width:36px;
                            height:36px;
                            border:0;
                            border-radius:8px;
                            background:#f1f3f5;
                            color:#252a30;
                            font-size:22px;
                            cursor:pointer;
                        ">×</button>
                </div>

                <label for="assignmentStaffSelect" style="
                    display:block;
                    margin-bottom:8px;
                    color:#737b84;
                    font-size:13px;
                ">Select Staff Member</label>

                <select id="assignmentStaffSelect" style="
                    width:100%;
                    padding:12px;
                    border:1px solid #e5e7eb;
                    border-radius:8px;
                    background:#ffffff;
                    color:#252a30;
                    margin-bottom:12px;
                ">
                    <option value="">Loading staff...</option>
                </select>

                <button type="button"
                    id="assignStaffButton"
                    style="
                        width:100%;
                        padding:12px;
                        border:0;
                        border-radius:8px;
                        background:#252a30;
                        color:#ffffff;
                        cursor:pointer;
                    ">Assign Staff</button>

                <p id="assignmentMessage" style="
                    min-height:18px;
                    margin:12px 0;
                    color:#527a62;
                    font-size:13px;
                "></p>

                <div style="
                    border-top:1px solid #e7eaed;
                    margin-top:18px;
                    padding-top:18px;
                ">
                    <h3 style="
                        margin:0 0 12px;
                        color:#252a30;
                        font-size:16px;
                    ">Assigned Staff</h3>

                    <div id="assignedStaffList">
                        <p style="color:#737b84;font-size:13px;">
                            Loading assigned staff...
                        </p>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        return modal;
    }

    async function openStaffAssignment(projectId) {
        const project = projects.find(item =>
            String(item.id) === String(projectId)
        );

        const modal = createAssignmentModal();

        const closeButton = getElement("closeAssignmentModal");
        const staffSelect = getElement("assignmentStaffSelect");
        const assignButton = getElement("assignStaffButton");
        const message = getElement("assignmentMessage");
        const assignedList = getElement("assignedStaffList");
        const projectName = getElement("assignmentProjectName");

        if (projectName && project) {
            projectName.textContent = project.name || "Project";
        }

        const closeModal = () => modal.remove();

        closeButton.addEventListener("click", closeModal);

        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeModal();
            }
        });

        const handleEscape = event => {
            if (event.key === "Escape" && getElement("staffAssignmentModal")) {
                closeModal();
                document.removeEventListener("keydown", handleEscape);
            }
        };

        document.addEventListener("keydown", handleEscape);

        let availableStaff = [];

        async function refreshAssignments() {
            assignedList.innerHTML = `
                <p style="color:#737b84;font-size:13px;">
                    Loading assigned staff...
                </p>
            `;

            try {
                const response = await apiRequest(
                    `/admin/projects/${encodeURIComponent(projectId)}/staff`
                );

                const assignedStaff = Array.isArray(response)
                    ? response
                    : [];

                assignedList.innerHTML = "";

                if (assignedStaff.length === 0) {
                    assignedList.innerHTML = `
                        <p style="color:#737b84;font-size:13px;">
                            No staff assigned to this project yet.
                        </p>
                    `;
                    return;
                }

                assignedStaff.forEach(staff => {
                    const item = document.createElement("div");

                    item.style.cssText = `
                        display:flex;
                        align-items:center;
                        justify-content:space-between;
                        gap:12px;
                        padding:12px 0;
                        border-bottom:1px solid #e7eaed;
                    `;

                    const details = document.createElement("div");

                    details.style.cssText = `
                        display:flex;
                        flex-direction:column;
                        gap:4px;
                        min-width:0;
                    `;

                    const name = document.createElement("strong");

                    name.style.cssText = `
                        color:#252a30;
                        font-size:14px;
                    `;

                    name.textContent = staff.full_name || staff.username || "Staff";

                    const designation = document.createElement("span");

                    designation.style.cssText = `
                        color:#737b84;
                        font-size:12px;
                    `;

                    designation.textContent =
                        staff.designation || staff.username || "";

                    details.appendChild(name);
                    details.appendChild(designation);

                    const removeButton = document.createElement("button");

                    removeButton.type = "button";
                    removeButton.textContent = "Remove";

                    removeButton.style.cssText = `
                        padding:8px 12px;
                        border:1px solid #ead8d5;
                        border-radius:7px;
                        background:#fff7f6;
                        color:#a35e55;
                        cursor:pointer;
                        font-size:12px;
                        flex-shrink:0;
                    `;

                    removeButton.addEventListener("click", async () => {
                        const confirmed = confirm(
                            `Remove ${staff.full_name || staff.username} from this project?`
                        );

                        if (!confirmed) return;

                        removeButton.disabled = true;
                        removeButton.textContent = "Removing...";

                        try {
                            await apiRequest(
                                `/admin/projects/${encodeURIComponent(projectId)}/assign-staff/${encodeURIComponent(staff.id)}`,
                                {
                                    method: "DELETE"
                                }
                            );

                            message.textContent =
                                "Staff member removed successfully.";

                            await refreshAssignments();
                        } catch (error) {
                            message.textContent = error.message;
                            message.style.color = "#a35e55";
                            removeButton.disabled = false;
                            removeButton.textContent = "Remove";
                        }
                    });

                    item.appendChild(details);
                    item.appendChild(removeButton);
                    assignedList.appendChild(item);
                });
            } catch (error) {
                assignedList.innerHTML = `
                    <p style="color:#a35e55;font-size:13px;">
                        ${escapeHTML(error.message)}
                    </p>
                `;
            }
        }

        try {
            const [staffResponse, assignedResponse] = await Promise.all([
                apiRequest("/admin/staff"),
                apiRequest(
                    `/admin/projects/${encodeURIComponent(projectId)}/staff`
                )
            ]);

            const allStaff = Array.isArray(staffResponse)
                ? staffResponse
                : [];

            const assignedStaff = Array.isArray(assignedResponse)
                ? assignedResponse
                : [];

            const assignedIds = assignedStaff.map(staff =>
                String(staff.id)
            );

            availableStaff = allStaff.filter(staff =>
                staff.is_active === true &&
                !assignedIds.includes(String(staff.id))
            );

            staffSelect.innerHTML = `
                <option value="">Choose staff member</option>
            `;

            availableStaff.forEach(staff => {
                const option = document.createElement("option");

                option.value = staff.id;
                option.textContent =
                    `${staff.full_name || staff.username} — ${staff.designation || "Staff"}`;

                staffSelect.appendChild(option);
            });

            if (availableStaff.length === 0) {
                staffSelect.innerHTML = `
                    <option value="">No available staff members</option>
                `;
            }

            await refreshAssignments();
        } catch (error) {
            staffSelect.innerHTML = `
                <option value="">Unable to load staff</option>
            `;

            message.textContent = error.message;
            message.style.color = "#a35e55";

            console.error("Staff assignment loading error:", error);
        }

        assignButton.addEventListener("click", async () => {
            const staffId = staffSelect.value;

            if (!staffId) {
                message.textContent = "Please select a staff member.";
                message.style.color = "#a35e55";
                return;
            }

            assignButton.disabled = true;
            assignButton.textContent = "Assigning...";
            message.textContent = "";

            try {
                await apiRequest(
                    `/admin/projects/${encodeURIComponent(projectId)}/assign-staff?staff_id=${encodeURIComponent(staffId)}`,
                    {
                        method: "POST"
                    }
                );

                message.textContent = "Staff assigned successfully.";
                message.style.color = "#527a62";

                await openStaffAssignment(projectId);
                modal.remove();
            } catch (error) {
                message.textContent = error.message;
                message.style.color = "#a35e55";
            } finally {
                assignButton.disabled = false;
                assignButton.textContent = "Assign Staff";
            }
        });
    }

    if (projectForm) {
        projectForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (projectFormMessage) {
                projectFormMessage.textContent = "";
                projectFormMessage.classList.remove("error");
            }

            const name = getElement("projectName")?.value.trim();
            const customerId = projectCustomer?.value;
            const location = getElement("projectLocation")?.value.trim();
            const budget = Number(getElement("projectBudget")?.value);
            const status = getElement("projectStatus")?.value;

            if (!name || !customerId || !location || !Number.isFinite(budget)) {
                if (projectFormMessage) {
                    projectFormMessage.textContent =
                        "Please fill in all project details correctly.";
                    projectFormMessage.classList.add("error");
                }

                return;
            }

            const projectData = {
                name,
                customer_id: Number(customerId),
                location,
                budget,
                status
            };

            if (projectSubmitButton) {
                projectSubmitButton.disabled = true;
                projectSubmitButton.textContent = "Creating...";
            }

            try {
                await apiRequest("/admin/projects", {
                    method: "POST",
                    body: JSON.stringify(projectData)
                });

                if (projectFormMessage) {
                    projectFormMessage.textContent =
                        "Project created successfully.";
                }

                projectForm.reset();

                await loadProjects();
                await loadAdminStats();
            } catch (error) {
                if (projectFormMessage) {
                    projectFormMessage.textContent = error.message;
                    projectFormMessage.classList.add("error");
                }

                console.error("Project creation error:", error);
            } finally {
                if (projectSubmitButton) {
                    projectSubmitButton.disabled = false;
                    projectSubmitButton.textContent = "Create Project";
                }
            }
        });
    }

    async function loadProjectStages(projectId) {
        if (!projectStagesList || !projectStagesPanel) return;

        projectStagesPanel.hidden = false;
        projectStagesPanel.dataset.projectId = projectId;
        projectStagesList.innerHTML = "Loading project stages...";

        if (projectStagesMessage) {
            projectStagesMessage.textContent = "";
            projectStagesMessage.classList.remove("error");
        }

        try {
            const response = await apiRequest(
                `/admin/projects/${encodeURIComponent(projectId)}/stages`
            );

            const stages = Array.isArray(response.stages)
                ? response.stages
                : [];

            if (projectStagesTitle) {
                projectStagesTitle.textContent =
                    `${response.name || "Project"} - Stages`;
            }

            projectStagesList.innerHTML = "";

            if (stages.length === 0) {
                projectStagesList.textContent =
                    "No stages found for this project.";
                return;
            }

            stages.forEach(stage => {
                const item = document.createElement("div");

                item.className = "project-stage-item";

                item.innerHTML = `
                    <div class="project-stage-details">
                        <strong>
                            ${escapeHTML(stage.stage_no)}.
                            ${escapeHTML(stage.name)}
                        </strong>
                        <span class="staff-status ${statusClass(stage.status)}">
                            ${escapeHTML(stage.status || "Pending")}
                        </span>
                    </div>
                    <select class="project-stage-status"
                        data-stage-id="${escapeHTML(stage.id)}">
                        <option value="Pending" ${stage.status === "Pending" ? "selected" : ""}>Pending</option>
                        <option value="In progress" ${stage.status === "In progress" ? "selected" : ""}>In progress</option>
                        <option value="Completed" ${stage.status === "Completed" ? "selected" : ""}>Completed</option>
                    </select>
                `;

                projectStagesList.appendChild(item);
            });
        } catch (error) {
            projectStagesList.textContent = "";

            if (projectStagesMessage) {
                projectStagesMessage.textContent = error.message;
                projectStagesMessage.classList.add("error");
            }

            console.error("Project stages loading error:", error);
        }
    }

    if (projectTableBody) {
        projectTableBody.addEventListener("click", event => {
            const button = event.target.closest("[data-project-action]");

            if (!button) return;

            const projectId = button.dataset.projectId;

            if (button.dataset.projectAction === "stages") {
                loadProjectStages(projectId);
            }

            if (button.dataset.projectAction === "assign") {
                openStaffAssignment(projectId);
            }
        });
    }

    if (projectStagesList) {
        projectStagesList.addEventListener("change", async event => {
            const select = event.target.closest("[data-stage-id]");

            if (!select) return;

            const stageId = select.dataset.stageId;
            const status = select.value;
            const projectId = projectStagesPanel.dataset.projectId;

            select.disabled = true;

            try {
                await apiRequest(
                    `/admin/stages/${encodeURIComponent(stageId)}`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({ status })
                    }
                );

                if (projectStagesMessage) {
                    projectStagesMessage.textContent =
                        "Stage status updated successfully.";
                    projectStagesMessage.classList.remove("error");
                }

                await loadProjects();
                await loadAdminStats();

                if (projectId) {
                    await loadProjectStages(projectId);
                }
            } catch (error) {
                if (projectStagesMessage) {
                    projectStagesMessage.textContent = error.message;
                    projectStagesMessage.classList.add("error");
                }

                console.error("Stage update error:", error);
            } finally {
                select.disabled = false;
            }
        });
    }

    if (projectRefreshButton) {
        projectRefreshButton.addEventListener("click", async () => {
            await loadProjects();
            await loadProjectCustomers();
        });
    }

    if (projectSearch) {
        projectSearch.addEventListener("input", renderProjects);
    }

    if (projectStatusFilter) {
        projectStatusFilter.addEventListener("change", renderProjects);
    }

    if (closeProjectStagesButton) {
        closeProjectStagesButton.addEventListener("click", () => {
            if (projectStagesPanel) {
                projectStagesPanel.hidden = true;
            }
        });
    }

    const paymentForm = getElement("paymentForm");
    const paymentProject = getElement("paymentProject");
    const paymentTitle = getElement("paymentTitle");
    const paymentAmount = getElement("paymentAmount");
    const paymentSubmitButton = getElement("paymentSubmitButton");
    const paymentFormMessage = getElement("paymentFormMessage");
    const paymentMessage = getElement("paymentMessage");
    const paymentTableBody = getElement("paymentTableBody");
    const paymentSearch = getElement("paymentSearch");
    const paymentStatusFilter = getElement("paymentStatusFilter");
    const paymentRefreshButton = getElement("paymentRefreshButton");
    const paymentEmptyState = getElement("paymentEmptyState");

    let payments = [];
    let paymentProjects = [];
    let paymentsLoading = false;
    let paymentProjectsLoading = false;

    function showPaymentMessage(message, isError = false) {
        if (!paymentMessage) return;

        paymentMessage.textContent = message;
        paymentMessage.classList.toggle("error", isError);
    }

    function showPaymentFormMessage(message, isError = false) {
        if (!paymentFormMessage) return;

        paymentFormMessage.textContent = message;
        paymentFormMessage.classList.toggle("error", isError);
    }

    function updatePaymentStats() {
        const stats = {
            paymentTotalCount: payments.length,
            paymentPendingCount: payments.filter(payment =>
                String(payment.status).toLowerCase() === "pending"
            ).length,
            paymentApprovedCount: payments.filter(payment => {
                const status = String(payment.status).toLowerCase();
                return status === "paid" || status === "approved";
            }).length,
            paymentRejectedCount: payments.filter(payment =>
                String(payment.status).toLowerCase() === "rejected"
            ).length
        };

        Object.entries(stats).forEach(([id, value]) => {
            const element = getElement(id);

            if (element) {
                element.textContent = value;
            }
        });
    }

    async function loadPaymentProjects() {
        if (!paymentProject || paymentProjectsLoading) return;

        paymentProjectsLoading = true;

        paymentProject.innerHTML = `
            <option value="">Loading projects...</option>
        `;

        try {
            const response = await apiRequest("/admin/projects");

            paymentProjects = Array.isArray(response) ? response : [];

            paymentProject.innerHTML = `
                <option value="">Select project</option>
            `;

            paymentProjects.forEach(project => {
                const option = document.createElement("option");

                option.value = project.id;
                option.textContent = project.name;

                paymentProject.appendChild(option);
            });

            if (paymentProjects.length === 0) {
                paymentProject.innerHTML = `
                    <option value="">No projects available</option>
                `;
            }
        } catch (error) {
            paymentProject.innerHTML = `
                <option value="">Unable to load projects</option>
            `;

            showPaymentFormMessage(error.message, true);
            console.error("Payment project loading error:", error);
        } finally {
            paymentProjectsLoading = false;
        }
    }

    function renderPayments() {
        if (!paymentTableBody) return;

        const searchValue = paymentSearch
            ? paymentSearch.value.trim().toLowerCase()
            : "";

        const statusValue = paymentStatusFilter
            ? paymentStatusFilter.value
            : "all";

        const filteredPayments = payments.filter(payment => {
            const searchableText = [
                payment.id,
                payment.project_name,
                payment.customer_name,
                payment.title,
                payment.amount,
                payment.status,
                payment.rejection_reason
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const paymentStatus = String(payment.status || "").toLowerCase();
            const filterStatus = statusValue.toLowerCase();
            const matchesStatus =
                filterStatus === "all" ||
                paymentStatus === filterStatus ||
                (
                    (filterStatus === "paid" || filterStatus === "approved") &&
                    (paymentStatus === "paid" || paymentStatus === "approved")
                );

            return matchesSearch && matchesStatus;
        });

        paymentTableBody.innerHTML = "";

        if (filteredPayments.length === 0) {
            if (paymentEmptyState) {
                paymentEmptyState.hidden = false;
            }

            return;
        }

        if (paymentEmptyState) {
            paymentEmptyState.hidden = true;
        }

        filteredPayments.forEach(payment => {
            const row = document.createElement("tr");
            const pending =
                String(payment.status).toLowerCase() === "pending";

            let actions = "—";

            if (pending) {
                actions = `
                    <div class="staff-actions">
                        <button type="button" class="staff-action-button"
                            data-payment-action="approve"
                            data-payment-id="${escapeHTML(payment.id)}">
                            Approve
                        </button>
                        <button type="button" class="staff-action-button delete"
                            data-payment-action="reject"
                            data-payment-id="${escapeHTML(payment.id)}">
                            Reject
                        </button>
                    </div>
                `;
            }

            row.innerHTML = `
                <td>${escapeHTML(payment.id)}</td>
                <td>
                    <div class="staff-name">
                        ${escapeHTML(payment.project_name || "—")}
                    </div>
                    <small>${escapeHTML(payment.customer_name || "")}</small>
                </td>
                <td>${escapeHTML(payment.title || "—")}</td>
                <td>${escapeHTML(formatCurrency(payment.amount))}</td>
                <td>
                    <span class="staff-status ${statusClass(payment.status)}">
                        ${escapeHTML(payment.status || "Unknown")}
                    </span>
                </td>
                <td class="payment-reason-cell">${escapeHTML(payment.rejection_reason || "—")}</td>
                <td>${actions}</td>
            `;

            paymentTableBody.appendChild(row);
        });
    }

    async function loadPayments({ clearMessage = true } = {}) {
        if (!paymentTableBody || paymentsLoading) return;

        paymentsLoading = true;

        paymentTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="table-loading">
                    Loading payment records...
                </td>
            </tr>
        `;

        if (paymentEmptyState) {
            paymentEmptyState.hidden = true;
        }

        if (clearMessage) {
            showPaymentMessage("");
        }

        try {
            const response = await apiRequest("/admin/payments");

            payments = Array.isArray(response) ? response : [];

            updatePaymentStats();
            renderPayments();
        } catch (error) {
            payments = [];
            updatePaymentStats();
            paymentTableBody.innerHTML = "";

            if (paymentEmptyState) {
                paymentEmptyState.hidden = false;
            }

            showPaymentMessage(error.message, true);
            console.error("Payment loading error:", error);
        } finally {
            paymentsLoading = false;
        }
    }

    if (paymentForm) {
        paymentForm.addEventListener("submit", async event => {
            event.preventDefault();

            showPaymentFormMessage("");

            const projectId = Number(paymentProject?.value);
            const title = paymentTitle?.value.trim();
            const amount = Number(paymentAmount?.value);

            if (
                !projectId ||
                !title ||
                title.length < 3 ||
                title.length > 100 ||
                !Number.isInteger(amount) ||
                amount <= 0
            ) {
                showPaymentFormMessage(
                    "Select a project, enter a title (3-100 characters), and enter a whole amount greater than 0.",
                    true
                );
                return;
            }

            if (paymentSubmitButton) {
                paymentSubmitButton.disabled = true;
                paymentSubmitButton.textContent = "Creating...";
            }

            try {
                await apiRequest("/admin/payments", {
                    method: "POST",
                    body: JSON.stringify({
                        project_id: projectId,
                        title,
                        amount
                    })
                });

                showPaymentFormMessage(
                    "Payment request created successfully."
                );

                paymentForm.reset();

                await loadPayments();
                await loadAdminStats();
            } catch (error) {
                showPaymentFormMessage(error.message, true);
                console.error("Payment creation error:", error);
            } finally {
                if (paymentSubmitButton) {
                    paymentSubmitButton.disabled = false;
                    paymentSubmitButton.textContent = "Create Request";
                }
            }
        });
    }

    const paymentDecisionModal = getElement("paymentDecisionModal");
    const paymentModalEyebrow = getElement("paymentModalEyebrow");
    const paymentModalTitle = getElement("paymentModalTitle");
    const paymentModalSummary = getElement("paymentModalSummary");
    const paymentDecisionForm = getElement("paymentDecisionForm");
    const paymentRejectionGroup = getElement("paymentRejectionGroup");
    const paymentRejectionReason = getElement("paymentRejectionReason");
    const paymentRejectionCounter = getElement("paymentRejectionCounter");
    const paymentModalMessage = getElement("paymentModalMessage");
    const paymentModalClose = getElement("paymentModalClose");
    const paymentModalCancel = getElement("paymentModalCancel");
    const paymentModalConfirm = getElement("paymentModalConfirm");

    let activePaymentDecision = null;
    let paymentDecisionSubmitting = false;

    function showPaymentModalMessage(message, isError = false) {
        if (!paymentModalMessage) return;

        paymentModalMessage.textContent = message;
        paymentModalMessage.classList.toggle("error", isError);
    }

    function updateRejectionCounter() {
        if (!paymentRejectionReason || !paymentRejectionCounter) return;

        const length = paymentRejectionReason.value.length;
        paymentRejectionCounter.textContent = `${length} / 255 characters`;
    }

    function closePaymentDecisionModal() {
        if (!paymentDecisionModal || paymentDecisionSubmitting) return;

        paymentDecisionModal.hidden = true;
        activePaymentDecision = null;
        showPaymentModalMessage("");

        if (paymentRejectionReason) {
            paymentRejectionReason.value = "";
        }

        updateRejectionCounter();
    }

    function openPaymentDecisionModal(paymentId, action) {
        const payment = payments.find(
            item => String(item.id) === String(paymentId)
        );

        if (!payment || !paymentDecisionModal) return;

        activePaymentDecision = {
            paymentId: payment.id,
            action
        };

        const isReject = action === "reject";

        if (paymentModalEyebrow) {
            paymentModalEyebrow.textContent = isReject
                ? "REJECT PAYMENT REQUEST"
                : "APPROVE PAYMENT REQUEST";
        }

        if (paymentModalTitle) {
            paymentModalTitle.textContent = isReject
                ? "Reject Payment"
                : "Approve Payment";
        }

        if (paymentModalSummary) {
            paymentModalSummary.innerHTML = `
                <strong>${escapeHTML(payment.title || "Payment request")} — ${escapeHTML(formatCurrency(payment.amount))}</strong>
                <span>Project: ${escapeHTML(payment.project_name || "—")} • Customer: ${escapeHTML(payment.customer_name || "—")}</span>
            `;
        }

        if (paymentRejectionGroup) {
            paymentRejectionGroup.hidden = !isReject;
        }

        if (paymentRejectionReason) {
            paymentRejectionReason.required = isReject;
            paymentRejectionReason.value = "";
            updateRejectionCounter();
        }

        if (paymentModalConfirm) {
            paymentModalConfirm.textContent = isReject
                ? "Reject Payment"
                : "Approve & Mark Paid";
            paymentModalConfirm.classList.toggle("danger-button", isReject);
        }

        showPaymentModalMessage(
            isReject
                ? ""
                : "Confirm that this payment has been received and should be marked as Paid."
        );

        paymentDecisionModal.hidden = false;

        if (isReject && paymentRejectionReason) {
            paymentRejectionReason.focus();
        } else if (paymentModalConfirm) {
            paymentModalConfirm.focus();
        }
    }

    if (paymentRejectionReason) {
        paymentRejectionReason.addEventListener("input", () => {
            updateRejectionCounter();
            if (paymentModalMessage?.classList.contains("error")) {
                showPaymentModalMessage("");
            }
        });
    }

    if (paymentModalClose) {
        paymentModalClose.addEventListener("click", closePaymentDecisionModal);
    }

    if (paymentModalCancel) {
        paymentModalCancel.addEventListener("click", closePaymentDecisionModal);
    }

    if (paymentDecisionModal) {
        paymentDecisionModal.addEventListener("click", event => {
            if (event.target === paymentDecisionModal) {
                closePaymentDecisionModal();
            }
        });
    }

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            paymentDecisionModal &&
            !paymentDecisionModal.hidden
        ) {
            closePaymentDecisionModal();
        }
    });

    if (paymentDecisionForm) {
        paymentDecisionForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (!activePaymentDecision || paymentDecisionSubmitting) return;

            const { paymentId, action } = activePaymentDecision;
            const isReject = action === "reject";
            const reason = paymentRejectionReason
                ? paymentRejectionReason.value.trim()
                : "";

            if (isReject && !reason) {
                showPaymentModalMessage(
                    "Please enter a rejection reason.",
                    true
                );
                if (paymentRejectionReason) {
                    paymentRejectionReason.focus();
                }
                return;
            }

            if (isReject && reason.length > 255) {
                showPaymentModalMessage(
                    "Rejection reason must be 255 characters or fewer.",
                    true
                );
                return;
            }

            const decisionData = isReject
                ? { status: "Rejected", rejection_reason: reason }
                : { status: "Paid" };

            paymentDecisionSubmitting = true;

            if (paymentModalConfirm) {
                paymentModalConfirm.disabled = true;
                paymentModalConfirm.textContent = isReject
                    ? "Rejecting..."
                    : "Approving...";
            }

            if (paymentModalCancel) {
                paymentModalCancel.disabled = true;
            }

            let decisionSucceeded = false;

            try {
                await apiRequest(
                    `/admin/payments/${encodeURIComponent(paymentId)}/decision`,
                    {
                        method: "PATCH",
                        body: JSON.stringify(decisionData)
                    }
                );
                decisionSucceeded = true;
            } catch (error) {
                showPaymentModalMessage(error.message, true);
                console.error("Payment decision error:", error);
            } finally {
                paymentDecisionSubmitting = false;

                if (paymentModalConfirm) {
                    paymentModalConfirm.disabled = false;
                    paymentModalConfirm.textContent = isReject
                        ? "Reject Payment"
                        : "Approve & Mark Paid";
                }

                if (paymentModalCancel) {
                    paymentModalCancel.disabled = false;
                }
            }

            if (decisionSucceeded) {
                closePaymentDecisionModal();

                showPaymentMessage(
                    isReject
                        ? "Payment rejected successfully."
                        : "Payment approved and marked as Paid."
                );

                await loadPayments({ clearMessage: false });
                await loadAdminStats();
            }
        });
    }

    if (paymentTableBody) {
        paymentTableBody.addEventListener("click", event => {
            const button = event.target.closest("[data-payment-action]");

            if (!button) return;

            const paymentId = button.dataset.paymentId;
            const action = button.dataset.paymentAction;

            if (action === "approve" || action === "reject") {
                openPaymentDecisionModal(paymentId, action);
            }
        });
    }

    if (paymentSearch) {
        paymentSearch.addEventListener("input", renderPayments);
    }

    if (paymentStatusFilter) {
        paymentStatusFilter.addEventListener("change", renderPayments);
    }

    if (paymentRefreshButton) {
        paymentRefreshButton.addEventListener("click", async () => {
            await loadPayments();
            await loadPaymentProjects();
        });
    }

    const materialForm = getElement("materialForm");
    const materialProject = getElement("materialProject");
    const materialFilterProject = getElement("materialFilterProject");
    const materialName = getElement("materialName");
    const materialQuantity = getElement("materialQuantity");
    const materialUnit = getElement("materialUnit");
    const materialPrice = getElement("materialPrice");
    const materialSupplier = getElement("materialSupplier");
    const materialSubmitButton = getElement("materialSubmitButton");
    const materialFormMessage = getElement("materialFormMessage");
    const materialMessage = getElement("materialMessage");
    const materialTableBody = getElement("materialTableBody");
    const materialSearch = getElement("materialSearch");
    const materialRefreshButton = getElement("materialRefreshButton");
    const materialEmptyState = getElement("materialEmptyState");

    let materialProjects = [];
    let materials = [];
    let materialsLoading = false;
    let materialProjectsLoading = false;

    function showMaterialMessage(message, isError = false) {
        if (!materialMessage) return;

        materialMessage.textContent = message;
        materialMessage.classList.toggle("error", isError);
    }

    function showMaterialFormMessage(message, isError = false) {
        if (!materialFormMessage) return;

        materialFormMessage.textContent = message;
        materialFormMessage.classList.toggle("error", isError);
    }

    function updateMaterialStats() {
        const count = getElement("materialTotalCount");

        if (count) {
            count.textContent = materials.length;
        }
    }

    function populateMaterialProjects() {
        [materialProject, materialFilterProject].forEach(select => {
            if (!select) return;

            const selectedValue = select.value;

            select.innerHTML = `
                <option value="">Select project</option>
            `;

            materialProjects.forEach(project => {
                const option = document.createElement("option");

                option.value = project.id;
                option.textContent = project.name || `Project ${project.id}`;

                select.appendChild(option);
            });

            if (
                selectedValue &&
                materialProjects.some(project =>
                    String(project.id) === String(selectedValue)
                )
            ) {
                select.value = selectedValue;
            }
        });
    }

    async function loadMaterialProjects() {
        if (materialProjectsLoading) return;

        if (!materialProject && !materialFilterProject) return;

        materialProjectsLoading = true;

        if (materialProject) {
            materialProject.innerHTML = `
                <option value="">Loading projects...</option>
            `;
        }

        if (materialFilterProject) {
            materialFilterProject.innerHTML = `
                <option value="">Loading projects...</option>
            `;
        }

        try {
            const response = await apiRequest("/admin/projects");

            materialProjects = Array.isArray(response) ? response : [];

            populateMaterialProjects();

            if (materialProjects.length === 0) {
                if (materialProject) {
                    materialProject.innerHTML = `
                        <option value="">No projects available</option>
                    `;
                }

                if (materialFilterProject) {
                    materialFilterProject.innerHTML = `
                        <option value="">No projects available</option>
                    `;
                }

                materials = [];
                updateMaterialStats();
                renderMaterials();
            }
        } catch (error) {
            materialProjects = [];

            if (materialProject) {
                materialProject.innerHTML = `
                    <option value="">Unable to load projects</option>
                `;
            }

            if (materialFilterProject) {
                materialFilterProject.innerHTML = `
                    <option value="">Unable to load projects</option>
                `;
            }

            showMaterialMessage(error.message, true);
            console.error("Material project loading error:", error);
        } finally {
            materialProjectsLoading = false;
        }
    }

    function renderMaterials() {
        if (!materialTableBody) return;

        const searchValue = materialSearch
            ? materialSearch.value.trim().toLowerCase()
            : "";

        const filteredMaterials = materials.filter(material => {
            const searchableText = [
                material.id,
                material.name,
                material.quantity,
                material.unit,
                material.price,
                material.supplier
            ].join(" ").toLowerCase();

            return searchableText.includes(searchValue);
        });

        materialTableBody.innerHTML = "";

        if (filteredMaterials.length === 0) {
            if (materialEmptyState) {
                materialEmptyState.hidden = false;
            }

            return;
        }

        if (materialEmptyState) {
            materialEmptyState.hidden = true;
        }

        filteredMaterials.forEach(material => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(material.id)}</td>
                <td>
                    <div class="staff-name">
                        ${escapeHTML(material.name || "—")}
                    </div>
                </td>
                <td>${escapeHTML(material.quantity ?? "—")}</td>
                <td>${escapeHTML(material.unit || "—")}</td>
                <td>${escapeHTML(formatCurrency(material.price))}</td>
                <td>${escapeHTML(material.supplier || "—")}</td>
            `;

            materialTableBody.appendChild(row);
        });
    }

    async function loadMaterials(projectId) {
        if (!materialTableBody || !projectId || materialsLoading) return;

        materialsLoading = true;

        materialTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="table-loading">
                    Loading materials...
                </td>
            </tr>
        `;

        if (materialEmptyState) {
            materialEmptyState.hidden = true;
        }

        showMaterialMessage("");

        try {
            const response = await apiRequest(
                `/materials/project/${encodeURIComponent(projectId)}`
            );

            materials = Array.isArray(response) ? response : [];

            updateMaterialStats();
            renderMaterials();
        } catch (error) {
            materials = [];
            updateMaterialStats();
            materialTableBody.innerHTML = "";

            if (materialEmptyState) {
                materialEmptyState.hidden = false;
            }

            showMaterialMessage(error.message, true);
            console.error("Material loading error:", error);
        } finally {
            materialsLoading = false;
        }
    }

    if (materialForm) {
        materialForm.addEventListener("submit", async event => {
            event.preventDefault();

            showMaterialFormMessage("");

            const projectId = Number(materialProject?.value);
            const name = materialName?.value.trim();
            const quantity = Number(materialQuantity?.value);
            const unit = materialUnit?.value.trim();
            const price = Number(materialPrice?.value);
            const supplier = materialSupplier?.value.trim() || "";

            if (
                !projectId ||
                !name ||
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                !unit ||
                !Number.isFinite(price) ||
                price < 0
            ) {
                showMaterialFormMessage(
                    "Please enter valid material details and select a project.",
                    true
                );
                return;
            }

            const materialData = {
                project_id: projectId,
                name,
                quantity,
                unit,
                price,
                supplier
            };

            if (materialSubmitButton) {
                materialSubmitButton.disabled = true;
                materialSubmitButton.textContent = "Adding...";
            }

            try {
                await apiRequest("/materials", {
                    method: "POST",
                    body: JSON.stringify(materialData)
                });

                showMaterialFormMessage(
                    "Material added successfully."
                );

                const selectedProject = String(projectId);

                materialForm.reset();

                if (materialProject) {
                    materialProject.value = selectedProject;
                }

                if (materialFilterProject) {
                    materialFilterProject.value = selectedProject;
                }

                await loadMaterials(projectId);
            } catch (error) {
                showMaterialFormMessage(error.message, true);
                console.error("Material creation error:", error);
            } finally {
                if (materialSubmitButton) {
                    materialSubmitButton.disabled = false;
                    materialSubmitButton.textContent = "Add Material";
                }
            }
        });
    }

    if (materialProject) {
        materialProject.addEventListener("change", async () => {
            const projectId = materialProject.value;

            if (materialFilterProject) {
                materialFilterProject.value = projectId;
            }

            if (!projectId) {
                materials = [];
                updateMaterialStats();
                renderMaterials();
                return;
            }

            await loadMaterials(projectId);
        });
    }

    if (materialFilterProject) {
        materialFilterProject.addEventListener("change", async () => {
            const projectId = materialFilterProject.value;

            if (materialProject) {
                materialProject.value = projectId;
            }

            if (!projectId) {
                materials = [];
                updateMaterialStats();
                renderMaterials();
                return;
            }

            await loadMaterials(projectId);
        });
    }

    if (materialSearch) {
        materialSearch.addEventListener("input", renderMaterials);
    }

    if (materialRefreshButton) {
        materialRefreshButton.addEventListener("click", async () => {
            const projectId =
                materialFilterProject?.value ||
                materialProject?.value;

            await loadMaterialProjects();

            if (projectId) {
                if (materialProject) {
                    materialProject.value = projectId;
                }

                if (materialFilterProject) {
                    materialFilterProject.value = projectId;
                }

                await loadMaterials(projectId);
            }
        });
    }

    const projectImageForm = getElement("projectImageForm");
    const imageProject = getElement("imageProject");
    const imageTitle = getElement("imageTitle");
    const projectImageFile = getElement("projectImageFile");
    const projectImagePreview = getElement("projectImagePreview");
    const imagePreviewContainer = getElement("imagePreviewContainer");
    const imageFormMessage = getElement("imageFormMessage");
    const imageMessage = getElement("imageMessage");
    const imageSubmitButton = getElement("imageSubmitButton");
    const imageRefreshButton = getElement("imageRefreshButton");
    const imageSearch = getElement("imageSearch");
    const imageProjectFilter = getElement("imageProjectFilter");
    const projectImageGallery = getElement("projectImageGallery");
    const imageEmptyState = getElement("imageEmptyState");

    let projectImages = [];
    let imageProjects = [];
    let imageProjectsLoading = false;
    let imagesLoading = false;
    let imagePreviewUrl = null;

    function showImageMessage(message, isError = false) {
        if (!imageMessage) return;

        imageMessage.textContent = message;
        imageMessage.classList.toggle("error", isError);
    }

    function showImageFormMessage(message, isError = false) {
        if (!imageFormMessage) return;

        imageFormMessage.textContent = message;
        imageFormMessage.classList.toggle("error", isError);
    }

    function updateImageStats() {
        const count = getElement("imageTotalCount");

        if (count) {
            count.textContent = projectImages.length;
        }
    }

    function clearImagePreview() {
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
            imagePreviewUrl = null;
        }

        if (projectImagePreview) {
            projectImagePreview.removeAttribute("src");
        }

        if (imagePreviewContainer) {
            imagePreviewContainer.hidden = true;
        }

        if (projectImageFile) {
            projectImageFile.value = "";
        }
    }

    function populateImageProjects() {
        [imageProject, imageProjectFilter].forEach(select => {
            if (!select) return;

            const selectedValue = select.value;

            select.innerHTML = select === imageProjectFilter
                ? `<option value="">All Projects</option>`
                : `<option value="">Select Project</option>`;

            imageProjects.forEach(project => {
                const option = document.createElement("option");

                option.value = project.id;
                option.textContent = project.name || `Project ${project.id}`;

                select.appendChild(option);
            });

            if (
                selectedValue &&
                imageProjects.some(project =>
                    String(project.id) === String(selectedValue)
                )
            ) {
                select.value = selectedValue;
            }
        });
    }

    async function loadImageProjects() {
        if (imageProjectsLoading) return;

        if (!imageProject && !imageProjectFilter) return;

        imageProjectsLoading = true;

        if (imageProject) {
            imageProject.innerHTML = `
                <option value="">Loading projects...</option>
            `;
        }

        if (imageProjectFilter) {
            imageProjectFilter.innerHTML = `
                <option value="">Loading projects...</option>
            `;
        }

        try {
            const response = await apiRequest("/admin/projects");

            imageProjects = Array.isArray(response) ? response : [];

            populateImageProjects();

            if (imageProjects.length === 0) {
                if (imageProject) {
                    imageProject.innerHTML = `
                        <option value="">No projects available</option>
                    `;
                }

                if (imageProjectFilter) {
                    imageProjectFilter.innerHTML = `
                        <option value="">All Projects</option>
                    `;
                }
            }
        } catch (error) {
            imageProjects = [];

            if (imageProject) {
                imageProject.innerHTML = `
                    <option value="">Unable to load projects</option>
                `;
            }

            if (imageProjectFilter) {
                imageProjectFilter.innerHTML = `
                    <option value="">All Projects</option>
                `;
            }

            showImageFormMessage(error.message, true);
            console.error("Image project loading error:", error);
        } finally {
            imageProjectsLoading = false;
        }
    }

    function renderProjectImages() {
        if (!projectImageGallery) return;

        const searchValue = imageSearch
            ? imageSearch.value.trim().toLowerCase()
            : "";

        const filteredImages = projectImages.filter(image => {
            const searchableText = [
                image.id,
                image.project_name,
                image.customer_name,
                image.title,
                image.uploaded_by
            ].join(" ").toLowerCase();

            return searchableText.includes(searchValue);
        });

        projectImageGallery.innerHTML = "";

        if (filteredImages.length === 0) {
            if (imageEmptyState) {
                imageEmptyState.hidden = false;
            }

            return;
        }

        if (imageEmptyState) {
            imageEmptyState.hidden = true;
        }

        filteredImages.forEach(image => {
            const card = document.createElement("article");

            card.className = "project-image-card";

            const uploadedDate = image.uploaded_at
                ? new Date(image.uploaded_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                })
                : "Date unavailable";

            card.innerHTML = `
                <div class="project-image-card-preview">
                    <img
                        src="${escapeHTML(image.image_url)}"
                        alt="${escapeHTML(image.title || "Project image")}"
                        loading="lazy"
                    >
                </div>

                <div class="project-image-card-content">
                    <div class="project-image-card-heading">
                        <h3>${escapeHTML(image.title || "Untitled image")}</h3>
                        <span>#${escapeHTML(image.id)}</span>
                    </div>

                    <p class="project-image-project">
                        ${escapeHTML(image.project_name || "Unknown project")}
                    </p>

                    <div class="project-image-meta">
                        <span>Customer: ${escapeHTML(image.customer_name || "—")}</span>
                        <span>Uploaded by: ${escapeHTML(image.uploaded_by || "—")}</span>
                        <span>${escapeHTML(uploadedDate)}</span>
                    </div>

                    <div class="project-image-actions">
                        <a
                            href="${escapeHTML(image.image_url)}"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="secondary-button"
                        >
                            View Image
                        </a>

                        <button
                            type="button"
                            class="staff-action-button delete"
                            data-image-action="delete"
                            data-image-id="${escapeHTML(image.id)}"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            `;

            const imageElement = card.querySelector("img");

            imageElement.addEventListener("error", () => {
                imageElement.alt = "Image could not be loaded";
                imageElement.style.display = "none";
            });

            projectImageGallery.appendChild(card);
        });
    }

    async function loadProjectImages(projectId = "") {
        if (!projectImageGallery || imagesLoading) return;

        imagesLoading = true;

        projectImageGallery.innerHTML = `
            <div class="table-loading">
                Loading project images...
            </div>
        `;

        if (imageEmptyState) {
            imageEmptyState.hidden = true;
        }

        showImageMessage("");

        try {
            const query = projectId
                ? `?project_id=${encodeURIComponent(projectId)}`
                : "";

            const response = await apiRequest(`/project-images${query}`);

            projectImages = Array.isArray(response) ? response : [];

            updateImageStats();
            renderProjectImages();
        } catch (error) {
            projectImages = [];

            updateImageStats();
            projectImageGallery.innerHTML = "";

            if (imageEmptyState) {
                imageEmptyState.hidden = false;
            }

            showImageMessage(error.message, true);
            console.error("Project image loading error:", error);
        } finally {
            imagesLoading = false;
        }
    }

    if (projectImageFile) {
        projectImageFile.addEventListener("change", () => {
            showImageFormMessage("");

            const file = projectImageFile.files?.[0];

            if (!file) {
                clearImagePreview();
                return;
            }

            const allowedExtensions = [
                "jpg",
                "jpeg",
                "png",
                "webp",
                "avif"
            ];

            const extension = file.name
                .split(".")
                .pop()
                .toLowerCase();

            if (!allowedExtensions.includes(extension)) {
                showImageFormMessage(
                    "Please select a JPG, JPEG, PNG, WEBP or AVIF image.",
                    true
                );

                clearImagePreview();
                return;
            }

            if (file.type && !file.type.startsWith("image/")) {
                showImageFormMessage(
                    "The selected file is not a valid image.",
                    true
                );

                clearImagePreview();
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                showImageFormMessage(
                    "Image size must be 5 MB or less.",
                    true
                );

                clearImagePreview();
                return;
            }

            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
            }

            imagePreviewUrl = URL.createObjectURL(file);

            if (projectImagePreview) {
                projectImagePreview.src = imagePreviewUrl;
            }

            if (imagePreviewContainer) {
                imagePreviewContainer.hidden = false;
            }
        });
    }

    if (projectImageForm) {
        projectImageForm.addEventListener("submit", async event => {
            event.preventDefault();

            showImageFormMessage("");

            const projectId = imageProject?.value;
            const title = imageTitle?.value.trim();
            const file = projectImageFile?.files?.[0];

            if (!projectId) {
                showImageFormMessage(
                    "Please select a project.",
                    true
                );
                return;
            }

            if (!title || title.length < 2 || title.length > 120) {
                showImageFormMessage(
                    "Image title must contain between 2 and 120 characters.",
                    true
                );
                return;
            }

            if (!file) {
                showImageFormMessage(
                    "Please select an image to upload.",
                    true
                );
                return;
            }

            const allowedExtensions = [
                "jpg",
                "jpeg",
                "png",
                "webp",
                "avif"
            ];

            const extension = file.name
                .split(".")
                .pop()
                .toLowerCase();

            if (!allowedExtensions.includes(extension)) {
                showImageFormMessage(
                    "Please select a JPG, JPEG, PNG, WEBP or AVIF image.",
                    true
                );
                return;
            }

            if (file.type && !file.type.startsWith("image/")) {
                showImageFormMessage(
                    "The selected file is not a valid image.",
                    true
                );
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                showImageFormMessage(
                    "Image size must be 5 MB or less.",
                    true
                );
                return;
            }

            const formData = new FormData();

            formData.append("project_id", projectId);
            formData.append("title", title);
            formData.append("file", file);

            if (imageSubmitButton) {
                imageSubmitButton.disabled = true;
                imageSubmitButton.textContent = "Uploading...";
            }

            try {
                await apiRequest("/project-images", {
                    method: "POST",
                    body: formData
                });

                showImageFormMessage(
                    "Project image uploaded successfully."
                );

                projectImageForm.reset();
                clearImagePreview();

                if (imageProject) {
                    imageProject.value = projectId;
                }

                await loadProjectImages(
                    imageProjectFilter?.value || ""
                );

                await loadAdminStats();
            } catch (error) {
                showImageFormMessage(error.message, true);
                console.error("Project image upload error:", error);
            } finally {
                if (imageSubmitButton) {
                    imageSubmitButton.disabled = false;
                    imageSubmitButton.textContent = "Upload Image";
                }
            }
        });
    }

    if (projectImageGallery) {
        projectImageGallery.addEventListener("click", async event => {
            const button = event.target.closest("[data-image-action]");

            if (!button) return;

            const imageId = button.dataset.imageId;
            const action = button.dataset.imageAction;

            if (action !== "delete") return;

            const confirmed = confirm(
                "Are you sure you want to permanently delete this project image?"
            );

            if (!confirmed) return;

            button.disabled = true;

            try {
                await apiRequest(
                    `/project-images/${encodeURIComponent(imageId)}`,
                    {
                        method: "DELETE"
                    }
                );

                showImageMessage("Project image deleted successfully.");

                await loadProjectImages(
                    imageProjectFilter?.value || ""
                );
            } catch (error) {
                showImageMessage(error.message, true);
                console.error("Project image deletion error:", error);
            } finally {
                button.disabled = false;
            }
        });
    }

    if (imageSearch) {
        imageSearch.addEventListener("input", renderProjectImages);
    }

    if (imageProjectFilter) {
        imageProjectFilter.addEventListener("change", async () => {
            await loadProjectImages(imageProjectFilter.value);
        });
    }

    if (imageRefreshButton) {
        imageRefreshButton.addEventListener("click", async () => {
            await loadImageProjects();
            await loadProjectImages(imageProjectFilter?.value || "");
        });
    }

    const complaintTableBody = getElement("complaintTableBody");
    const complaintSearch = getElement("complaintSearch");
    const complaintStatusFilter = getElement("complaintStatusFilter");
    const complaintRefreshButton = getElement("complaintRefreshButton");
    const complaintMessage = getElement("complaintMessage");
    const complaintEmptyState = getElement("complaintEmptyState");

    let complaints = [];
    let complaintsLoading = false;

    function showComplaintMessage(message, isError = false) {
        if (!complaintMessage) return;

        complaintMessage.textContent = message;
        complaintMessage.classList.toggle("error", isError);
    }

    function updateComplaintStats() {
        const stats = {
            complaintTotalCount: complaints.length,
            complaintPendingCount: complaints.filter(complaint =>
                complaint.status === "Pending"
            ).length,
            complaintProgressCount: complaints.filter(complaint =>
                complaint.status === "In Progress"
            ).length,
            complaintResolvedCount: complaints.filter(complaint =>
                complaint.status === "Resolved"
            ).length,
            complaintRejectedCount: complaints.filter(complaint =>
                complaint.status === "Rejected"
            ).length
        };

        Object.entries(stats).forEach(([id, value]) => {
            const element = getElement(id);

            if (element) {
                element.textContent = value;
            }
        });
    }

    async function loadComplaints() {
        if (!complaintTableBody || complaintsLoading) return;

        complaintsLoading = true;

        complaintTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="table-loading">
                    Loading complaints...
                </td>
            </tr>
        `;

        if (complaintEmptyState) {
            complaintEmptyState.hidden = true;
        }

        showComplaintMessage("");

        try {
            const response = await apiRequest("/complaints");

            complaints = Array.isArray(response) ? response : [];

            updateComplaintStats();
            renderComplaints();
        } catch (error) {
            complaints = [];

            updateComplaintStats();
            complaintTableBody.innerHTML = "";

            if (complaintEmptyState) {
                complaintEmptyState.hidden = false;
            }

            showComplaintMessage(error.message, true);

            console.error("Complaint loading error:", error);
        } finally {
            complaintsLoading = false;
        }
    }

    function renderComplaints() {
        if (!complaintTableBody) return;

        const searchValue = complaintSearch
            ? complaintSearch.value.trim().toLowerCase()
            : "";

        const statusValue = complaintStatusFilter
            ? complaintStatusFilter.value
            : "all";

        const filteredComplaints = complaints.filter(complaint => {
            const searchableText = [
                complaint.id,
                complaint.customer_name,
                complaint.project_name,
                complaint.title,
                complaint.description,
                complaint.status,
                complaint.response
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesStatus =
                statusValue === "all" ||
                String(complaint.status).toLowerCase() === statusValue.toLowerCase();

            return matchesSearch && matchesStatus;
        });

        complaintTableBody.innerHTML = "";

        if (filteredComplaints.length === 0) {
            if (complaintEmptyState) {
                complaintEmptyState.hidden = false;
            }

            return;
        }

        if (complaintEmptyState) {
            complaintEmptyState.hidden = true;
        }

        filteredComplaints.forEach(complaint => {
            const row = document.createElement("tr");

            const closed =
                complaint.status === "Resolved" ||
                complaint.status === "Rejected";

            const createdDate = complaint.created_at
                ? new Date(complaint.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                })
                : "—";

            row.innerHTML = `
                <td>${escapeHTML(complaint.id)}</td>

                <td>
                    <div class="staff-name">
                        ${escapeHTML(complaint.customer_name || "—")}
                    </div>
                </td>

                <td>${escapeHTML(complaint.project_name || "—")}</td>

                <td>
                    <div class="staff-name">
                        ${escapeHTML(complaint.title || "—")}
                    </div>
                    <small>${escapeHTML(complaint.description || "")}</small>
                </td>

                <td>${escapeHTML(createdDate)}</td>

                <td>
                    <span class="staff-status ${statusClass(complaint.status)}">
                        ${escapeHTML(complaint.status || "Unknown")}
                    </span>
                </td>

                <td>
                    ${
                        closed
                            ? `
                                <span>${escapeHTML(complaint.response || "No response")}</span>
                            `
                            : `
                                <div class="complaint-update-fields">
                                    <select
                                        class="complaint-status-select"
                                        data-complaint-status="${escapeHTML(complaint.id)}"
                                    >
                                        <option value="Pending" ${complaint.status === "Pending" ? "selected" : ""}>Pending</option>
                                        <option value="In Progress" ${complaint.status === "In Progress" ? "selected" : ""}>In Progress</option>
                                        <option value="Resolved">Resolved</option>
                                        <option value="Rejected">Rejected</option>
                                    </select>

                                    <textarea
                                        class="complaint-response-input"
                                        data-complaint-response="${escapeHTML(complaint.id)}"
                                        rows="2"
                                        placeholder="Enter company response"
                                    >${escapeHTML(complaint.response || "")}</textarea>

                                    <button
                                        type="button"
                                        class="staff-action-button"
                                        data-complaint-action="update"
                                        data-complaint-id="${escapeHTML(complaint.id)}"
                                    >
                                        Update
                                    </button>
                                </div>
                            `
                    }
                </td>
            `;

            complaintTableBody.appendChild(row);
        });
    }

    if (complaintTableBody) {
        complaintTableBody.addEventListener("click", async event => {
            const button = event.target.closest("[data-complaint-action]");

            if (!button) return;

            if (button.dataset.complaintAction !== "update") return;

            const complaintId = button.dataset.complaintId;

            const statusSelect = complaintTableBody.querySelector(
                `[data-complaint-status="${complaintId}"]`
            );

            const responseInput = complaintTableBody.querySelector(
                `[data-complaint-response="${complaintId}"]`
            );

            if (!statusSelect || !responseInput) return;

            const status = statusSelect.value;
            const response = responseInput.value.trim();

            if (status === "Resolved" || status === "Rejected") {
                const confirmed = confirm(
                    `Are you sure you want to close this complaint as ${status}? This action cannot be reversed.`
                );

                if (!confirmed) return;
            }

            button.disabled = true;
            button.textContent = "Updating...";

            try {
                await apiRequest(
                    `/complaints/${encodeURIComponent(complaintId)}`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({
                            status,
                            response
                        })
                    }
                );

                showComplaintMessage(
                    "Complaint updated successfully."
                );

                await loadComplaints();
                await loadAdminStats();
            } catch (error) {
                showComplaintMessage(error.message, true);

                console.error("Complaint update error:", error);
            } finally {
                button.disabled = false;
                button.textContent = "Update";
            }
        });
    }

    if (complaintSearch) {
        complaintSearch.addEventListener("input", renderComplaints);
    }

    if (complaintStatusFilter) {
        complaintStatusFilter.addEventListener("change", renderComplaints);
    }

    if (complaintRefreshButton) {
        complaintRefreshButton.addEventListener("click", loadComplaints);
    }

    function showSection(sectionName, updateHash = true) {
        if (!allowedSections.includes(sectionName)) {
            sectionName = "dashboard";
        }

        sections.forEach(section => {
            section.hidden =
                section.dataset.sectionPanel !== sectionName;
        });

        navLinks.forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.section === sectionName
            );
        });

        const activeLink = document.querySelector(
            `[data-section="${sectionName}"]`
        );

        if (activeLink && currentSectionLabel) {
            const label = activeLink.querySelector("span:last-child");

            currentSectionLabel.textContent = label
                ? label.textContent.trim()
                : activeLink.textContent.trim();
        }

        if (sidebar) {
            sidebar.classList.remove("open");
        }

        if (overlay) {
            overlay.classList.remove("show");
        }

        if (updateHash && window.location.hash !== `#${sectionName}`) {
            window.location.hash = sectionName;
        }

        if (sectionName === "dashboard") {
            loadAdminStats();
        }

        if (sectionName === "staff") {
            loadStaff();
        }

        if (sectionName === "projects") {
            loadProjects();
            loadProjectCustomers();
        }

        if (sectionName === "customers") {
            loadProjectCustomers();
        }

        if (sectionName === "payments") {
            loadPayments();
            loadPaymentProjects();
        }

        if (sectionName === "materials") {
            loadMaterialProjects();
        }

        if (sectionName === "images") {
            loadImageProjects();
            loadProjectImages(imageProjectFilter?.value || "");
        }

        if (sectionName === "complaints") {
            loadComplaints();
        }
    }

    navLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showSection(link.dataset.section);
        });
    });

    document.querySelectorAll("[data-go-section]").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.goSection);
        });
    });

    if (menuToggle && sidebar && overlay) {
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", () => {
            sidebar.classList.remove("open");
            overlay.classList.remove("show");
        });
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", () => {
            const confirmed = window.confirm(
                "Are you sure you want to log out?"
            );

            if (!confirmed) return;

            const storageKeys = [
                "token",
                "access_token",
                "customer_name",
                "admin_name",
                "role",
                "user"
            ];

            storageKeys.forEach(key => {
                localStorage.removeItem(key);
                sessionStorage.removeItem(key);
            });

            window.location.replace("/login");
        });
    }

    window.addEventListener("hashchange", () => {
        const sectionName = window.location.hash.replace("#", "");
        showSection(sectionName, false);
    });

    const requestedSection = window.location.hash.replace("#", "");

    showSection(
        allowedSections.includes(requestedSection)
            ? requestedSection
            : "dashboard",
        false
    );
});
