(function () {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/login";
        return;
    }

    const projectSelect = document.getElementById("m_project");
    const form = document.getElementById("material-form");
    const message = document.getElementById("material-message");
    const body = document.getElementById("material-body");
    const totalEl = document.getElementById("material-total");

    const params = new URLSearchParams(window.location.search);
    const initialProjectId = params.get("project_id");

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
        message.style.color = ok ? "#247344" : "#a83d3d";
        message.textContent = text;
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

    async function loadProjects() {
        const response = await fetch("/admin/projects", { headers: authHeaders() });
        if (!response.ok) {
            projectSelect.innerHTML = `<option value="">Could not load projects</option>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            projectSelect.innerHTML = `<option value="">No projects yet</option>`;
            return;
        }
        projectSelect.innerHTML = `<option value="">Choose a project</option>` + rows
            .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.customer_name)})</option>`)
            .join("");

        if (initialProjectId) {
            projectSelect.value = initialProjectId;
            if (projectSelect.value) {
                loadMaterials();
            }
        }
    }

    async function loadMaterials() {
        const projectId = projectSelect.value;
        if (!projectId) {
            body.innerHTML = `<tr><td colspan="5">Select a project to see its materials.</td></tr>`;
            if (totalEl) totalEl.textContent = "Total: ₹ 0";
            return;
        }
        const response = await fetch(`/materials/project/${projectId}`, { headers: authHeaders() });
        if (!response.ok) {
            body.innerHTML = `<tr><td colspan="5">Could not load materials (${response.status}).</td></tr>`;
            return;
        }
        const rows = await response.json();
        const totalCost = rows.reduce((sum, m) => sum + Number(m.price || 0), 0);
        if (totalEl) totalEl.textContent = `Total: ₹ ${totalCost.toLocaleString("en-IN")}`;

        if (rows.length === 0) {
            body.innerHTML = `<tr><td colspan="5">No materials recorded for this project yet.</td></tr>`;
            return;
        }
        body.innerHTML = rows.map((m) => `
            <tr>
                <td>${escapeHtml(m.name)}</td>
                <td>${Number(m.quantity).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.unit)}</td>
                <td>&#8377; ${Number(m.price).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.supplier || "Not specified")}</td>
            </tr>`).join("");
    }

    projectSelect.addEventListener("change", loadMaterials);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        message.textContent = "";
        const selectedProject = projectSelect.value;

        const response = await fetch("/materials", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({
                project_id: Number(selectedProject),
                name: document.getElementById("m_name").value,
                quantity: Number(document.getElementById("m_quantity").value),
                unit: document.getElementById("m_unit").value,
                price: Number(document.getElementById("m_price").value),
                supplier: document.getElementById("m_supplier").value || null,
            }),
        });

        const data = await response.json();
        if (!response.ok) {
            setMessage(
                Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", ") : data.detail,
                false
            );
            return;
        }

        setMessage("Material added.", true);
        form.reset();
        projectSelect.value = selectedProject;
        loadMaterials();
    });

    loadProjects();
})();
