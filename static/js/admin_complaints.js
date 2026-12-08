
(function () {
    const token = localStorage.getItem("token");
    const container = document.getElementById("admin-complaints-area");

    if (!token || !container) return;

    const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };

    function escapeHtml(value) {
        const div = document.createElement("div");
        div.textContent = value ?? "";
        return div.innerHTML;
    }

    function statusClass(status) {
        const classes = {
            "Pending": "complaint-pending",
            "In Progress": "complaint-progress",
            "Resolved": "complaint-resolved",
            "Rejected": "complaint-rejected"
        };

        return classes[status] || "complaint-pending";
    }

    function renderComplaints(complaints) {
        if (complaints.length === 0) {
            container.innerHTML =
                '<p class="complaint-empty">No customer complaints found.</p>';
            return;
        }

        container.innerHTML = complaints.map(item => {
            const closed = ["Resolved", "Rejected"].includes(item.status);

            return `
                <div class="card-dash complaint-card">
                    <div class="complaint-card-top">
                        <div>
                            <h3>${escapeHtml(item.title)}</h3>

                            <p class="complaint-project">
                                Project: ${escapeHtml(item.project_name)}
                            </p>

                            <p class="complaint-project">
                                Customer: ${escapeHtml(item.customer_name)}
                            </p>

                            <p class="complaint-project">
                                Complaint ID: #${item.id}
                            </p>
                        </div>

                        <span class="complaint-status ${statusClass(item.status)}">
                            ${escapeHtml(item.status)}
                        </span>
                    </div>

                    <p>${escapeHtml(item.description)}</p>

                    <p class="complaint-date">
                        Submitted: ${escapeHtml(item.created_at)}
                    </p>

                    <div class="complaint-response">
                        <strong>Team Response</strong>
                        <p>${item.response
                            ? escapeHtml(item.response)
                            : "No response added yet."}</p>
                    </div>

                    ${closed ? `
                        <p class="complaint-empty">
                            This complaint is closed.
                        </p>
                    ` : `
                        <form class="admin-complaint-form" data-id="${item.id}">
                            <label>Update Status</label>

                            <select name="status" required>
                                <option value="In Progress"
                                    ${item.status === "In Progress" ? "selected" : ""}>
                                    In Progress
                                </option>
                                <option value="Resolved">Resolved</option>
                                <option value="Rejected">Rejected</option>
                            </select>

                            <label>Admin Response</label>

                            <textarea
                                name="response"
                                rows="3"
                                maxlength="1000"
                                placeholder="Enter response for the customer..."
                                required
                            >${escapeHtml(item.response || "")}</textarea>

                            <button type="submit">Update Complaint</button>
                            <p class="complaint-message"></p>
                        </form>
                    `}
                </div>
            `;
        }).join("");
    }

    async function loadComplaints() {
        container.innerHTML = "<p>Loading complaints...</p>";

        try {
            const response = await fetch("/complaints", {
                headers
            });

            if (!response.ok) {
                container.innerHTML =
                    `<p>Could not load complaints (${response.status}).</p>`;
                return;
            }

            const complaints = await response.json();
            renderComplaints(complaints);

        } catch {
            container.innerHTML =
                "<p>Could not connect to the server.</p>";
        }
    }

    container.addEventListener("submit", async function (event) {
        const form = event.target.closest(".admin-complaint-form");
        if (!form) return;

        event.preventDefault();

        const button = form.querySelector("button");
        const message = form.querySelector(".complaint-message");

        const data = {
            status: form.elements.status.value,
            response: form.elements.response.value.trim()
        };

        button.disabled = true;
        button.textContent = "Updating...";

        try {
            const response = await fetch(
                `/complaints/${form.dataset.id}`,
                {
                    method: "PATCH",
                    headers,
                    body: JSON.stringify(data)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                message.textContent =
                    result.detail || "Could not update complaint.";
                message.className = "complaint-error";
                return;
            }

            await loadComplaints();

        } catch {
            message.textContent = "Could not connect to the server.";
            message.className = "complaint-error";
        } finally {
            button.disabled = false;
            button.textContent = "Update Complaint";
        }
    });

    loadComplaints();
})();
