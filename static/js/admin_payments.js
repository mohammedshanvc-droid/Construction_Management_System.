
(function () {
    const token = localStorage.getItem("token");

    const projectSelect = document.getElementById("project_id");
    const form = document.getElementById("payment-form");
    const formMessage = document.getElementById("payment-message");
    const tableBody = document.getElementById("payments-table-body");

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
        formMessage.style.color = success ? "#15803d" : "#b00020";
        formMessage.textContent = message;
    }

    async function loadProjects() {
        try {
            const response = await fetch("/admin/projects", {
                headers: authHeaders(),
            });

            if (!response.ok) {
                projectSelect.innerHTML =
                    '<option value="">Could not load projects</option>';
                return;
            }

            const projects = await response.json();

            if (projects.length === 0) {
                projectSelect.innerHTML =
                    '<option value="">No projects available</option>';
                return;
            }

            projectSelect.innerHTML =
                '<option value="">Select a project</option>' +
                projects.map(project => `
                    <option value="${project.id}">
                        ${escapeHtml(project.name)} - ${escapeHtml(project.customer_name)}
                    </option>
                `).join("");

        } catch (error) {
            projectSelect.innerHTML =
                '<option value="">Unable to connect to server</option>';
        }
    }

    function getStatusClass(status) {
        if (status === "Paid") return "status-paid";
        if (status === "Rejected") return "status-rejected";
        return "status-pending";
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

            if (payments.length === 0) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="7">No payment requests found.</td>
                    </tr>`;
                return;
            }

            tableBody.innerHTML = payments.map(payment => `
                <tr>
                    <td>${payment.id}</td>
                    <td>${escapeHtml(payment.project_name)}</td>
                    <td>${escapeHtml(payment.customer_name)}</td>
                    <td>${escapeHtml(payment.title)}</td>
                    <td>&#8377; ${Number(payment.amount).toLocaleString("en-IN")}</td>
                    <td>
                        <span class="payment-status ${getStatusClass(payment.status)}">
                            ${escapeHtml(payment.status)}
                        </span>
                    </td>
                    <td>
                        ${payment.status === "Pending" ? `
                            <button class="payment-action approve-payment"
                                data-id="${payment.id}" data-action="approve">
                                Approve
                            </button>
                            <button class="payment-action reject-payment"
                                data-id="${payment.id}" data-action="reject">
                                Reject
                            </button>
                        ` : escapeHtml(payment.rejection_reason || "-")}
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
                    typeof data.detail === "string"
                        ? data.detail
                        : "Could not create payment request.",
                    false
                );
                return;
            }

            showMessage("Payment request created successfully.", true);
            form.reset();
            await loadPayments();

        } catch (error) {
            showMessage("Unable to connect to server.", false);
        }
    });

    tableBody.addEventListener("click", async (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const paymentId = Number(button.dataset.id);
        const action = button.dataset.action;

        let payload;

        if (action === "approve") {
            if (!confirm("Are you sure you want to approve this payment?")) {
                return;
            }

            payload = { status: "Paid" };

        } else if (action === "reject") {
            const reason = prompt("Enter the reason for rejecting this payment:");

            if (reason === null) return;

            if (!reason.trim()) {
                alert("Rejection reason is required.");
                return;
            }

            payload = {
                status: "Rejected",
                rejection_reason: reason.trim(),
            };
        } else {
            return;
        }

        try {
            const response = await fetch(
                `/admin/payments/${paymentId}/decision`,
                {
                    method: "PATCH",
                    headers: authHeaders(),
                    body: JSON.stringify(payload),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.detail || "Could not update payment.");
                return;
            }

            alert("Payment status updated successfully.");
            await loadPayments();

        } catch (error) {
            alert("Unable to connect to server.");
        }
    });

    loadProjects();
    loadPayments();
})();
