(function () {
    const token = localStorage.getItem("token");

    const form = document.getElementById("edit-project-form");
    const message = document.getElementById("edit-message");
    const updateBtn = document.getElementById("update-btn");

    const nameInput = document.getElementById("p_name");
    const locationInput = document.getElementById("p_location");
    const budgetInput = document.getElementById("p_budget");
    const statusInput = document.getElementById("p_status");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    if (!PROJECT_ID || !form) {
        message.textContent = "Invalid project information.";
        return;
    }

    const authHeaders = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };

    function showMessage(text, success = false) {
        message.textContent = text;
        message.style.color = success ? "#15803d" : "#b00020";
    }

    async function loadProject() {
        try {
            showMessage("Loading project details...", true);
            updateBtn.disabled = true;

            const response = await fetch(`/admin/projects/${PROJECT_ID}`, {
                method: "GET",
                headers: authHeaders,
                cache: "no-store"
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.detail || "Could not load project.");
            }

            nameInput.value = data.name || "";
            locationInput.value = data.location || "";
            budgetInput.value = data.budget ?? "";
            statusInput.value = data.status || "Planning";

            showMessage("");
            updateBtn.disabled = false;
        } catch (error) {
            console.error("Project loading error:", error);
            showMessage(error.message);
            updateBtn.disabled = true;
        }
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const fields = {
            name: nameInput.value.trim(),
            location: locationInput.value.trim(),
            budget: Number(budgetInput.value),
            status: statusInput.value
        };

        if (
            fields.name.length < 3 ||
            !fields.location ||
            !Number.isFinite(fields.budget) ||
            fields.budget <= 0
        ) {
            showMessage("Please enter valid project details.");
            return;
        }

        try {
            updateBtn.disabled = true;
            updateBtn.textContent = "Updating...";
            showMessage("");

            const response = await fetch(
                `/admin/projects/${PROJECT_ID}`,
                {
                    method: "PATCH",
                    headers: authHeaders,
                    body: JSON.stringify(fields)
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const errorText = Array.isArray(data.detail)
                    ? data.detail.map(item => item.msg).join(", ")
                    : data.detail || "Project update failed.";

                throw new Error(errorText);
            }

            showMessage("Project updated successfully.", true);

            updateBtn.textContent = "Updated";

            setTimeout(() => {
                window.location.href = "/admin/projects-page";
            }, 1200);

        } catch (error) {
            showMessage(error.message);
            updateBtn.disabled = false;
            updateBtn.textContent = "Update Project";
        }
    });

    loadProject();
})();