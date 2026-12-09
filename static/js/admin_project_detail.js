(function () {
    const token = localStorage.getItem("token");
    const root = document.getElementById("project-root");
    const projectId = root.dataset.projectId;
    const stageBody = document.getElementById("stage-body");
    const stageMessage = document.getElementById("stage-message");
    const progressText = document.getElementById("project-progress-text");
    const progressPercentEl = document.getElementById("project-progress-percent");
    const progressFill = document.getElementById("project-progress-fill");

    const updatesList = document.getElementById("project-updates-list");
    const progressForm = document.getElementById("admin-progress-form");
    const progressMessage = document.getElementById("progress-message");
    const upDateInput = document.getElementById("up-date");

    const materialsBody = document.getElementById("project-materials-body");
    const paymentsBody = document.getElementById("project-payments-body");
    const photosGallery = document.getElementById("project-photos-gallery");
    const photoForm = document.getElementById("admin-photo-form");
    const photoMessage = document.getElementById("admin-photo-message");

    const statuses = ["Pending", "In progress", "Completed"];

    if (!token) {
        window.location.href = "/login";
        return;
    }

    if (upDateInput && !upDateInput.value) {
        upDateInput.value = new Date().toISOString().split("T")[0];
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
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function updateProgressBar(stages) {
        if (!stages || stages.length === 0) return;
        const done = stages.filter((s) => s.status === "Completed").length;
        const pct = Math.round((done * 100) / stages.length);
        if (progressText) progressText.textContent = `${pct}% Complete`;
        if (progressPercentEl) progressPercentEl.textContent = `${pct}% (${done}/${stages.length} stages)`;
        if (progressFill) progressFill.style.width = `${pct}%`;
    }

    async function loadProject() {
        const response = await fetch(`/admin/projects/${projectId}/stages`, {
            headers: authHeaders(),
        });
        if (!response.ok) {
            stageBody.innerHTML = `<tr><td colspan="3">Could not load project (${response.status}).</td></tr>`;
            return;
        }

        const data = await response.json();
        const p = data.project;
        document.getElementById("project-title").textContent = p.name;
        document.getElementById("project-meta").textContent =
            `${p.customer_name} • ${p.location} • Project status: ${p.status}`;

        updateProgressBar(data.stages);

        stageBody.innerHTML = data.stages.map((s) => `
            <tr>
                <td>${s.stage_no}</td>
                <td>${escapeHtml(s.name)}</td>
                <td>
                    <select class="stage-select" data-id="${s.id}">
                        ${statuses.map((st) =>
                            `<option value="${st}" ${st === s.status ? "selected" : ""}>${st}</option>`
                        ).join("")}
                    </select>
                </td>
            </tr>`).join("");
    }

    async function loadUpdates() {
        if (!updatesList) return;
        const response = await fetch(`/progress/project/${projectId}`, {
            headers: authHeaders(),
        });
        if (!response.ok) {
            updatesList.innerHTML = `<p>Could not load progress updates.</p>`;
            return;
        }
        const updates = await response.json();
        if (updates.length === 0) {
            updatesList.innerHTML = `<p>No progress updates posted for this project yet.</p>`;
            return;
        }
        updatesList.innerHTML = updates.map((u) => `
            <div class="timeline-item">
                <strong>${escapeHtml(u.title)}</strong>
                <span class="timeline-date">${escapeHtml(u.update_date)}</span>
                <p>${escapeHtml(u.description)}</p>
            </div>
        `).join("");
    }

    async function loadMaterials() {
        if (!materialsBody) return;
        const response = await fetch(`/materials/project/${projectId}`, {
            headers: authHeaders(),
        });
        if (!response.ok) {
            materialsBody.innerHTML = `<tr><td colspan="4">Could not load materials.</td></tr>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            materialsBody.innerHTML = `<tr><td colspan="4">No materials recorded yet.</td></tr>`;
            return;
        }
        materialsBody.innerHTML = rows.map((m) => `
            <tr>
                <td>${escapeHtml(m.name)}</td>
                <td>${Number(m.quantity).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.unit)}</td>
                <td>&#8377; ${Number(m.price).toLocaleString("en-IN")}</td>
            </tr>
        `).join("");
    }

    async function loadPayments() {
        if (!paymentsBody) return;
        const response = await fetch(`/admin/payments?project_id=${projectId}`, {
            headers: authHeaders(),
        });
        if (!response.ok) {
            paymentsBody.innerHTML = `<tr><td colspan="3">Could not load payments.</td></tr>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            paymentsBody.innerHTML = `<tr><td colspan="3">No payment requests for this project yet.</td></tr>`;
            return;
        }
        paymentsBody.innerHTML = rows.map((p) => {
            const cls = p.status === "Paid" ? "status-paid" : (p.status === "Rejected" ? "status-rejected" : "status-pending");
            return `
                <tr>
                    <td>${escapeHtml(p.title)}</td>
                    <td>&#8377; ${Number(p.amount).toLocaleString("en-IN")}</td>
                    <td><span class="portal-badge ${cls}">${escapeHtml(p.status)}</span></td>
                </tr>
            `;
        }).join("");
    }

    async function loadPhotos() {
        if (!photosGallery) return;
        const response = await fetch(`/project-images/project/${projectId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
            photosGallery.innerHTML = `<p>Could not load property photos.</p>`;
            return;
        }
        const images = await response.json();
        if (images.length === 0) {
            photosGallery.innerHTML = `<p>No property photos uploaded for this project yet.</p>`;
            return;
        }
        photosGallery.innerHTML = `
            <div class="property-gallery">
                ${images.map((img) => `
                    <div class="property-photo-card">
                        <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="property-photo-link">
                            <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title)}" class="property-photo-img">
                        </a>
                        <div class="property-photo-meta">
                            <strong>${escapeHtml(img.title)}</strong>
                            <small>Uploaded: ${escapeHtml(img.uploaded_at)}</small>
                            <div class="property-photo-actions">
                                <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="portal-quick-link">View Full</a>
                                <button type="button" class="toggle-btn delete-admin-photo-btn" data-id="${img.id}">Delete</button>
                            </div>
                        </div>
                    </div>
                `).join("")}
            </div>
        `;
    }

    stageBody.addEventListener("change", async (event) => {
        const select = event.target.closest(".stage-select");
        if (!select) return;

        stageMessage.textContent = "";
        const response = await fetch(`/admin/stages/${select.dataset.id}`, {
            method: "PATCH",
            headers: authHeaders(),
            body: JSON.stringify({ status: select.value }),
        });

        if (response.ok) {
            stageMessage.style.color = "#247344";
            stageMessage.textContent = "Stage updated and customer notified.";
            const allSelects = Array.from(stageBody.querySelectorAll(".stage-select"));
            updateProgressBar(allSelects.map((el) => ({ status: el.value })));
        } else {
            stageMessage.style.color = "#a83d3d";
            stageMessage.textContent = "Could not update the stage.";
            loadProject();
        }
    });

    if (progressForm) {
        progressForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            progressMessage.textContent = "";

            const response = await fetch("/progress", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    project_id: Number(projectId),
                    title: document.getElementById("up-title").value.trim(),
                    update_date: upDateInput.value,
                    description: document.getElementById("up-description").value.trim(),
                }),
            });

            const data = await response.json();
            if (!response.ok) {
                progressMessage.style.color = "#a83d3d";
                progressMessage.textContent = Array.isArray(data.detail)
                    ? data.detail.map((d) => d.msg).join(", ")
                    : (data.detail || "Could not post update.");
                return;
            }

            progressMessage.style.color = "#247344";
            progressMessage.textContent = "Progress update published and customer notified.";
            progressForm.reset();
            upDateInput.value = new Date().toISOString().split("T")[0];
            loadUpdates();
        });
    }

    if (photoForm) {
        photoForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            photoMessage.textContent = "";
            const fileInput = document.getElementById("ap-photo-file");
            const file = fileInput && fileInput.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append("project_id", projectId);
            formData.append("title", document.getElementById("ap-photo-title").value.trim());
            formData.append("file", file);

            const response = await fetch("/project-images", {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) {
                photoMessage.style.color = "#a83d3d";
                photoMessage.textContent = data.detail || "Could not upload photo.";
                return;
            }
            photoMessage.style.color = "#247344";
            photoMessage.textContent = "Property photo uploaded and customer notified.";
            photoForm.reset();
            loadPhotos();
        });
    }

    if (photosGallery) {
        photosGallery.addEventListener("click", async (event) => {
            const btn = event.target.closest(".delete-admin-photo-btn");
            if (!btn) return;
            btn.disabled = true;
            const response = await fetch(`/project-images/${btn.dataset.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.ok) {
                loadPhotos();
            } else {
                btn.disabled = false;
            }
        });
    }

    loadProject();
    loadUpdates();
    loadMaterials();
    loadPayments();
    loadPhotos();
})();
