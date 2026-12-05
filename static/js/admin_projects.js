const token = localStorage.getItem("token");
const body = document.getElementById("project-body");
const customerSelect = document.getElementById("p_customer");
const formMessage = document.getElementById("project-message");

if (!token) {
    window.location.href = "/login";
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
        body.innerHTML = `<tr><td colspan="5">Could not load projects (${response.status}).</td></tr>`;
        return;
    }
    const rows = await response.json();
    if (rows.length === 0) {
        body.innerHTML = `<tr><td colspan="5">No projects yet.</td></tr>`;
        return;
    }
    body.innerHTML = rows.map((p) => `
        <tr>
                        <td><a href="/admin/projects-page/${p.id}">${escapeHtml(p.name)}</a></td>
            <td>${escapeHtml(p.customer_name)}</td>
            <td>${escapeHtml(p.location)}</td>
            <td>&#8377; ${Number(p.budget).toLocaleString("en-IN")}</td>
            <td>${escapeHtml(p.status)}</td>
        </tr>`).join("");
}

document.getElementById("project-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    formMessage.textContent = "";

    const response = await fetch("/admin/projects", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
            customer_id: Number(customerSelect.value),
            name: document.getElementById("p_name").value,
            location: document.getElementById("p_location").value,
            budget: Number(document.getElementById("p_budget").value),
            status: document.getElementById("p_status").value,
        }),
    });

    const data = await response.json();
    if (!response.ok) {
        formMessage.style.color = "#b00020";
        formMessage.textContent = Array.isArray(data.detail)
            ? data.detail.map((d) => d.msg).join(", ")
            : data.detail;
        return;
    }

    formMessage.style.color = "#15803d";
    formMessage.textContent = "Project created.";
    event.target.reset();
    loadProjects();
});

loadCustomers();
loadProjects();