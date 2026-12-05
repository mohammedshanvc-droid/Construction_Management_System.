const token = localStorage.getItem("token");
const body = document.getElementById("staff-body");
const formMessage = document.getElementById("staff-message");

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
    div.textContent = text;
    return div.innerHTML;
}

async function loadStaff() {
    const response = await fetch("/admin/staff", { headers: authHeaders() });
    if (!response.ok) {
        body.innerHTML = `<tr><td colspan="6">Could not load staff (${response.status}).</td></tr>`;
        return;
    }
    const rows = await response.json();
    if (rows.length === 0) {
        body.innerHTML = `<tr><td colspan="6">No staff accounts yet.</td></tr>`;
        return;
    }
    body.innerHTML = rows.map((s) => `
        <tr>
            <td>${escapeHtml(s.full_name)}</td>
            <td>${escapeHtml(s.username)}</td>
            <td>${escapeHtml(s.designation || "")}</td>
            <td>${escapeHtml(s.phone)}</td>
            <td>${s.is_active ? "Active" : "Inactive"}</td>
            <td>
                <button class="toggle-btn" data-id="${s.id}" data-active="${s.is_active}">
                    ${s.is_active ? "Deactivate" : "Activate"}
                </button>
            </td>
        </tr>`).join("");
}

body.addEventListener("click", async (event) => {
    const button = event.target.closest(".toggle-btn");
    if (!button) return;
    const makeActive = button.dataset.active !== "true";
    await fetch(`/admin/staff/${button.dataset.id}/status?active=${makeActive}`, {
        method: "PATCH",
        headers: authHeaders(),
    });
    loadStaff();
});

document.getElementById("staff-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    formMessage.textContent = "";

    const response = await fetch("/admin/staff", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
            username: document.getElementById("s_username").value,
            email: document.getElementById("s_email").value,
            password: document.getElementById("s_password").value,
            full_name: document.getElementById("s_full_name").value,
            phone: document.getElementById("s_phone").value,
            designation: document.getElementById("s_designation").value,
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
    formMessage.textContent = `Staff account "${data.username}" created.`;
    event.target.reset();
    loadStaff();
});

loadStaff();