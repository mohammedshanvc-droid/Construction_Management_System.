(function () {
    const token = localStorage.getItem("token");

    const projectSelect = document.getElementById("project_id");
    const form = document.getElementById("payment-form");
    const formMessage = document.getElementById("payment-message");
    const tableBody = document.getElementById("payments-table-body");

    const totalCountEl = document.getElementById("pay-total-count");
    const pendingTotalEl = document.getElementById("pay-pending-total");
    const paidTotalEl = document.getElementById("pay-paid-total");
    const rejectedTotalEl = document.getElementById("pay-rejected-total");

    const params = new URLSearchParams(window.location.search);
    const initialProjectId = params.get("project_id");

    if (!token || localStorage.getItem("role") !== "admin") {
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
        "Content-Type": "application/json",
    });

    function escapeHtml(value) {
        const div = document.createElement("div");
        div.textContent = value ?? "";
        return div.innerHTML;
    }

    function showMessage(message, success) {
        formMessage.style.color = success ? "#247344" : "#a83d3d";
        formMessage.textContent = message;
    }

    async function loadProjects() {
        try {
            const response = await fetch("/admin/projects", {
                headers: authHeaders(),
            });

            if (!response.ok) {
                projectSelect.innerHTML = '<option value="">Could not load projects</option>';
                return;
            }

            const projects = await response.json();

            if (projects.length === 0) {
                projectSelect.innerHTML = '<option value="">No projects available</option>';
                return;
            }

            projectSelect.innerHTML =
                '<option value="">Select a project</option>' +
                projects.map((project) => `
                    <option value="${project.id}">
                        ${escapeHtml(project.name)} - ${escapeHtml(project.customer_name)}
                    </option>
                `).join("");

            if (initialProjectId) {
                projectSelect.value = initialProjectId;
            }
        } catch (error) {
            projectSelect.innerHTML = '<option value="">Unable to connect to server</option>';
        }
    }

    function getStatusClass(status) {
        if (status === "Paid") return "status-paid";
        if (status === "Rejected") return "status-rejected";
        return "status-pending";
    }

    function updateSummary(payments) {
        const pendingAmt = payments
            .filter((p) => p.status === "Pending")
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const paidAmt = payments
            .filter((p) => p.status === "Paid")
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const rejectedCount = payments.filter((p) => p.status === "Rejected").length;

        if (totalCountEl) totalCountEl.textContent = String(payments.length);
        if (pendingTotalEl) pendingTotalEl.textContent = `₹ ${pendingAmt.toLocaleString("en-IN")}`;
        if (paidTotalEl) paidTotalEl.textContent = `₹ ${paidAmt.toLocaleString("en-IN")}`;
        if (rejectedTotalEl) rejectedTotalEl.textContent = String(rejectedCount);
    }

    async function loadPayments() {
        try {
            const response = await fetch("/admin/payments", {
                headers: authHeaders(),
            });

            if (!response.ok) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="7">Could not load payments (${response.status}).</td>
                    </tr>`;
                return;
            }

            const payments = await response.json();
            updateSummary(payments);

            if (payments.length === 0) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="7">No payment requests found.</td>
                    </tr>`;
                return;
            }

            tableBody.innerHTML = payments.map((payment) => `
                <tr>
                    <td>#${payment.id}</td>
                    <td>${escapeHtml(payment.project_name)}</td>
                    <td>${escapeHtml(payment.customer_name)}</td>
                    <td>${escapeHtml(payment.title)}</td>
                    <td>&#8377; ${Number(payment.amount).toLocaleString("en-IN")}</td>
                    <td>
                        <span class="portal-badge ${getStatusClass(payment.status)}">
                            ${escapeHtml(payment.status)}
                        </span>
                    </td>
                    <td>
                        ${payment.status === "Pending" ? `
                            <div class="payment-actions-cell">
                                <button type="button" class="payment-action approve-payment"
                                    data-id="${payment.id}" data-action="approve">
                                    Mark Paid
                                </button>
                                <button type="button" class="payment-action reject-payment"
                                    data-id="${payment.id}" data-action="toggle-reject">
                                    Reject
                                </button>
                                <div class="inline-reject-box" id="reject-box-${payment.id}" hidden>
                                    <input type="text" id="reject-reason-${payment.id}" placeholder="Enter rejection reason..." maxlength="255">
                                    <div style="display:flex; gap:6px;">
                                        <button type="button" class="payment-action reject-payment" data-id="${payment.id}" data-action="confirm-reject">Confirm Reject</button>
                                        <button type="button" class="toggle-btn" data-id="${payment.id}" data-action="cancel-reject">Cancel</button>
                                    </div>
                                </div>
                            </div>
                        ` : escapeHtml(payment.rejection_reason || "Verified")}
                    </td>
                </tr>
            `).join("");
        } catch (error) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7">Unable to connect to server.</td>
                </tr>`;
        }
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        formMessage.textContent = "";

        const projectId = Number(projectSelect.value);
        const title = document.getElementById("payment-title").value.trim();
        const amount = Number(document.getElementById("payment-amount").value);

        if (!projectId || !title || amount <= 0) {
            showMessage("Please enter valid payment details.", false);
            return;
        }

        try {
            const response = await fetch("/admin/payments", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    project_id: projectId,
                    title: title,
                    amount: amount,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                showMessage(
                    typeof data.detail === "string" ? data.detail : "Could not create payment request.",
                    false
                );
                return;
            }

            showMessage("Payment request created and customer notified.", true);
            form.reset();
            await loadPayments();
        } catch (error) {
            showMessage("Unable to connect to server.", false);
        }
    });

    async function submitDecision(paymentId, payload) {
        const response = await fetch(`/admin/payments/${paymentId}/decision`, {
            method: "PATCH",
            headers: authHeaders(),
            body: JSON.stringify(payload),
        });
        const data = await response.json();
        if (!response.ok) {
            showMessage(data.detail || "Could not update payment.", false);
            return;
        }
        showMessage(`Payment #${paymentId} marked as ${payload.status}.`, true);
        await loadPayments();
    }

    tableBody.addEventListener("click", async (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const paymentId = Number(button.dataset.id);
        const action = button.dataset.action;

        if (action === "approve") {
            button.disabled = true;
            await submitDecision(paymentId, { status: "Paid" });
        } else if (action === "toggle-reject") {
            const box = document.getElementById(`reject-box-${paymentId}`);
            if (box) box.hidden = !box.hidden;
        } else if (action === "cancel-reject") {
            const box = document.getElementById(`reject-box-${paymentId}`);
            if (box) box.hidden = true;
        } else if (action === "confirm-reject") {
            const input = document.getElementById(`reject-reason-${paymentId}`);
            const reason = input ? input.value.trim() : "";
            if (!reason) {
                showMessage("Please enter a rejection reason before confirming.", false);
                return;
            }
            button.disabled = true;
            await submitDecision(paymentId, {
                status: "Rejected",
                rejection_reason: reason,
            });
        }
    });

    loadProjects();
    loadPayments();
})();
