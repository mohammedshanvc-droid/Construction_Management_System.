(function () {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/login";
        return;
    }

    const greeting = document.getElementById("greeting");
    const list = document.getElementById("project-list");
    const message = document.getElementById("stage-message");
    const statuses = ["Pending", "In progress", "Completed"];

    const authHeaders = () => ({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    });

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function setMessage(text, ok) {
        message.style.color = ok ? "#15803d" : "#b00020";
        message.textContent = text;
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

    async function loadStages(projectId, container) {
        const response = await fetch(`/staff/projects/${projectId}/stages`, { headers: authHeaders() });
        if (!response.ok) {
            container.innerHTML = `<p>Could not load stages (${response.status}).</p>`;
            return;
        }
        const stages = await response.json();
        container.innerHTML = `
            <table class="staff-table">
                <thead>
                    <tr><th>#</th><th>Stage</th><th>Status</th></tr>
                </thead>
                <tbody>
                    ${stages.map((s) => `
                        <tr>
                            <td>${s.stage_no}</td>
                            <td>${escapeHtml(s.name)}</td>
                            <td>
                                <select class="stage-select" data-id="${s.id}">
                                    ${statuses.map((st) =>
                                        `<option value="${st}" ${st === s.status ? "selected" : ""}>${st}</option>`
                                    ).join("")}
                                </select>
                            </td>
                        </tr>`).join("")}
                </tbody>
            </table>`;
    }

    async function loadProjects() {
        const response = await fetch("/staff/projects", { headers: authHeaders() });
        if (response.status === 401 || response.status === 403) {
            greeting.textContent = "Access denied for your role.";
            list.innerHTML = "";
            return;
        }
        if (!response.ok) {
            greeting.textContent = `Could not load projects (${response.status}).`;
            return;
        }

        const projects = await response.json();
        if (projects.length === 0) {
            greeting.textContent = "No projects are assigned to you yet.";
            list.innerHTML = "";
            return;
        }

        greeting.textContent = `You are assigned to ${projects.length} project(s).`;
        list.innerHTML = projects.map((p) => `
            <section class="card-dash" style="margin-bottom:24px">
                <h3>${escapeHtml(p.name)}</h3>
                <p>${escapeHtml(p.customer_name)} &middot; ${escapeHtml(p.location)} &middot; Project status: ${escapeHtml(p.status)}</p>
                <div class="stage-container" data-project="${p.id}">Loading stages...</div>
            </section>`).join("");

        projects.forEach((p) => {
            const container = list.querySelector(`.stage-container[data-project="${p.id}"]`);
            loadStages(p.id, container);
        });
    }

    list.addEventListener("change", async (event) => {
        const select = event.target.closest(".stage-select");
        if (!select) return;

        const response = await fetch(`/staff/stages/${select.dataset.id}`, {
            method: "PATCH",
            headers: authHeaders(),
            body: JSON.stringify({ status: select.value }),
        });

        if (response.ok) {
            setMessage("Stage updated.", true);
        } else {
            setMessage("Could not update the stage.", false);
        }
    });

    loadProjects();
})();