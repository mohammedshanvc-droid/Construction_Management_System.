(function () {
    const adminToken = localStorage.getItem("token");

    async function loadStats() {
        if (!adminToken) return;

        const response = await fetch("/admin/stats", {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (!response.ok) return;

        const data = await response.json();
        document.getElementById("stat-projects").textContent = data.projects;
        document.getElementById("stat-customers").textContent = data.customers;
        document.getElementById("stat-staff").textContent = data.staff;
        document.getElementById("stat-active").textContent = `${data.active_projects} active`;

        const pendingEl = document.getElementById("stat-pending-payments");
        const complaintsEl = document.getElementById("stat-open-complaints");
        if (pendingEl) pendingEl.textContent = data.pending_payments ?? 0;
        if (complaintsEl) complaintsEl.textContent = data.open_complaints ?? 0;
    }

    loadStats();
})();
