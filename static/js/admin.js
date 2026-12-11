
document.addEventListener("DOMContentLoaded", () => {

  
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    if (!token) {
        window.location.href = "/login";
        return;
    }


    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const overlay = document.getElementById("sidebarOverlay");
    const logoutButton = document.getElementById("logoutButton");

    const navLinks = document.querySelectorAll("[data-section]");
    const sections = document.querySelectorAll("[data-section-panel]");
    const currentSectionLabel = document.getElementById("currentSectionLabel");


    const adminName =
        localStorage.getItem("admin_name") ||
        sessionStorage.getItem("admin_name") ||
        "Administrator";

    document.getElementById("sidebarAdminName").textContent = adminName;
    document.getElementById("welcomeAdminName").textContent = adminName;

    // INITIALS
    function getInitials(name) {
        return name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word.charAt(0).toUpperCase())
            .join("");
    }

    const initials = getInitials(adminName);

    document.getElementById("sidebarInitials").textContent = initials;
    document.getElementById("topbarInitials").textContent = initials;


    const currentDate = document.getElementById("currentDate");

    currentDate.textContent = new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

  
    function showSection(sectionName) {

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
            currentSectionLabel.textContent =
                activeLink.querySelector("span:last-child").textContent;
        }

  
        sidebar.classList.remove("open");
        overlay.classList.remove("show");

     
        window.location.hash = sectionName;
    }

    navLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();

            const sectionName = link.dataset.section;
            showSection(sectionName);
        });
    });

   
    document.querySelectorAll("[data-go-section]").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.goSection);
        });
    });


    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", () => {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    });

    
    logoutButton.addEventListener("click", () => {

        localStorage.removeItem("token");
        localStorage.removeItem("access_token");
        localStorage.removeItem("customer_name");
        localStorage.removeItem("admin_name");
        localStorage.removeItem("role");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("access_token");
        sessionStorage.removeItem("customer_name");
        sessionStorage.removeItem("admin_name");
        sessionStorage.removeItem("role");

        window.location.href = "/login";
    });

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

    const requestedSection = window.location.hash.replace("#", "");

    if (allowedSections.includes(requestedSection)) {
        showSection(requestedSection);
    } else {
        showSection("dashboard");
    }

});


    // =====================================
    // ADMIN DASHBOARD STATISTICS
    // =====================================

    async function loadAdminStats() {
        try {
            const response = await fetch("/admin/stats", {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to load dashboard statistics");
            }

            const stats = await response.json();

            document.getElementById("totalProjects").textContent =
                stats.projects ?? 0;

            document.getElementById("activeProjects").textContent =
                stats.active_projects ?? 0;

            document.getElementById("totalCustomers").textContent =
                stats.customers ?? 0;

            document.getElementById("totalStaff").textContent =
                stats.staff ?? 0;

        } catch (error) {
            console.error("Dashboard statistics:", error);
        }
    }


    // =====================================
    // STAFF MANAGEMENT
    // =====================================

    const staffForm = document.getElementById("staffForm");
    const staffTableBody = document.getElementById("staffTableBody");
    const staffSearch = document.getElementById("staffSearch");
    const staffStatusFilter = document.getElementById("staffStatusFilter");
    const staffRefreshButton = document.getElementById("staffRefreshButton");
    const staffFormMessage = document.getElementById("staffFormMessage");
    const staffMessage = document.getElementById("staffMessage");
    const staffEmptyState = document.getElementById("staffEmptyState");
    const staffSubmitButton = document.getElementById("staffSubmitButton");

    let staffMembers = [];

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function showStaffMessage(message, isError = false) {
        staffMessage.textContent = message;
        staffMessage.classList.toggle("error", isError);
    }

    function getStaffError(data) {
        if (typeof data.detail === "string") {
            return data.detail;
        }

        if (Array.isArray(data.detail)) {
            return data.detail.map(item => item.msg).join(", ");
        }

        return data.message || "Something went wrong";
    }

    // LOAD STAFF
    async function loadStaff() {
        staffTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="table-loading">
                    Loading staff members...
                </td>
            </tr>
        `;

        staffEmptyState.hidden = true;
        showStaffMessage("");

        try {
            const response = await fetch("/admin/staff", {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to load staff members");
            }

            staffMembers = await response.json();

            renderStaff();

        } catch (error) {
            staffTableBody.innerHTML = "";
            showStaffMessage(error.message, true);
            console.error("Staff loading error:", error);
        }
    }

    // RENDER STAFF TABLE
    function renderStaff() {
        const searchValue = staffSearch.value.trim().toLowerCase();
        const statusValue = staffStatusFilter.value;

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
            staffEmptyState.hidden = false;
            return;
        }

        staffEmptyState.hidden = true;

        filteredStaff.forEach(staff => {
            const row = document.createElement("tr");

            const statusClass = staff.is_active ? "active" : "inactive";
            const statusText = staff.is_active ? "Active" : "Inactive";

            row.innerHTML = `
                <td>
                    <div class="staff-name">
                        ${escapeHTML(staff.full_name)}
                    </div>
                </td>

                <td class="staff-username">
                    ${escapeHTML(staff.username)}
                </td>

                <td>${escapeHTML(staff.phone)}</td>

                <td>${escapeHTML(staff.designation)}</td>

                <td>
                    <span class="staff-status ${statusClass}">
                        ${statusText}
                    </span>
                </td>

                <td>
                    <div class="staff-actions">
                        <button
                            class="staff-action-button"
                            data-staff-action="toggle"
                            data-staff-id="${staff.id}"
                            data-active="${!staff.is_active}">
                            ${staff.is_active ? "Deactivate" : "Activate"}
                        </button>

                        <button
                            class="staff-action-button delete"
                            data-staff-action="delete"
                            data-staff-id="${staff.id}">
                            Delete
                        </button>
                    </div>
                </td>
            `;

            staffTableBody.appendChild(row);
        });
    }

    // ADD STAFF
    staffForm.addEventListener("submit", async event => {
        event.preventDefault();

        staffFormMessage.textContent = "";
        staffFormMessage.classList.remove("error");

        const staffData = {
            full_name: document.getElementById("staffFullName").value.trim(),
            username: document.getElementById("staffUsername").value.trim(),
            email: document.getElementById("staffEmail").value.trim(),
            phone: document.getElementById("staffPhone").value.trim(),
            designation: document.getElementById("staffDesignation").value.trim(),
            password: document.getElementById("staffPassword").value
        };

        staffSubmitButton.disabled = true;
        staffSubmitButton.textContent = "Adding...";

        try {
            const response = await fetch("/admin/staff", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(staffData)
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok) {
                throw new Error(getStaffError(data));
            }

            staffFormMessage.textContent = "Staff member added successfully!";

            staffForm.reset();

            await loadStaff();
            await loadAdminStats();

        } catch (error) {
            staffFormMessage.textContent = error.message;
            staffFormMessage.classList.add("error");

        } finally {
            staffSubmitButton.disabled = false;
            staffSubmitButton.textContent = "+ Add Staff";
        }
    });

    // ACTIVATE / DEACTIVATE / DELETE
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

            try {
                const response = await fetch(
                    `/admin/staff/${staffId}/status?active=${active}`,
                    {
                        method: "PATCH",
                        headers: {
                            "Authorization": `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (response.status === 401 || response.status === 403) {
                    window.location.href = "/login";
                    return;
                }

                if (!response.ok) {
                    throw new Error(getStaffError(data));
                }

                showStaffMessage("Staff status updated successfully.");

                await loadStaff();

            } catch (error) {
                showStaffMessage(error.message, true);
            }
        }

        if (action === "delete") {

            const confirmed = confirm(
                "Are you sure you want to permanently delete this staff member?"
            );

            if (!confirmed) return;

            try {
                const response = await fetch(`/admin/staff/${staffId}`, {
                    method: "DELETE",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                });

                const data = await response.json();

                if (response.status === 401 || response.status === 403) {
                    window.location.href = "/login";
                    return;
                }

                if (!response.ok) {
                    throw new Error(getStaffError(data));
                }

                showStaffMessage("Staff member deleted successfully.");

                await loadStaff();
                await loadAdminStats();

            } catch (error) {
                showStaffMessage(error.message, true);
            }
        }
    });


    staffSearch.addEventListener("input", renderStaff);
    staffStatusFilter.addEventListener("change", renderStaff);

    staffRefreshButton.addEventListener("click", loadStaff);

    
    loadAdminStats();
    loadStaff();
