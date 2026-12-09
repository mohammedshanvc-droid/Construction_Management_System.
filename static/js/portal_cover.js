(function () {
    const landing = document.getElementById("portal-landing");
    const appShell = document.getElementById("portal-app");
    const exploreBtn = document.getElementById("explore-portal-btn");
    const role = document.body.dataset.role || "portal";
    const storageKey = `portal_cover_seen_${role}`;

    if (!landing || !appShell) return;

    function openWorkspace() {
        landing.style.display = "none";
        appShell.classList.add("active");
        sessionStorage.setItem(storageKey, "1");
    }

    if (exploreBtn) {
        exploreBtn.addEventListener("click", function () {
            openWorkspace();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    if (sessionStorage.getItem(storageKey) === "1" || window.location.hash) {
        openWorkspace();
    }

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function () {
            sessionStorage.removeItem(storageKey);
        });
    }
})();
