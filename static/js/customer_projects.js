
(function () {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/login";
        return;
    }

    const greeting = document.getElementById("greeting");
    const area = document.getElementById("project-area");

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function statusColor(status) {
        if (status === "Completed") return "#15803d";
        if (status === "In progress") return "#b8900f";
        return "#64748b";
    }

    function renderStages(p) {
        const stageRows = p.stages.map((s) => `
            <tr>
                <td>${s.stage_no}</td>
                <td>${escapeHtml(s.name)}</td>
                <td style="color:${statusColor(s.status)}; font-weight:600">
                    ${escapeHtml(s.status)}
                </td>
            </tr>
        `).join("");

        return `
            <div class="card-dash">
                <h3>Construction stages</h3>
                <table class="staff-table">
                    <thead>
                        <tr><th>#</th><th>Stage</th><th>Status</th></tr>
                    </thead>
                    <tbody>${stageRows}</tbody>
                </table>
            </div>
        `;
    }

    function renderUpdates(updates) {
        if (updates.length === 0) {
            return `<p>No progress updates yet.</p>`;
        }

        return updates.map((u) => `
            <div style="border-left:3px solid #e9c46a; padding:10px 14px; margin-bottom:14px; background:#fbfcfb; border-radius:0 6px 6px 0;">
                <strong style="color:#142d25">${escapeHtml(u.title)}</strong>
                <span style="color:#758078; font-size:13px; margin-left:8px">
                    ${escapeHtml(u.update_date)}
                </span>
                <p style="margin:6px 0 0; color:#26372f">
                    ${escapeHtml(u.description)}
                </p>
            </div>
        `).join("");
    }

    function renderMaterials(materials) {
        if (materials.length === 0) {
            return `<p>No materials have been added to this project yet.</p>`;
        }

        const rows = materials.map((m) => `
            <tr>
                <td>${escapeHtml(m.name)}</td>
                <td>${Number(m.quantity).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.unit)}</td>
                <td>₹ ${Number(m.price).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.supplier || "Not specified")}</td>
            </tr>
        `).join("");

        return `
            <div style="overflow-x:auto">
                <table class="staff-table">
                    <thead>
                        <tr>
                            <th>Material</th>
                            <th>Quantity</th>
                            <th>Unit</th>
                            <th>Price</th>
                            <th>Supplier</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    }

    async function loadUpdates(projectId, container) {
        try {
            const response = await fetch(`/progress/project/${projectId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                container.innerHTML = `<p>Could not load progress updates (${response.status}).</p>`;
                return;
            }

            const updates = await response.json();
            container.innerHTML = renderUpdates(updates);
        } catch {
            container.innerHTML = `<p>Could not connect to the server.</p>`;
        }
    }

    async function loadMaterials(projectId, container) {
        try {
            const response = await fetch(`/materials/project/${projectId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                container.innerHTML = `<p>Could not load materials (${response.status}).</p>`;
                return;
            }

            const materials = await response.json();
            container.innerHTML = renderMaterials(materials);
        } catch {
            container.innerHTML = `<p>Could not connect to the server.</p>`;
        }
    }

    function renderProjectImages(images) {
        if (images.length === 0) {
            return `<p>No house or property photos have been uploaded yet.</p>`;
        }

        return `
            <div class="property-gallery">
                ${images.map((img) => `
                    <div class="property-photo-card">
                        <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="property-photo-link">
                            <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title)}" class="property-photo-img">
                        </a>
                        <div class="property-photo-meta">
                            <strong>${escapeHtml(img.title)}</strong>
                            <small>Uploaded: ${escapeHtml(img.uploaded_at)}</small>
                        </div>
                    </div>
                `).join("")}
            </div>
        `;
    }

    async function loadProjectImages(projectId, container) {
        try {
            const response = await fetch(`/project-images/project/${projectId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                container.innerHTML = `<p>Could not load property photos (${response.status}).</p>`;
                return;
            }

            const images = await response.json();
            container.innerHTML = renderProjectImages(images);
        } catch {
            container.innerHTML = `<p>Could not connect to the server.</p>`;
        }
    }

    function renderProject(p) {
        return `
            <div class="card-dash" style="margin-bottom:24px">
                <h3>${escapeHtml(p.name)}</h3>
                <p>
                    ${escapeHtml(p.location)}
                    &middot; Project status: ${escapeHtml(p.status)}
                    &middot; Budget ₹ ${Number(p.budget).toLocaleString("en-IN")}
                </p>

                <p style="margin-top:18px; font-size:14px; color:#334155">
                    Overall progress: <strong>${p.progress_percent}%</strong>
                </p>

                <div class="progress-track">
                    <div class="progress-fill" style="width:${p.progress_percent}%"></div>
                </div>
            </div>

            <div class="card-dash" style="margin-bottom:24px">
                <h3>Progress updates</h3>
                <div class="updates-container" data-project="${p.id}">
                    Loading updates...
                </div>
            </div>

            ${renderStages(p)}

            <div class="card-dash" id="materials" style="margin-top:24px">
                <h3>Materials used</h3>
                <div class="materials-container" data-project="${p.id}">
                    Loading materials...
                </div>
            </div>

            <div class="card-dash" style="margin-top:24px">
                <h3>House &amp; Property Photos</h3>
                <div class="photos-container" data-project="${p.id}">
                    Loading photos...
                </div>
            </div>
        `;
    }

    async function loadProject() {
        try {
            const response = await fetch("/customer/projects", {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401 || response.status === 403) {
                greeting.textContent = "Access denied for your role.";
                return;
            }

            if (!response.ok) {
                greeting.textContent = `Could not load your project (${response.status}).`;
                return;
            }

            const projects = await response.json();

            if (projects.length === 0) {
                greeting.textContent =
                    "You have no project yet. Our team will add it once your enquiry is confirmed.";
                area.innerHTML = "";
                return;
            }

            greeting.textContent = projects.length === 1
                ? "Here is the progress of your house."
                : `You have ${projects.length} projects.`;

            area.innerHTML = projects.map(renderProject).join("");

            area.querySelectorAll(".updates-container").forEach((container) => {
                loadUpdates(container.dataset.project, container);
            });

            area.querySelectorAll(".materials-container").forEach((container) => {
                loadMaterials(container.dataset.project, container);
            });

            area.querySelectorAll(".photos-container").forEach((container) => {
                loadProjectImages(container.dataset.project, container);
            });
        } catch {
            greeting.textContent = "Could not connect to the server.";
        }
    }

    loadProject();
})();
