(function () {
    const token = localStorage.getItem("token");
    if (!token) return;

    const topBadge = document.getElementById("topbar-notif-badge");
    const tabBadge = document.getElementById("tab-notif-badge");
    const listContainer = document.getElementById("notifications-area");
    const markAllBtn = document.getElementById("mark-all-read-btn");
    const adminForm = document.getElementById("admin-notification-form");
    const targetSelect = document.getElementById("notif-target");
    const recipientWrap = document.getElementById("notif-recipient-wrap");
    const recipientSelect = document.getElementById("notif-recipient");
    const sendStatus = document.getElementById("notif-send-status");

    const isCustomerPortal = Boolean(document.querySelector(".customer-portal"));

    const authHeaders = () => ({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    });

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function updateBadge(count) {
        [topBadge, tabBadge].forEach((badge) => {
            if (!badge) return;
            if (count > 0) {
                badge.textContent = count > 99 ? "99+" : String(count);
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        });
    }

    async function loadUnreadCount() {
        try {
            const response = await fetch("/notifications/unread-count", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) return;
            const data = await response.json();
            updateBadge(Number(data.unread_count || 0));
        } catch {
            // Silent fail on badge polling
        }
    }

    function renderNotifications(items) {
        if (!listContainer) return;

        if (items.length === 0) {
            listContainer.innerHTML = `<p style="color:var(--text-muted); font-size:13px; margin:0;">No notifications yet.</p>`;
            return;
        }

        const cardClass = isCustomerPortal ? "customer-notif-card" : "notif-card";
        const btnClass = isCustomerPortal ? "customer-notif-btn" : "toggle-btn";

        listContainer.innerHTML = items.map((n) => `
            <div class="${cardClass} ${n.is_read ? "" : "unread"}">
                <div>
                    ${isCustomerPortal ? `<h3>${escapeHtml(n.title)}</h3>` : `<h4>${escapeHtml(n.title)}</h4>`}
                    <p>${escapeHtml(n.message)}</p>
                    <small>${escapeHtml(n.created_at || "")} ${n.is_read ? "• Read" : "• Unread"}</small>
                </div>
                ${n.is_read ? "" : `
                    <button type="button" class="${btnClass} mark-notif-read-btn" data-id="${n.id}">
                        Mark Read
                    </button>
                `}
            </div>
        `).join("");
    }

    async function loadNotifications() {
        if (!listContainer) return;

        try {
            const response = await fetch("/notifications", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                listContainer.innerHTML = `<p>Could not load notifications (${response.status}).</p>`;
                return;
            }
            const items = await response.json();
            renderNotifications(items);
        } catch {
            listContainer.innerHTML = `<p>Could not connect to the server.</p>`;
        }
    }

    if (listContainer) {
        listContainer.addEventListener("click", async (event) => {
            const button = event.target.closest(".mark-notif-read-btn");
            if (!button) return;

            button.disabled = true;
            const response = await fetch(`/notifications/${button.dataset.id}/read`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.ok) {
                await Promise.all([loadNotifications(), loadUnreadCount()]);
            } else {
                button.disabled = false;
            }
        });
    }

    if (markAllBtn) {
        markAllBtn.addEventListener("click", async () => {
            markAllBtn.disabled = true;
            try {
                const response = await fetch("/notifications/read-all", {
                    method: "PATCH",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (response.ok) {
                    await Promise.all([loadNotifications(), loadUnreadCount()]);
                }
            } finally {
                markAllBtn.disabled = false;
            }
        });
    }

    async function loadRecipients() {
        if (!recipientSelect) return;
        try {
            const response = await fetch("/notifications/recipients", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                recipientSelect.innerHTML = `<option value="">Could not load users</option>`;
                return;
            }
            const users = await response.json();
            if (users.length === 0) {
                recipientSelect.innerHTML = `<option value="">No active customers or staff</option>`;
                return;
            }
            recipientSelect.innerHTML = `<option value="">Select user</option>` + users
                .map((u) => `<option value="${u.id}">[${escapeHtml(u.role.toUpperCase())}] ${escapeHtml(u.label)}</option>`)
                .join("");
        } catch {
            recipientSelect.innerHTML = `<option value="">Could not connect</option>`;
        }
    }

    if (adminForm && targetSelect) {
        targetSelect.addEventListener("change", () => {
            const isSingle = targetSelect.value === "user";
            recipientWrap.hidden = !isSingle;
            if (recipientSelect) recipientSelect.required = isSingle;
        });

        adminForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            sendStatus.textContent = "";

            const payload = {
                target: targetSelect.value,
                user_id: targetSelect.value === "user" ? Number(recipientSelect.value) : null,
                title: document.getElementById("notif-title").value.trim(),
                message: document.getElementById("notif-message").value.trim(),
            };

            const response = await fetch("/notifications", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify(payload),
            });

            const result = await response.json();
            if (!response.ok) {
                sendStatus.style.color = "#a83d3d";
                sendStatus.textContent = Array.isArray(result.detail)
                    ? result.detail.map((d) => d.msg).join(", ")
                    : (result.detail || "Could not send notification.");
                return;
            }

            sendStatus.style.color = "#247344";
            sendStatus.textContent = result.message || "Notification sent.";
            adminForm.reset();
            recipientWrap.hidden = true;
            if (recipientSelect) recipientSelect.required = false;
        });

        loadRecipients();
    }

    window.refreshNotifications = function () {
        loadUnreadCount();
        loadNotifications();
    };

    loadUnreadCount();
    loadNotifications();
})();
