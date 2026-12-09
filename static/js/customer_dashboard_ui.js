document.addEventListener("DOMContentLoaded", function () {
    const exploreButton = document.getElementById("explore-dashboard-btn");
    const landingPage = document.getElementById("customer-landing");
    const dashboard = document.getElementById("customer-app");

    const featureButtons = document.querySelectorAll(
        ".customer-feature-btn[data-panel]"
    );

    const featurePanels = document.querySelectorAll(
        ".customer-feature-panel"
    );

    function showPanel(panelId) {
        featurePanels.forEach(function (panel) {
            panel.classList.remove("active");
        });

        featureButtons.forEach(function (button) {
            button.classList.remove("active");
        });

        const selectedPanel = document.getElementById(panelId);
        if (selectedPanel) {
            selectedPanel.classList.add("active");
        }

        const selectedButton = document.querySelector(
            `.customer-feature-btn[data-panel="${panelId}"]`
        );
        if (selectedButton) {
            selectedButton.classList.add("active");
        }
    }

    function openDashboard(panelId) {
        if (landingPage) landingPage.style.display = "none";
        if (dashboard) dashboard.classList.add("active");
        showPanel(panelId || "project-panel");
    }

    if (exploreButton && landingPage && dashboard) {
        exploreButton.addEventListener("click", function () {
            openDashboard("project-panel");
            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });
        });
    }

    featureButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            const panelId = button.dataset.panel;
            if (panelId) {
                showPanel(panelId);
            }
        });
    });

    const hash = window.location.hash;
    if (hash === "#customer-app") {
        openDashboard("project-panel");
    } else if (
        hash === "#complaints-panel" ||
        hash === "#payments-panel" ||
        hash === "#notifications-panel" ||
        hash === "#project-panel"
    ) {
        openDashboard(hash.slice(1));
    }
});
