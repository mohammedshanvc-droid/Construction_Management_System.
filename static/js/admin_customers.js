const token = localStorage.getItem("token");
const body = document.getElementById("customer-body");

if (!token) {
    window.location.href = "/login";
}

document.getElementById("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    window.location.href = "/login";
});

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text ?? "";
    return div.innerHTML;
}

async function loadCustomers() {
    const response = await fetch("/admin/customers", {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401 || response.status === 403) {
        body.innerHTML = `<tr><td colspan="6">Access denied for your role.</td></tr>`;
        return;
    }
    if (!response.ok) {
        body.innerHTML = `<tr><td colspan="6">Could not load customers (${response.status}).</td></tr>`;
        return;
    }

    const rows = await response.json();
    if (rows.length === 0) {
        body.innerHTML = `<tr><td colspan="6">No customers registered yet.</td></tr>`;
        return;
    }

    body.innerHTML = rows.map((c) => `
        <tr>
            <td>${escapeHtml(c.full_name)}</td>
            <td>${escapeHtml(c.username)}</td>
            <td>${escapeHtml(c.email)}</td>
            <td>${escapeHtml(c.phone)}</td>
            <td>${escapeHtml(c.address)}</td>
            <td>${c.is_active ? "Active" : "Inactive"}</td>
        </tr>`).join("");
}

loadCustomers();