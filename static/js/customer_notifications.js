
const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

if (!token) {
    window.location.href = "/login";
}

const notificationList = document.getElementById("notificationList");
const emptyState = document.getElementById("emptyState");

let notifications = [];
let currentFilter = "all";

const headers = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json"
};

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...headers,
            ...(options.headers || {})
        }
    });

    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error("Session expired. Please login again.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.detail || "Something went wrong.");
    }

    return data;
}

async function loadProfile() {
    const profile = await apiRequest("/customer/me");

    const name = profile.full_name || profile.username || "Customer";

    document.getElementById("customerName").textContent = name;

    document.getElementById("profileInitials").textContent =
        name.trim().split(/\s+/).slice(0, 2)
            .map(part => part[0])
            .join("")
            .toUpperCase();
}

async function loadNotifications() {
    notificationList.innerHTML =
        '<div class="loading-state">Loading notifications...</div>';

    emptyState.hidden = true;

    try {
        const [notificationData, countData] = await Promise.all([
            apiRequest("/notifications"),
            apiRequest("/notifications/unread-count")
        ]);

        notifications = notificationData;

        updateSummary(countData.unread_count);
        renderNotifications();

    } catch (error) {
        notificationList.textContent = error.message;
    }
}

function updateSummary(unreadFromApi) {
    const unread = unreadFromApi;
    const total = notifications.length;
    const read = total - unread;

    document.getElementById("totalCount").textContent = total;
    document.getElementById("unreadCount").textContent = unread;
    document.getElementById("readCount").textContent = read;
    document.getElementById("sidebarUnread").textContent = unread;

    document.getElementById("sidebarUnread").hidden = unread === 0;

    document.getElementById("markAllButton").disabled = unread === 0;
}

function formatDate(dateString) {
    if (!dateString) {
        return "Date unavailable";
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function renderNotifications() {
    notificationList.innerHTML = "";

    const filtered = notifications.filter(notification => {
        if (currentFilter === "unread") {
            return !notification.is_read;
        }

        if (currentFilter === "read") {
            return notification.is_read;
        }

        return true;
    });

    if (filtered.length === 0) {
        emptyState.hidden = false;
        notificationList.hidden = true;
        return;
    }

    emptyState.hidden = true;
    notificationList.hidden = false;

    filtered.forEach(notification => {
        const item = document.createElement("article");
        item.className = `notification-item ${notification.is_read ? "" : "unread"}`;

        const symbol = document.createElement("div");
        symbol.className = "notification-symbol";
        symbol.textContent = "♧";

        const info = document.createElement("div");
        info.className = "notification-info";

        const title = document.createElement("h3");
        title.className = "notification-title";
        title.textContent = notification.title;

        const message = document.createElement("p");
        message.className = "notification-message";
        message.textContent = notification.message;

        const date = document.createElement("p");
        date.className = "notification-date";
        date.textContent = formatDate(notification.created_at);

        info.append(title, message, date);

        const actions = document.createElement("div");
        actions.className = "notification-actions";

        if (!notification.is_read) {
            const dot = document.createElement("span");
            dot.className = "unread-dot";

            const button = document.createElement("button");
            button.className = "mark-read-button";
            button.textContent = "Mark as read";
            button.addEventListener("click", () => markAsRead(notification.id));

            actions.append(dot, button);
        } else {
            const readLabel = document.createElement("span");
            readLabel.className = "notification-date";
            readLabel.textContent = "Read";
            actions.append(readLabel);
        }

        item.append(symbol, info, actions);
        notificationList.appendChild(item);
    });
}

async function markAsRead(id) {
    try {
        await apiRequest(`/notifications/${id}/read`, {
            method: "PATCH"
        });

        await loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

async function markAllAsRead() {
    const unread = notifications.some(item => !item.is_read);

    if (!unread) {
        return;
    }

    try {
        await apiRequest("/notifications/read-all", {
            method: "PATCH"
        });

        await loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

document.querySelectorAll(".filter-button").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".filter-button").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");
        currentFilter = button.dataset.filter;

        renderNotifications();
    });
});

document.getElementById("markAllButton").addEventListener("click", markAllAsRead);

document.getElementById("refreshButton").addEventListener("click", loadNotifications);

function logout() {
    ["token", "access_token", "customer_name", "role"].forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
    });

    window.location.href = "/login";
}

document.getElementById("logoutButton").addEventListener("click", logout);

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("mobileOverlay");

document.getElementById("menuButton").addEventListener("click", () => {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("show");
});

overlay.addEventListener("click", () => {
    sidebar.classList.remove("open");
    overlay.classList.remove("show");
});

async function initializePage() {
    try {
        await loadProfile();
        await loadNotifications();
    } catch (error) {
        notificationList.textContent = error.message;
    }
}

initializePage();
