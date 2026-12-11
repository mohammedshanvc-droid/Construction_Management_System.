
document.addEventListener("DOMContentLoaded", () => {
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("access_token");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };

    let projects = [];
    let payments = [];
    let notifications = [];
    let complaints = [];
    let projectImages = [];

    let notificationFilter = "all";
    let currentSection = "dashboard";

    let projectsLoaded = false;
    let paymentsLoaded = false;
    let notificationsLoaded = false;
    let complaintsLoaded = false;
    let imagesLoaded = false;

    const $ = id => document.getElementById(id);

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value ?? "";
    }

    function logout() {
        [
            "token",
            "access_token",
            "customer_name",
            "role"
        ].forEach(key => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });

        window.location.replace("/login");
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...headers,
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401 || response.status === 403) {
            logout();
            throw new Error("Your session has expired. Please log in again.");
        }

        if (!response.ok) {
            throw new Error(
                data.detail || `Unable to complete request (${response.status}).`
            );
        }

        return data;
    }

    function getArray(data, key) {
        if (Array.isArray(data)) return data;
        if (key && Array.isArray(data?.[key])) return data[key];
        if (Array.isArray(data?.data)) return data.data;
        if (Array.isArray(data?.images)) return data.images;
        if (Array.isArray(data?.project_images)) return data.project_images;
        return [];
    }

    function showState(containerId, message, type = "loading-state") {
        const container = $(containerId);
        if (!container) return;

        container.replaceChildren();

        const element = document.createElement("div");
        element.className = type;
        element.textContent = message;

        container.appendChild(element);
    }

    function formatCurrency(amount) {
        const value = Number(amount);

        if (!Number.isFinite(value)) return "—";

        return `₹${value.toLocaleString("en-IN", {
            maximumFractionDigits: 2
        })}`;
    }

    function formatDate(dateString) {
        if (!dateString) return "Date unavailable";

        const date = new Date(dateString);

        if (Number.isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function normalizeStatus(status) {
        const value = String(status || "").trim().toLowerCase();

        if (value === "complete") return "completed";
        if (value === "in progress" || value === "ongoing") return "ongoing";
        if (value === "not started" || value === "start") return "pending";

        return value || "unknown";
    }

    function statusClass(status) {
        const value = normalizeStatus(status);

        if (value === "completed" || value === "paid" || value === "resolved") {
            return "status-completed";
        }

        if (value === "rejected" || value === "cancelled") {
            return "status-rejected";
        }

        if (
            value === "active" ||
            value === "ongoing" ||
            value === "pending" ||
            value === "in progress"
        ) {
            return "status-active";
        }

        return "";
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function makeStatusBadge(status) {
        return createElement(
            "span",
            `status-badge ${statusClass(status)}`,
            status || "Unknown"
        );
    }

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");
    const menuToggle = $("menuToggle");

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    }

    menuToggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", closeSidebar);

    $("logoutButton")?.addEventListener("click", logout);

    function showSection(sectionName) {
        const validSections = [
            "dashboard",
            "projects",
            "payments",
            "notifications",
            "complaints",
            "images"
        ];

        if (!validSections.includes(sectionName)) return;

        currentSection = sectionName;

        document.querySelectorAll(".portal-section").forEach(section => {
            section.classList.remove("active");
            section.hidden = true;
        });

        const target = $(`section-${sectionName}`);

        if (target) {
            target.hidden = false;
            target.classList.add("active");
        }

        document.querySelectorAll(".nav-link[data-section]").forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.section === sectionName
            );
        });

        const breadcrumbNames = {
            dashboard: "DASHBOARD",
            projects: "MY PROJECTS",
            payments: "PAYMENTS",
            notifications: "NOTIFICATIONS",
            complaints: "COMPLAINTS",
            images: "PROJECT IMAGES"
        };

        setText("breadcrumbSection", breadcrumbNames[sectionName]);

        closeSidebar();
        loadSectionData(sectionName);
    }

    document.querySelectorAll("[data-section]").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.section);
        });
    });

    async function loadSectionData(sectionName) {
        switch (sectionName) {
            case "dashboard":
                await loadDashboard();
                break;
            case "projects":
                await loadProjects();
                break;
            case "payments":
                await loadPayments();
                break;
            case "notifications":
                await loadNotifications();
                break;
            case "complaints":
                await loadComplaints();
                await loadComplaintProjects();
                break;
            case "images":
                await loadProjectImages();
                break;
        }
    }

    async function loadProfile() {
        try {
            const profile = await apiRequest("/customer/me");

            const name =
                profile.full_name ||
                profile.username ||
                "Customer";

            const firstName = name.trim().split(/\s+/)[0];

            setText("customerName", name);
            setText("welcomeName", `${firstName}.`);

            const initials = name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part.charAt(0))
                .join("")
                .toUpperCase();

            setText("profileInitials", initials || "C");

        } catch (error) {
            console.error("Profile error:", error);
        }
    }

    async function loadDashboard() {
        try {
            const [projectData, paymentData] = await Promise.all([
                apiRequest("/customer/projects"),
                apiRequest("/customer/payments")
            ]);

            projects = getArray(projectData, "projects");
            payments = getArray(paymentData, "payments");

            projectsLoaded = true;
            paymentsLoaded = true;

            renderDashboardProjects();
            renderDashboardPayments();

        } catch (error) {
            console.error("Dashboard error:", error);

            showState(
                "projectList",
                "Unable to load projects. Please refresh.",
                "error-state"
            );

            showState(
                "progressList",
                "Unable to load project progress.",
                "error-state"
            );

            const paymentList = $("paymentList");

            if (paymentList) {
                paymentList.replaceChildren();

                const row = document.createElement("tr");
                const cell = createElement(
                    "td",
                    "error-state",
                    "Unable to load payments."
                );

                cell.colSpan = 4;
                row.appendChild(cell);
                paymentList.appendChild(row);
            }
        }
    }

    function renderDashboardProjects() {
        const completed = projects.filter(project =>
            normalizeStatus(project.status) === "completed"
        ).length;

        const active = projects.filter(project => {
            const status = normalizeStatus(project.status);
            return status !== "completed" && status !== "cancelled";
        }).length;

        setText("totalProjects", projects.length);
        setText("activeProjects", active);
        setText("completedProjects", completed);

        const projectList = $("projectList");
        const progressList = $("progressList");

        if (!projectList || !progressList) return;

        projectList.replaceChildren();
        progressList.replaceChildren();

        if (!projects.length) {
            showState("projectList", "You don't have any projects yet.");
            showState("progressList", "Project progress will appear here.");
            return;
        }

        projects.slice(0, 4).forEach(project => {
            const item = createElement("div", "project-item");
            const details = document.createElement("div");

            details.append(
                createElement("h3", "", project.name || "Untitled project"),
                createElement(
                    "p",
                    "",
                    project.location || "Location not provided"
                )
            );

            item.append(
                details,
                createElement(
                    "span",
                    `project-status ${statusClass(project.status)}`,
                    project.status || "Not started"
                )
            );

            projectList.appendChild(item);
        });

        projects.slice(0, 5).forEach(project => {
            const percent = Math.min(
                100,
                Math.max(0, Number(project.progress_percent) || 0)
            );

            const item = createElement("div", "progress-item");
            const top = createElement("div", "progress-top");

            top.append(
                createElement("strong", "", project.name || "Untitled project"),
                createElement("span", "", `${percent}%`)
            );

            const track = createElement("div", "progress-track");
            const fill = createElement("div", "progress-fill");

            fill.style.width = `${percent}%`;
            track.appendChild(fill);
            item.append(top, track);
            progressList.appendChild(item);
        });
    }

    function renderDashboardPayments() {
        const pending = payments.filter(payment =>
            String(payment.status || "").toLowerCase() === "pending"
        ).length;

        setText("pendingPayments", pending);

        const table = $("paymentList");
        if (!table) return;

        table.replaceChildren();

        if (!payments.length) {
            const row = document.createElement("tr");
            const cell = createElement(
                "td",
                "empty-state",
                "No payment requests found."
            );

            cell.colSpan = 4;
            row.appendChild(cell);
            table.appendChild(row);
            return;
        }

        payments.slice(0, 5).forEach(payment => {
            const row = document.createElement("tr");

            row.append(
                createElement("td", "", payment.title || "Payment request"),
                createElement("td", "", payment.project_name || "Unknown project"),
                createElement("td", "", formatCurrency(payment.amount))
            );

            const statusCell = document.createElement("td");
            statusCell.appendChild(makeStatusBadge(payment.status));

            row.appendChild(statusCell);
            table.appendChild(row);
        });
    }

    async function loadProjects(force = false) {
        if (projectsLoaded && !force) {
            renderProjects();
            return;
        }

        showState("projectsContainer", "Loading your projects...");

        try {
            const data = await apiRequest("/customer/projects");

            projects = getArray(data, "projects");
            projectsLoaded = true;

            renderProjects();
            renderDashboardProjects();

        } catch (error) {
            showState("projectsContainer", error.message, "error-state");
        }
    }

    function getProjectProgress(project) {
        return Math.min(
            100,
            Math.max(0, Number(project.progress_percent) || 0)
        );
    }

    function renderProjects() {
        const container = $("projectsContainer");
        if (!container) return;

        const completed = projects.filter(project =>
            normalizeStatus(project.status) === "completed"
        ).length;

        const ongoing = projects.filter(project =>
            ["ongoing", "active", "in progress"].includes(
                normalizeStatus(project.status)
            )
        ).length;

        const pending = projects.filter(project =>
            ["pending", "not started"].includes(
                normalizeStatus(project.status)
            )
        ).length;

        setText("projectsTotal", projects.length);
        setText("projectsOngoing", ongoing);
        setText("projectsCompleted", completed);
        setText("projectsPending", pending);

        const search = ($("projectSearch")?.value || "").toLowerCase().trim();
        const filter = $("projectStatusFilter")?.value || "all";

        const filtered = projects.filter(project => {
            const status = normalizeStatus(project.status);

            const matchesSearch =
                String(project.name || "").toLowerCase().includes(search) ||
                String(project.location || "").toLowerCase().includes(search);

            const matchesStatus =
                filter === "all" ||
                (filter === "ongoing" &&
                    ["ongoing", "active", "in progress"].includes(status)) ||
                (filter === "completed" && status === "completed") ||
                (filter === "pending" &&
                    ["pending", "not started"].includes(status));

            return matchesSearch && matchesStatus;
        });

        container.replaceChildren();

        if (!filtered.length) {
            if ($("projectsEmpty")) $("projectsEmpty").hidden = false;
            return;
        }

        if ($("projectsEmpty")) $("projectsEmpty").hidden = true;

        filtered.forEach(project => {
            const card = createElement("article", "project-card");
            const top = createElement("div", "project-card-top");
            const titleArea = document.createElement("div");

            titleArea.append(
                createElement("h3", "", project.name || "Untitled project"),
                createElement(
                    "p",
                    "project-location",
                    project.location || "Location not provided"
                )
            );

            top.append(
                titleArea,
                makeStatusBadge(project.status || "Not started")
            );

            const progress = getProjectProgress(project);
            const meta = createElement("div", "project-card-meta");

            meta.append(
                createElement("strong", "", "Construction progress"),
                createElement("span", "", `${progress}%`)
            );

            const progressBar = createElement("div", "project-progress");
            const progressFill = document.createElement("span");

            progressFill.style.width = `${progress}%`;
            progressBar.appendChild(progressFill);

            const budget = createElement("div", "project-budget");

            budget.append(
                createElement("span", "", "Project budget"),
                createElement(
                    "strong",
                    "",
                    project.budget !== null && project.budget !== undefined
                        ? formatCurrency(project.budget)
                        : "Not provided"
                )
            );

            card.append(top, meta, progressBar, budget);

            if (Array.isArray(project.stages) && project.stages.length) {
                const stageList = createElement("div", "stage-list");

                project.stages.forEach(stage => {
                    const stageRow = createElement("div", "stage-row");

                    stageRow.append(
                        createElement(
                            "span",
                            "",
                            stage.name || `Stage ${stage.stage_no || ""}`
                        ),
                        createElement(
                            "strong",
                            "",
                            stage.status || "Pending"
                        )
                    );

                    stageList.appendChild(stageRow);
                });

                card.appendChild(stageList);
            }

            container.appendChild(card);
        });
    }

    $("projectSearch")?.addEventListener("input", renderProjects);
    $("projectStatusFilter")?.addEventListener("change", renderProjects);

    $("refreshProjects")?.addEventListener("click", () => {
        loadProjects(true);
    });

    async function loadPayments(force = false) {
        if (paymentsLoaded && !force) {
            renderPayments();
            return;
        }

        showState("paymentsTable", "Loading payments...");

        try {
            const data = await apiRequest("/customer/payments");

            payments = getArray(data, "payments");
            paymentsLoaded = true;

            renderPayments();
            renderDashboardPayments();

        } catch (error) {
            showState("paymentsTable", error.message, "error-state");
        }
    }

    function paymentInformation(payment) {
        const status = String(payment.status || "").toLowerCase();

        if (status === "paid") return "Payment confirmed";
        if (status === "rejected") {
            return payment.rejection_reason || "Payment request rejected";
        }
        if (status === "pending") return "Awaiting payment confirmation";

        return "No additional information";
    }

    function renderPayments() {
        const table = $("paymentsTable");
        const mobile = $("paymentsMobile");

        if (!table || !mobile) return;

        const pending = payments.filter(payment =>
            String(payment.status || "").toLowerCase() === "pending"
        ).length;

        const paid = payments.filter(payment =>
            String(payment.status || "").toLowerCase() === "paid"
        );

        const rejected = payments.filter(payment =>
            String(payment.status || "").toLowerCase() === "rejected"
        ).length;

        const paidTotal = paid.reduce(
            (sum, payment) => sum + (Number(payment.amount) || 0),
            0
        );

        setText("totalPaymentCount", payments.length);
        setText("pendingPaymentCount", pending);
        setText("paidPaymentCount", paid.length);
        setText("rejectedPaymentCount", rejected);
        setText("paidAmount", formatCurrency(paidTotal));

        const search = ($("paymentSearch")?.value || "").toLowerCase().trim();
        const filter = $("paymentStatusFilter")?.value || "all";

        const filtered = payments.filter(payment => {
            const status = String(payment.status || "").toLowerCase();

            const matchesSearch =
                String(payment.title || "").toLowerCase().includes(search) ||
                String(payment.project_name || "").toLowerCase().includes(search);

            return matchesSearch && (filter === "all" || status === filter);
        });

        table.replaceChildren();
        mobile.replaceChildren();

        if ($("paymentsEmpty")) {
            $("paymentsEmpty").hidden = filtered.length !== 0;
        }

        filtered.forEach(payment => {
            const row = document.createElement("tr");

            row.append(
                createElement("td", "", payment.title || "Payment request"),
                createElement("td", "", payment.project_name || "Unknown project"),
                createElement("td", "", formatCurrency(payment.amount))
            );

            const statusCell = document.createElement("td");
            statusCell.appendChild(makeStatusBadge(payment.status));

            row.append(
                statusCell,
                createElement("td", "", paymentInformation(payment))
            );

            table.appendChild(row);

            const card = createElement("article", "mobile-payment-card");
            const cardTop = createElement("div", "project-card-top");

            cardTop.append(
                createElement("strong", "", payment.title || "Payment request"),
                makeStatusBadge(payment.status)
            );

            card.append(
                cardTop,
                createElement(
                    "p",
                    "project-location",
                    payment.project_name || "Unknown project"
                ),
                createElement("h3", "", formatCurrency(payment.amount)),
                createElement(
                    "p",
                    "notification-message",
                    paymentInformation(payment)
                )
            );

            mobile.appendChild(card);
        });

        if (!filtered.length) {
            const row = document.createElement("tr");
            const cell = createElement(
                "td",
                "empty-state",
                "No payment requests found."
            );

            cell.colSpan = 5;
            row.appendChild(cell);
            table.appendChild(row);
        }
    }

    $("paymentSearch")?.addEventListener("input", renderPayments);
    $("paymentStatusFilter")?.addEventListener("change", renderPayments);

    $("refreshPayments")?.addEventListener("click", () => {
        loadPayments(true);
    });

    async function loadNotifications(force = false) {
        if (notificationsLoaded && !force) {
            renderNotifications();
            return;
        }

        showState("notificationList", "Loading notifications...");

        try {
            const [notificationData, countData] = await Promise.all([
                apiRequest("/notifications"),
                apiRequest("/notifications/unread-count")
            ]);

            notifications = getArray(notificationData, "notifications");
            notificationsLoaded = true;

            updateNotificationSummary(countData.unread_count);
            renderNotifications();

        } catch (error) {
            showState("notificationList", error.message, "error-state");
        }
    }

    function updateNotificationSummary(unreadFromApi) {
        const unread = Number.isFinite(Number(unreadFromApi))
            ? Number(unreadFromApi)
            : notifications.filter(item => !item.is_read).length;

        const total = notifications.length;
        const read = Math.max(0, total - unread);

        setText("totalNotificationCount", total);
        setText("unreadNotificationCount", unread);
        setText("readNotificationCount", read);
        setText("sidebarUnread", unread);

        const sidebarCount = $("sidebarUnread");
        if (sidebarCount) sidebarCount.hidden = unread === 0;

        const markAllButton = $("markAllButton");
        if (markAllButton) markAllButton.disabled = unread === 0;
    }

    function renderNotifications() {
        const container = $("notificationList");
        if (!container) return;

        const filtered = notifications.filter(notification => {
            if (notificationFilter === "unread") return !notification.is_read;
            if (notificationFilter === "read") return notification.is_read;
            return true;
        });

        container.replaceChildren();

        if ($("notificationsEmpty")) {
            $("notificationsEmpty").hidden = filtered.length !== 0;
        }

        filtered.forEach(notification => {
            const item = createElement(
                "article",
                `notification-item ${notification.is_read ? "" : "unread"}`
            );

            const symbol = createElement("div", "notification-symbol", "♧");
            const info = createElement("div", "notification-info");

            info.append(
                createElement(
                    "h3",
                    "notification-title",
                    notification.title || "Notification"
                ),
                createElement(
                    "p",
                    "notification-message",
                    notification.message || ""
                ),
                createElement(
                    "p",
                    "notification-date",
                    formatDate(notification.created_at)
                )
            );

            const actions = createElement("div", "notification-actions");

            if (!notification.is_read) {
                actions.appendChild(createElement("span", "unread-dot"));

                const button = createElement(
                    "button",
                    "mark-read-button",
                    "Mark as read"
                );

                button.type = "button";
                button.addEventListener("click", () => {
                    markAsRead(notification.id);
                });

                actions.appendChild(button);
            } else {
                actions.appendChild(
                    createElement("span", "notification-date", "Read")
                );
            }

            item.append(symbol, info, actions);
            container.appendChild(item);
        });
    }

    document.querySelectorAll("[data-notification-filter]").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll("[data-notification-filter]").forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");
            notificationFilter = button.dataset.notificationFilter;

            renderNotifications();
        });
    });

    async function markAsRead(id) {
        try {
            await apiRequest(`/notifications/${id}/read`, {
                method: "PATCH"
            });

            await loadNotifications(true);

        } catch (error) {
            alert(error.message);
        }
    }

    async function markAllAsRead() {
        if (!notifications.some(item => !item.is_read)) return;

        const button = $("markAllButton");
        if (button) button.disabled = true;

        try {
            await apiRequest("/notifications/read-all", {
                method: "PATCH"
            });

            await loadNotifications(true);

        } catch (error) {
            alert(error.message);
            if (button) button.disabled = false;
        }
    }

    $("markAllButton")?.addEventListener("click", markAllAsRead);

    $("refreshNotifications")?.addEventListener("click", () => {
        loadNotifications(true);
    });

    async function loadComplaints(force = false) {
        if (complaintsLoaded && !force) {
            renderComplaints();
            return;
        }

        showState("complaintList", "Loading complaints...");

        try {
            const data = await apiRequest("/complaints/my");

            complaints = getArray(data, "complaints");
            complaintsLoaded = true;

            renderComplaints();

        } catch (error) {
            console.error("Complaints loading error:", error);

            complaintsLoaded = false;

            showState(
                "complaintList",
                error.message || "Unable to load complaints.",
                "error-state"
            );
        }
    }

    async function loadComplaintProjects() {
        try {
            if (!projectsLoaded) {
                const data = await apiRequest("/customer/projects");

                projects = getArray(data, "projects");
                projectsLoaded = true;
            }

            const select = $("complaintProject");
            if (!select) return;

            const selectedValue = select.value;

            select.replaceChildren();

            const defaultOption = document.createElement("option");
            defaultOption.value = "";
            defaultOption.textContent = "Select your project";

            select.appendChild(defaultOption);

            projects.forEach(project => {
                const option = document.createElement("option");

                option.value = project.id;
                option.textContent = project.name || `Project ${project.id}`;

                select.appendChild(option);
            });

            if (selectedValue) select.value = selectedValue;

        } catch (error) {
            console.error("Unable to load complaint projects:", error);
        }
    }

    function renderComplaints() {
        const container = $("complaintList");
        if (!container) return;

        const pending = complaints.filter(complaint =>
            ["pending", "in progress"].includes(
                String(complaint.status || "").toLowerCase()
            )
        ).length;

        const resolved = complaints.filter(complaint =>
            String(complaint.status || "").toLowerCase() === "resolved"
        ).length;

        setText("totalComplaintCount", complaints.length);
        setText("pendingComplaintCount", pending);
        setText("resolvedComplaintCount", resolved);

        const filter = (
            $("complaintStatusFilter")?.value || "all"
        ).toLowerCase();

        const filtered = complaints.filter(complaint => {
            const status = String(complaint.status || "").toLowerCase();
            return filter === "all" || status === filter;
        });

        container.replaceChildren();

        if ($("complaintsEmpty")) {
            $("complaintsEmpty").hidden = filtered.length !== 0;
        }

        if (!filtered.length) {
            if (!complaints.length) {
                showState(
                    "complaintList",
                    "You haven't submitted any complaints yet.",
                    "empty-state"
                );
            }

            return;
        }

        filtered.forEach(complaint => {
            const card = createElement("article", "complaint-card");
            const top = createElement("div", "complaint-card-top");
            const titleArea = document.createElement("div");

            titleArea.append(
                createElement(
                    "h3",
                    "",
                    complaint.title || "Complaint"
                ),
                createElement(
                    "p",
                    "complaint-project",
                    complaint.project_name || "Project"
                )
            );

            top.append(
                titleArea,
                makeStatusBadge(complaint.status || "Pending")
            );

            card.append(
                top,
                createElement(
                    "p",
                    "complaint-description",
                    complaint.description || ""
                ),
                createElement(
                    "p",
                    "notification-date",
                    `Submitted: ${formatDate(complaint.created_at)}`
                )
            );

            if (complaint.response) {
                const response = createElement("div", "complaint-response");

                response.append(
                    createElement("strong", "", "Company response"),
                    document.createTextNode(complaint.response)
                );

                card.appendChild(response);
            }

            container.appendChild(card);
        });
    }

    $("complaintStatusFilter")?.addEventListener("change", renderComplaints);

    $("refreshComplaints")?.addEventListener("click", () => {
        loadComplaints(true);
    });

    $("complaintForm")?.addEventListener("submit", async event => {
        event.preventDefault();

        const projectId = $("complaintProject")?.value;
        const title = $("complaintTitle")?.value.trim();
        const description = $("complaintDescription")?.value.trim();

        const button = $("submitComplaintButton");
        const message = $("complaintFormMessage");

        if (!projectId || !title || !description) {
            if (message) {
                message.textContent = "Please complete all fields.";
                message.className = "form-message error";
            }
            return;
        }

        if (button) {
            button.disabled = true;
            button.textContent = "Submitting...";
        }

        if (message) {
            message.textContent = "";
            message.className = "form-message";
        }

        try {
            await apiRequest("/complaints", {
                method: "POST",
                body: JSON.stringify({
                    project_id: Number(projectId),
                    title,
                    description
                })
            });

            $("complaintForm")?.reset();

            if (message) {
                message.textContent = "Your complaint has been submitted successfully.";
                message.className = "form-message success";
            }

            complaintsLoaded = false;
            await loadComplaints(true);

        } catch (error) {
            if (message) {
                message.textContent = error.message;
                message.className = "form-message error";
            }

        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Submit complaint ↗";
            }
        }
    });

    function getImageUrl(image) {
        const value =
            image.image_url ||
            image.file_url ||
            image.url ||
            image.image_path ||
            image.file_path ||
            image.filename ||
            image.file_name;

        if (!value) return "";

        if (/^https?:\/\//i.test(value) || value.startsWith("/")) {
            return value;
        }

        return `/uploads/project_images/${value}`;
    }

    function getImageTitle(image) {
        return (
            image.title ||
            image.name ||
            image.description ||
            "Construction progress"
        );
    }

    async function loadProjectImages(force = false) {
        if (imagesLoaded && !force) {
            renderProjectImages();
            return;
        }

        showState(
            "projectImagesContainer",
            "Loading your project images..."
        );

        try {
            if (!projectsLoaded) {
                const projectData = await apiRequest("/customer/projects");
                projects = getArray(projectData, "projects");
                projectsLoaded = true;
            }

            if (!projects.length) {
                projectImages = [];
                imagesLoaded = true;
                updateImageProjectFilter();
                renderProjectImages();
                return;
            }

            const imageResults = await Promise.all(
                projects.map(async project => {
                    try {
                        const data = await apiRequest(
                            `/project-images/project/${project.id}`
                        );

                        return getArray(data, "images").map(image => ({
                            ...image,
                            project_id: image.project_id ?? project.id,
                            project_name: project.name || "Project"
                        }));

                    } catch (error) {
                        console.error(
                            `Unable to load images for project ${project.id}:`,
                            error
                        );

                        return [];
                    }
                })
            );

            projectImages = imageResults.flat();
            imagesLoaded = true;

            updateImageProjectFilter();
            renderProjectImages();

        } catch (error) {
            console.error("Project images loading error:", error);

            showState(
                "projectImagesContainer",
                error.message || "Unable to load project images.",
                "error-state"
            );
        }
    }

    function updateImageProjectFilter() {
        const select = $("imageProjectFilter");
        if (!select) return;

        const selectedValue = select.value;

        select.replaceChildren();

        const allOption = document.createElement("option");
        allOption.value = "all";
        allOption.textContent = "All projects";
        select.appendChild(allOption);

        projects.forEach(project => {
            const option = document.createElement("option");
            option.value = String(project.id);
            option.textContent = project.name || `Project ${project.id}`;
            select.appendChild(option);
        });

        if (
            selectedValue &&
            [...select.options].some(option => option.value === selectedValue)
        ) {
            select.value = selectedValue;
        }
    }

    function renderProjectImages() {
        const container = $("projectImagesContainer");
        if (!container) return;

        const filter = $("imageProjectFilter")?.value || "all";

        const filtered = projectImages.filter(image => {
            return filter === "all" ||
                String(image.project_id) === String(filter);
        });

        container.replaceChildren();

        if ($("projectImagesEmpty")) {
            $("projectImagesEmpty").hidden = filtered.length !== 0;
        }

        if (!filtered.length) {
            showState(
                "projectImagesContainer",
                "No photos have been uploaded for your projects yet.",
                "empty-state"
            );
            return;
        }

        filtered.forEach(image => {
            const imageUrl = getImageUrl(image);

            if (!imageUrl) return;

            const card = createElement("article", "project-card image-card");

            const imageLink = document.createElement("a");
            imageLink.href = imageUrl;
            imageLink.target = "_blank";
            imageLink.rel = "noopener noreferrer";
            imageLink.className = "project-image-link";

            const photo = document.createElement("img");
            photo.src = imageUrl;
            photo.alt = getImageTitle(image);
            photo.loading = "lazy";

            photo.addEventListener("error", () => {
                photo.alt = "Image could not be loaded";
                photo.style.display = "none";

                const errorMessage = createElement(
                    "div",
                    "empty-state",
                    "Image could not be loaded"
                );

                imageLink.replaceChildren(errorMessage);
            }, { once: true });

            imageLink.appendChild(photo);

            const details = createElement("div", "project-card-meta");

            details.append(
                createElement("h3", "", getImageTitle(image)),
                createElement(
                    "p",
                    "project-location",
                    image.project_name || "Your project"
                ),
                createElement(
                    "span",
                    "notification-date",
                    formatDate(
                        image.created_at ||
                        image.uploaded_at ||
                        image.created_on
                    )
                )
            );

            card.append(imageLink, details);
            container.appendChild(card);
        });

        if (!container.children.length && $("projectImagesEmpty")) {
            $("projectImagesEmpty").hidden = false;
        }
    }

    $("imageProjectFilter")?.addEventListener("change", renderProjectImages);

    $("refreshImages")?.addEventListener("click", () => {
        imagesLoaded = false;
        loadProjectImages(true);
    });

    async function initializePortal() {
        await loadProfile();
        await loadDashboard();
    }

    initializePortal();
});
