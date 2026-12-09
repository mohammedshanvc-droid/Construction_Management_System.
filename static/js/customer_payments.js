(function () {
    const token = localStorage.getItem("token");
    const body = document.getElementById("customer-payments-body");
    const countEl = document.getElementById("cust-pay-count");
    const pendingEl = document.getElementById("cust-pay-pending");
    const paidEl = document.getElementById("cust-pay-paid");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    if (!body) {
        return;
    }

    if (localStorage.getItem("role") !== "customer") {
        window.location.href = "/login";
        return;
    }

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn && !logoutBtn.dataset.boundLogout) {
        logoutBtn.dataset.boundLogout = "1";
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("token");
            localStorage.removeItem("role");
            window.location.href = "/login";
        });
    }

    const authHeaders = () => ({
        Authorization: `Bearer ${token}`,
    });

    function escapeHtml(value) {
        const div = document.createElement("div");
        div.textContent = value ?? "";
        return div.innerHTML;
    }

    function getStatusClass(status) {
        if (status === "Paid") return "status-paid";
        if (status === "Rejected") return "status-rejected";
        return "status-pending";
    }

    function updateSummary(payments) {
        const pendingTotal = payments
            .filter((p) => p.status === "Pending")
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const paidTotal = payments
            .filter((p) => p.status === "Paid")
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

        if (countEl) countEl.textContent = String(payments.length);
        if (pendingEl) pendingEl.textContent = `₹ ${pendingTotal.toLocaleString("en-IN")}`;
        if (paidEl) paidEl.textContent = `₹ ${paidTotal.toLocaleString("en-IN")}`;
    }

    async function loadPayments() {
        try {
            const response = await fetch("/customer/payments", {
                headers: authHeaders(),
            });

            if (response.status === 401 || response.status === 403) {
                body.innerHTML = `
                    <tr>
                        <td colspan="6">Access denied for your role.</td>
                    </tr>`;
                return;
            }

            if (!response.ok) {
                body.innerHTML = `
                    <tr>
                        <td colspan="6">Could not load payments (${response.status}).</td>
                    </tr>`;
                return;
            }

            const payments = await response.json();
            updateSummary(payments);

            if (payments.length === 0) {
                body.innerHTML = `
                    <tr>
                        <td colspan="6">No payment requests found for your projects yet.</td>
                    </tr>`;
                return;
            }

            body.innerHTML = payments.map((payment) => `
                <tr>
                    <td>#${payment.id}</td>
                    <td>${escapeHtml(payment.project_name)}</td>
                    <td>${escapeHtml(payment.title)}</td>
                    <td>&#8377; ${Number(payment.amount).toLocaleString("en-IN")}</td>
                    <td>
                        <span class="payment-status ${getStatusClass(payment.status)}">
                            ${escapeHtml(payment.status)}
                        </span>
                    </td>
                    <td>${escapeHtml(
                        payment.status === "Rejected"
                            ? (payment.rejection_reason || "Rejected")
                            : (payment.status === "Paid" ? "Verified & Paid" : "Awaiting offline settlement")
                    )}</td>
                </tr>
            `).join("");
        } catch (error) {
            body.innerHTML = `
                <tr>
                    <td colspan="6">Unable to connect to server.</td>
                </tr>`;
        }
    }

    loadPayments();
})();
