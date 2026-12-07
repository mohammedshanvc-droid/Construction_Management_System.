
(function () {
    const token = localStorage.getItem("token");
    const body = document.getElementById("customer-payments-body");

    if (!token || localStorage.getItem("role") !== "customer") {
        window.location.href = "/login";
        return;
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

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

    async function loadPayments() {
        try {
            const response = await fetch("/customer/payments", {
                headers: authHeaders(),
            });

            if (!response.ok) {
                body.innerHTML = `
                    <tr>
                        <td colspan="5">Could not load payments (${response.status}).</td>
                    </tr>`;
                return;
            }

            const payments = await response.json();

            if (payments.length === 0) {
                body.innerHTML = `
                    <tr>
                        <td colspan="5">No payment requests found for your projects.</td>
                    </tr>`;
                return;
            }

            body.innerHTML = payments.map(payment => `
                <tr>
                    <td>${escapeHtml(payment.project_name)}</td>
                    <td>${escapeHtml(payment.title)}</td>
                    <td>&#8377; ${Number(payment.amount).toLocaleString("en-IN")}</td>
                    <td>
                        <span class="payment-status ${getStatusClass(payment.status)}">
                            ${escapeHtml(payment.status)}
                        </span>
                    </td>
                    <td>${escapeHtml(payment.rejection_reason || "-")}</td>
                </tr>
            `).join("");

        } catch (error) {
            body.innerHTML = `
                <tr>
                    <td colspan="5">Unable to connect to server.</td>
                </tr>`;
        }
    }

    loadPayments();
})();
