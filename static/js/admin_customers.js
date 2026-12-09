(function () {
    const token = localStorage.getItem("token");
    const body = document.getElementById("customer-body");
    const searchInput = document.getElementById("customer-search");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

    let allCustomers = [];

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function renderRows(rows) {
        if (rows.length === 0) {
            body.innerHTML = `<tr><td colspan="7">No matching customers found.</td></tr>`;
            return;
        }

        body.innerHTML = rows.map((c) => `
            <tr>
                <td>${escapeHtml(c.full_name)}</td>
                <td>${escapeHtml(c.username)}</td>
                <td>${escapeHtml(c.email)}</td>
                <td>${escapeHtml(c.phone)}</td>
                <td>${escapeHtml(c.address || "-")}</td>
                <td>
                    <span class="portal-badge ${c.is_active ? "badge-success" : "badge-danger"}">
                        ${c.is_active ? "Active" : "Inactive"}
                    </span>
                </td>
                <td>
                    <button type="button" class="toggle-btn" data-id="${c.id}" data-active="${c.is_active}">
                        ${c.is_active ? "Deactivate" : "Activate"}
                    </button>
                </td>
            </tr>
        `).join("");
    }

    async function loadCustomers() {
        const response = await fetch("/admin/customers", {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (response.status === 401 || response.status === 403) {
            body.innerHTML = `<tr><td colspan="7">Access denied for your role.</td></tr>`;
            return;
        }
        if (!response.ok) {
            body.innerHTML = `<tr><td colspan="7">Could not load customers (${response.status}).</td></tr>`;
            return;
        }

        allCustomers = await response.json();
        if (allCustomers.length === 0) {
            body.innerHTML = `<tr><td colspan="7">No customers registered yet.</td></tr>`;
            return;
        }
        applyFilter();
    }

    function applyFilter() {
        const q = (searchInput ? searchInput.value : "").trim().toLowerCase();
        if (!q) {
            renderRows(allCustomers);
            return;
        }
        const filtered = allCustomers.filter((c) =>
            [c.full_name, c.username, c.email, c.phone]
                .some((val) => String(val || "").toLowerCase().includes(q))
        );
        renderRows(filtered);
    }

    if (searchInput) {
        searchInput.addEventListener("input", applyFilter);
    }

    body.addEventListener("click", async (event) => {
        const button = event.target.closest(".toggle-btn");
        if (!button) return;

        const makeActive = button.dataset.active !== "true";
        button.disabled = true;
        await fetch(`/admin/customers/${button.dataset.id}/status?active=${makeActive}`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
        });
        await loadCustomers();
    });

    loadCustomers();
})();
