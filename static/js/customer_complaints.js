
(function () {
    const token = localStorage.getItem("token");
    const container = document.getElementById("complaints-area");

    if (!token || !container) return;

    let projects = [];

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

    function renderForm() {
        const options = projects.map(project => `
            <option value="${project.id}">
                ${escapeHtml(project.name)}
            </option>
        `).join("");

        return `
            <div class="card-dash complaint-form-card">
                <h3>Submit a Complaint</h3>

                <form id="complaint-form">
                    <label for="complaint-project">Select Project</label>
                    <select id="complaint-project" required>
                        <option value="">Choose your project</option>
                        ${options}
                    </select>

                    <label for="complaint-title">Complaint Title</label>
                    <input
                        type="text"
                        id="complaint-title"
                        minlength="3"
                        maxlength="150"
                        placeholder="Enter complaint title"
                        required
                    >

                    <label for="complaint-description">Description</label>
                    <textarea
                        id="complaint-description"
                        minlength="10"
                        maxlength="1000"
                        rows="5"
                        placeholder="Explain your complaint..."
                        required
                    ></textarea>

                    <button type="submit">Submit Complaint</button>
                    <p id="complaint-message"></p>
                </form>
            </div>
        `;
    }

    function renderComplaints(complaints) {
        if (complaints.length === 0) {
            return `<p class="complaint-empty">No complaints submitted yet.</p>`;
        }

        return complaints.map(item => `
            <div class="card-dash complaint-card">
                <div class="complaint-card-top">
                    <div>
                        <h3>${escapeHtml(item.title)}</h3>
                        <p class="complaint-project">
                            Project: ${escapeHtml(item.project_name)}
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
                    <p>
                        ${item.response
                            ? escapeHtml(item.response)
                            : "Our team has not responded yet."}
                    </p>
                </div>
            </div>
        `).join("");
    }

    async function loadComplaints() {
        try {
            const response = await fetch("/complaints/my", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!response.ok) {
                container.innerHTML =
                    `<p>Could not load complaints (${response.status}).</p>`;
                return;
            }

            const complaints = await response.json();

            const history = `
                <div class="complaint-history">
                    <h3>My Complaints</h3>
                    ${renderComplaints(complaints)}
                </div>
            `;

            const historyArea = container.querySelector("#complaint-history-area");

            if (historyArea) {
                historyArea.innerHTML = history;
            }
        } catch {
            container.innerHTML =
                "<p>Could not connect to the server.</p>";
        }
    }

    async function loadProjects() {
        try {
            const response = await fetch("/customer/projects", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!response.ok) {
                container.innerHTML =
                    `<p>Could not load projects (${response.status}).</p>`;
                return;
            }

            projects = await response.json();

            if (projects.length === 0) {
                container.innerHTML =
                    "<p>You need a project before submitting a complaint.</p>";
                return;
            }

            container.innerHTML = `
                ${renderForm()}
                <div id="complaint-history-area"></div>
            `;

            document.getElementById("complaint-form")
                .addEventListener("submit", submitComplaint);

            await loadComplaints();

        } catch {
            container.innerHTML =
                "<p>Could not connect to the server.</p>";
        }
    }

    async function submitComplaint(event) {
        event.preventDefault();

        const message = document.getElementById("complaint-message");
        const button = event.target.querySelector("button");

        const data = {
            project_id: Number(
                document.getElementById("complaint-project").value
            ),
            title: document.getElementById("complaint-title").value.trim(),
            description: document.getElementById("complaint-description").value.trim()
        };

        button.disabled = true;
        button.textContent = "Submitting...";

        try {
            const response = await fetch("/complaints", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                message.textContent =
                    result.detail || "Could not submit complaint.";
                message.className = "complaint-error";
                return;
            }

            message.textContent = "Complaint submitted successfully!";
            message.className = "complaint-success";

            event.target.reset();

            await loadComplaints();

        } catch {
            message.textContent = "Could not connect to the server.";
            message.className = "complaint-error";
        } finally {
            button.disabled = false;
            button.textContent = "Submit Complaint";
        }
    }

    loadProjects();
})();
