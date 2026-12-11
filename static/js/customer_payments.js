
document.addEventListener("DOMContentLoaded", () => {
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const overlay = document.getElementById("sidebarOverlay");
    const logoutButton = document.getElementById("logoutButton");
    const refreshButton = document.getElementById("refreshButton");
    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");

    const paymentTable = document.getElementById("paymentTable");
    const mobilePayments = document.getElementById("mobilePayments");
    const emptyState = document.getElementById("emptyState");

    let allPayments = [];

    if (!token) {
        window.location.href = "/login";
        return;
    }

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    logoutButton.addEventListener("click", () => {
        ["token", "access_token", "customer_name", "role"].forEach(key => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });

        window.location.href = "/login";
    });

    async function getData(url) {
        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            window.location.href = "/login";
            throw new Error("Session expired");
        }

        if (!response.ok) {
            throw new Error("Unable to load payment information.");
        }

        return response.json();
    }

    function formatAmount(value) {
        const amount = Number(value);

        return Number.isFinite(amount)
            ? `₹${amount.toLocaleString("en-IN")}`
            : "—";
    }

    function normalizeStatus(status) {
        return String(status || "").trim().toLowerCase();
    }

    function statusClass(status) {
        const value = normalizeStatus(status);

        if (value === "paid") return "status-paid";
        if (value === "pending") return "status-pending";
        if (value === "rejected") return "status-rejected";

        return "";
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function displayProfile(profile) {
        const name = profile.full_name || profile.username || "Customer";

        document.getElementById("customerName").textContent = name;

        document.getElementById("profileInitials").textContent = name
            .trim()
            .split(/\s+/)
            .map(part => part.charAt(0))
            .join("")
            .substring(0, 2)
            .toUpperCase();
    }

    function updateSummary(payments) {
        const pending = payments.filter(p => normalizeStatus(p.status) === "pending");
        const paid = payments.filter(p => normalizeStatus(p.status) === "paid");
        const rejected = payments.filter(p => normalizeStatus(p.status) === "rejected");

        const paidTotal = paid.reduce((sum, payment) => {
            const amount = Number(payment.amount);
            return sum + (Number.isFinite(amount) ? amount : 0);
        }, 0);

        document.getElementById("totalPayments").textContent = payments.length;
        document.getElementById("requestCount").textContent = payments.length;
        document.getElementById("pendingCount").textContent = pending.length;
        document.getElementById("paidCount").textContent = paid.length;
        document.getElementById("rejectedCount").textContent = rejected.length;
        document.getElementById("paidAmount").textContent = formatAmount(paidTotal);
    }

    function getInformation(payment) {
        if (normalizeStatus(payment.status) === "rejected") {
            return payment.rejection_reason || "No rejection reason provided.";
        }

        if (normalizeStatus(payment.status) === "pending") {
            return "Awaiting payment confirmation.";
        }

        if (normalizeStatus(payment.status) === "paid") {
            return "Payment confirmed by the company.";
        }

        return "No additional information.";
    }

    function createTableRow(payment) {
        const row = document.createElement("tr");

        const title = createElement("td", "", payment.title || "Payment request");
        const project = createElement("td", "", payment.project_name || "Unknown project");
        const amount = createElement("td", "", formatAmount(payment.amount));

        const statusCell = document.createElement("td");
        const status = createElement(
            "span",
            `payment-status ${statusClass(payment.status)}`,
            payment.status || "Unknown"
        );
        statusCell.appendChild(status);

        const information = createElement("td", "information-text", getInformation(payment));

        row.append(title, project, amount, statusCell, information);

        return row;
    }

    function createMobileCard(payment) {
        const card = createElement("article", "mobile-payment-card");
        const top = createElement("div", "mobile-payment-top");
        const title = createElement("h3", "", payment.title || "Payment request");

        const status = createElement(
            "span",
            `payment-status ${statusClass(payment.status)}`,
            payment.status || "Unknown"
        );

        top.append(title, status);

        const project = createElement(
            "p",
            "",
            `Project: ${payment.project_name || "Unknown project"}`
        );

        const amount = createElement(
            "strong",
            "mobile-payment-amount",
            formatAmount(payment.amount)
        );

        const information = createElement("p", "", getInformation(payment));

        card.append(top, project, amount, information);

        return card;
    }

    function renderPayments() {
        const search = searchInput.value.trim().toLowerCase();
        const selectedStatus = statusFilter.value.toLowerCase();

        const filtered = allPayments.filter(payment => {
            const status = normalizeStatus(payment.status);

            const matchesStatus =
                selectedStatus === "all" || status === selectedStatus;

            const searchableText = [
                payment.title,
                payment.project_name,
                payment.status,
                payment.rejection_reason
            ].join(" ").toLowerCase();

            return matchesStatus && searchableText.includes(search);
        });

        paymentTable.innerHTML = "";
        mobilePayments.innerHTML = "";

        emptyState.hidden = filtered.length > 0;

        if (!filtered.length) {
            const row = document.createElement("tr");
            const cell = createElement("td", "loading-state", "No matching payment records found.");
            cell.colSpan = 5;
            row.appendChild(cell);
            paymentTable.appendChild(row);
            return;
        }

        filtered.forEach(payment => {
            paymentTable.appendChild(createTableRow(payment));
            mobilePayments.appendChild(createMobileCard(payment));
        });
    }

    async function loadPayments() {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";

        try {
            const [profile, payments] = await Promise.all([
                getData("/customer/me"),
                getData("/customer/payments")
            ]);

            displayProfile(profile);

            allPayments = Array.isArray(payments) ? payments : [];

            updateSummary(allPayments);
            renderPayments();
        } catch (error) {
            console.error("Payments error:", error);

            if (error.message === "Session expired") return;

            paymentTable.innerHTML = "";
            mobilePayments.innerHTML = "";

            const row = document.createElement("tr");
            const cell = createElement(
                "td",
                "loading-state",
                "Unable to load payment records. Please refresh the page."
            );
            cell.colSpan = 5;
            row.appendChild(cell);
            paymentTable.appendChild(row);
        } finally {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }
    }

    searchInput.addEventListener("input", renderPayments);
    statusFilter.addEventListener("change", renderPayments);
    refreshButton.addEventListener("click", loadPayments);

    loadPayments();
});
