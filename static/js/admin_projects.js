(function () {
    const token = localStorage.getItem("token");
    const body = document.getElementById("project-body");
    const customerSelect = document.getElementById("p_customer");
    const formMessage = document.getElementById("project-message");
    const form = document.getElementById("project-form");
    const formTitle = document.getElementById("form-title");
    const submitBtn = document.getElementById("submit-btn");
    const cancelBtn = document.getElementById("cancel-edit");

    let editingId = null;
    const projectsById = {};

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

    function setMessage(text, ok) {
        formMessage.style.color = ok ? "#15803d" : "#b00020";
        formMessage.textContent = text;
    }

    function resetForm() {
        form.reset();
        editingId = null;
        customerSelect.disabled = false;
        formTitle.textContent = "Add a project";
        submitBtn.textContent = "Create project";
        cancelBtn.hidden = true;
    }

    function startEdit(id) {
        const p = projectsById[id];
        if (!p) return;
        editingId = id;
        customerSelect.disabled = true;
        document.getElementById("p_name").value = p.name;
        document.getElementById("p_location").value = p.location;
        document.getElementById("p_budget").value = p.budget;
        document.getElementById("p_status").value = p.status;
        formTitle.textContent = `Edit project: ${p.name}`;
        submitBtn.textContent = "Update project";
        cancelBtn.hidden = false;
        formMessage.textContent = "";
        form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function loadCustomers() {
        const response = await fetch("/admin/customers", { headers: authHeaders() });
        if (!response.ok) {
            customerSelect.innerHTML = `<option value="">Could not load customers</option>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            customerSelect.innerHTML = `<option value="">No customers yet. Register one first.</option>`;
            return;
        }
        customerSelect.innerHTML = rows
            .map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)} (${escapeHtml(c.username)})</option>`)
            .join("");
    }

    async function loadProjects() {
        const response = await fetch("/admin/projects", { headers: authHeaders() });
        if (!response.ok) {
            body.innerHTML = `<tr><td colspan="6">Could not load projects (${response.status}).</td></tr>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            body.innerHTML = `<tr><td colspan="6">No projects yet.</td></tr>`;
            return;
        }
        rows.forEach((p) => { projectsById[p.id] = p; });
        body.innerHTML = rows.map((p) => `
            <tr>
                <td><a href="/admin/projects-page/${p.id}">${escapeHtml(p.name)}</a></td>
                <td>${escapeHtml(p.customer_name)}</td>
                <td>${escapeHtml(p.location)}</td>
                <td>&#8377; ${Number(p.budget).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(p.status)}</td>
                <td><button type="button" class="toggle-btn edit-btn" data-id="${p.id}">Edit</button></td>
            </tr>`).join("");
    }

    body.addEventListener("click", (event) => {
        const button = event.target.closest(".edit-btn");
        if (button) startEdit(Number(button.dataset.id));
    });

    cancelBtn.addEventListener("click", () => {
        resetForm();
        formMessage.textContent = "";
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        formMessage.textContent = "";

        const fields = {
            name: document.getElementById("p_name").value,
            location: document.getElementById("p_location").value,
            budget: Number(document.getElementById("p_budget").value),
            status: document.getElementById("p_status").value,
        };

        let response;
        if (editingId !== null) {
            response = await fetch(`/admin/projects/${editingId}`, {
                method: "PATCH",
                headers: authHeaders(),
                body: JSON.stringify(fields),
            });
        } else {
            response = await fetch("/admin/projects", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    ...fields,
                    customer_id: Number(customerSelect.value),
                }),
            });
        }

        const data = await response.json();
        if (!response.ok) {
            setMessage(
                Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", ") : data.detail,
                false
            );
            return;
        }

        setMessage(editingId !== null ? "Project updated." : "Project created.", true);
        resetForm();
        loadProjects();
    });

    loadCustomers();
    loadProjects();
})();