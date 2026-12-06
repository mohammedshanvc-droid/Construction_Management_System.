(function () {
    const token = localStorage.getItem("token");
    const root = document.getElementById("project-root");
    if (!token || !root) return;

    const projectId = root.dataset.projectId;
    const select = document.getElementById("assign-select");
    const assignBtn = document.getElementById("assign-btn");
    const assignBody = document.getElementById("assign-body");
    const assignMessage = document.getElementById("assign-message");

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
        assignMessage.style.color = ok ? "#15803d" : "#b00020";
        assignMessage.textContent = text;
    }

    async function loadAssigned() {
        const response = await fetch(`/admin/projects/${projectId}/assignments`, { headers: authHeaders() });
        if (!response.ok) {
            assignBody.innerHTML = `<tr><td colspan="4">Could not load assigned staff (${response.status}).</td></tr>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            assignBody.innerHTML = `<tr><td colspan="4">No staff assigned yet.</td></tr>`;
            return;
        }
        assignBody.innerHTML = rows.map((a) => `
            <tr>
                <td>${escapeHtml(a.full_name)}</td>
                <td>${escapeHtml(a.username)}</td>
                <td>${escapeHtml(a.designation)}</td>
                <td><button type="button" class="toggle-btn remove-btn" data-id="${a.id}">Remove</button></td>
            </tr>`).join("");
    }

    async function loadAvailable() {
        const response = await fetch(`/admin/projects/${projectId}/available-staff`, { headers: authHeaders() });
        if (!response.ok) {
            select.innerHTML = `<option value="">Could not load staff</option>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            select.innerHTML = `<option value="">No available staff. Create one on the Staff page.</option>`;
            return;
        }
        select.innerHTML = `<option value="">Choose a staff member</option>` + rows
            .map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.username)})</option>`)
            .join("");
    }

    async function refresh() {
        await Promise.all([loadAssigned(), loadAvailable()]);
    }

    assignBtn.addEventListener("click", async () => {
        if (!select.value) {
            setMessage("Choose a staff member first.", false);
            return;
        }
        const response = await fetch(`/admin/projects/${projectId}/assignments`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({ staff_id: Number(select.value) }),
        });
        const data = await response.json();
        if (!response.ok) {
            setMessage(data.detail, false);
            return;
        }
        setMessage("Staff assigned.", true);
        refresh();
    });

    assignBody.addEventListener("click", async (event) => {
        const button = event.target.closest(".remove-btn");
        if (!button) return;
        const response = await fetch(`/admin/projects/${projectId}/assignments/${button.dataset.id}`, {
            method: "DELETE",
            headers: authHeaders(),
        });
        if (response.ok) {
            setMessage("Staff removed.", true);
            refresh();
        } else {
            setMessage("Could not remove staff.", false);
        }
    });

    refresh();
})();