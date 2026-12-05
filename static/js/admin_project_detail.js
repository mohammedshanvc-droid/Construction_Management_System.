(function () {
    const token = localStorage.getItem("token");
    const root = document.getElementById("project-root");
    const projectId = root.dataset.projectId;
    const stageBody = document.getElementById("stage-body");
    const stageMessage = document.getElementById("stage-message");
    const statuses = ["Pending", "In progress", "Completed"];

    if (!token) {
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

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    async function loadProject() {
        const response = await fetch(`/admin/projects/${projectId}/stages`, {
            headers: authHeaders(),
        });
        if (!response.ok) {
            stageBody.innerHTML = `<tr><td colspan="3">Could not load project (${response.status}).</td></tr>`;
            return;
        }

        const data = await response.json();
        const p = data.project;
        document.getElementById("project-title").textContent = p.name;
        document.getElementById("project-meta").textContent =
            `${p.customer_name} • ${p.location} • Project status: ${p.status}`;

        stageBody.innerHTML = data.stages.map((s) => `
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
            </tr>`).join("");
    }

    stageBody.addEventListener("change", async (event) => {
        const select = event.target.closest(".stage-select");
        if (!select) return;

        stageMessage.textContent = "";
        const response = await fetch(`/admin/stages/${select.dataset.id}`, {
            method: "PATCH",
            headers: authHeaders(),
            body: JSON.stringify({ status: select.value }),
        });

        if (response.ok) {
            stageMessage.style.color = "#15803d";
            stageMessage.textContent = "Stage updated.";
        } else {
            stageMessage.style.color = "#b00020";
            stageMessage.textContent = "Could not update the stage.";
            loadProject();
        }
    });

    loadProject();
})();