(function () {
    const token = localStorage.getItem("token");
    const body = document.getElementById("project-body");
    const customerSelect = document.getElementById("p_customer");
    const formMessage = document.getElementById("project-message");
    const form = document.getElementById("project-form");
    const addCard = document.getElementById("add-card");
    const addToggleBtn = document.getElementById("add-toggle-btn");
    const cancelAddBtn = document.getElementById("cancel-add");
    const logoutBtn = document.getElementById("logout-btn");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("token");
            localStorage.removeItem("role");
            window.location.href = "/login";
        });
    }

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
        if (!formMessage) return;
        formMessage.style.color = ok ? "#15803d" : "#b00020";
        formMessage.textContent = text;
    }

    function showAddCard(show) {
        if (!addCard) return;
        addCard.style.display = show ? "block" : "none";
        if (show) {
            addCard.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
            if (form) form.reset();
            setMessage("", true);
        }
    }

    function openEditPage(projectId) {
        const url = `/admin/edit-project/${projectId}`;
        console.log("Opening edit page:", url);
        window.location.href = url;
    }

    async function loadCustomers() {
        try {
            const response = await fetch("/admin/customers", { headers: authHeaders() });
            if (!response.ok) {
                customerSelect.innerHTML = `<option value="">Could not load customers (${response.status})</option>`;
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
        } catch (error) {
            customerSelect.innerHTML = `<option value="">Could not load customers</option>`;
        }
    }

    async function loadProjects() {
        try {
            const response = await fetch("/admin/projects", { headers: authHeaders() });
            if (!response.ok) {
                body.innerHTML = `<tr><td colspan="6">Could not load projects (${response.status}).</td></tr>`;
                return;
            }
            const rows = await response.json();
            if (rows.length === 0) {
                body.innerHTML = `<tr><td colspan="6">No projects yet. Click "+ Add Project" to create one.</td></tr>`;
                return;
            }
            body.innerHTML = rows.map((p) => `
                <tr>
                    <td><a href="/admin/projects-page/${p.id}">${escapeHtml(p.name)}</a></td>
                    <td>${escapeHtml(p.customer_name)}</td>
                    <td>${escapeHtml(p.location)}</td>
                    <td>&#8377; ${Number(p.budget).toLocaleString("en-IN")}</td>
                    <td>${escapeHtml(p.status)}</td>
                    <td><button type="button" class="toggle-btn edit-btn" data-id="${p.id}">Edit</button></td>
                </tr>`).join("");
        } catch (error) {
            body.innerHTML = `<tr><td colspan="6">Could not load projects.</td></tr>`;
        }
    }

    body.addEventListener("click", (event) => {
        const button = event.target.closest(".edit-btn");
        if (!button) return;
        openEditPage(button.dataset.id);
    });

    if (addToggleBtn) {
        addToggleBtn.addEventListener("click", () => {
            showAddCard(addCard.style.display === "none" || addCard.style.display === "");
        });
    }

    if (cancelAddBtn) {
        cancelAddBtn.addEventListener("click", () => showAddCard(false));
    }

    if (form) {
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            setMessage("", true);

            try {
                const response = await fetch("/admin/projects", {
                    method: "POST",
                    headers: authHeaders(),
                    body: JSON.stringify({
                        name: document.getElementById("p_name").value,
                        location: document.getElementById("p_location").value,
                        budget: Number(document.getElementById("p_budget").value),
                        status: document.getElementById("p_status").value,
                        customer_id: Number(customerSelect.value),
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

                showAddCard(false);
                loadProjects();
            } catch (error) {
                setMessage("Could not save the project. Please try again.", false);
            }
        });
    }

    loadCustomers();
    loadProjects();
})();