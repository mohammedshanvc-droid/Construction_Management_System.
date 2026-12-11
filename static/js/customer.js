
document.addEventListener("DOMContentLoaded", async () => {
    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const logoutButton = document.getElementById("logoutButton");

    const customerName = document.getElementById("customerName");
    const welcomeName = document.getElementById("welcomeName");
    const profileInitials = document.getElementById("profileInitials");

    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    try {
        const response = await fetch("/customer/me", {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            window.location.href = "/login";
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load customer profile.");
        }

        const data = await response.json();
        const displayName = data.full_name || data.username || "Customer";

        if (customerName) {
            customerName.textContent = displayName;
        }

        if (welcomeName) {
            welcomeName.textContent = displayName.split(" ")[0] + ".";
        }

        if (profileInitials) {
            profileInitials.textContent = displayName
                .split(" ")
                .map(word => word.charAt(0))
                .join("")
                .substring(0, 2)
                .toUpperCase();
        }
    } catch (error) {
        console.error("Profile error:", error);
    }

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
        });
    }

    document.addEventListener("click", event => {
        if (
            sidebar &&
            menuToggle &&
            sidebar.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }
    });

    if (logoutButton) {
        logoutButton.addEventListener("click", () => {
            ["token", "access_token", "customer_name", "role"].forEach(key => {
                localStorage.removeItem(key);
                sessionStorage.removeItem(key);
            });

            window.location.href = "/login";
        });
    }
});
