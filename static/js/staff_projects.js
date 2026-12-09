(function () {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/login";
        return;
    }

    const greeting = document.getElementById("greeting");
    const list = document.getElementById("project-list");
    const message = document.getElementById("stage-message");
    const statuses = ["Pending", "In progress", "Completed"];

    // Tab navigation elements
    const navButtons = document.querySelectorAll(".portal-nav-btn[data-panel]");
    const panels = document.querySelectorAll(".portal-panel");
    const notifShortcut = document.getElementById("staff-notif-shortcut");

    // Progress panel elements
    const spProject = document.getElementById("sp-project");
    const spDate = document.getElementById("sp-date");
    const spForm = document.getElementById("staff-progress-form");
    const spMessage = document.getElementById("staff-progress-message");
    const staffUpdatesList = document.getElementById("staff-updates-list");

    // Property photos panel elements
    const sphProject = document.getElementById("sph-project");
    const sphFilterProject = document.getElementById("sph-filter-project");
    const sphForm = document.getElementById("staff-photo-form");
    const sphMessage = document.getElementById("staff-photo-message");
    const staffPhotosGallery = document.getElementById("staff-photos-gallery");

    // Materials panel elements
    const smProject = document.getElementById("sm-project");
    const smForm = document.getElementById("staff-material-form");
    const smMessage = document.getElementById("staff-material-message");
    const staffMaterialsBody = document.getElementById("staff-materials-body");

    // Payments panel elements
    const payProject = document.getElementById("pay-project");
    const payForm = document.getElementById("staff-payment-form");
    const payMessage = document.getElementById("staff-payment-message");
    const staffPaymentsBody = document.getElementById("staff-payments-body");

    if (spDate && !spDate.value) {
        spDate.value = new Date().toISOString().split("T")[0];
    }

    const authHeaders = () => ({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    });

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    function setMessage(el, text, ok) {
        if (!el) return;
        el.style.color = ok ? "#247344" : "#a83d3d";
        el.textContent = text;
    }

    function showPanel(panelId) {
        panels.forEach((p) => p.classList.remove("active"));
        navButtons.forEach((b) => b.classList.remove("active"));

        const targetPanel = document.getElementById(panelId);
        if (targetPanel) targetPanel.classList.add("active");

        const targetBtn = document.querySelector(`.portal-nav-btn[data-panel="${panelId}"]`);
        if (targetBtn) targetBtn.classList.add("active");
    }

    navButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            if (btn.dataset.panel) showPanel(btn.dataset.panel);
        });
    });

    if (notifShortcut) {
        notifShortcut.addEventListener("click", () => {
            showPanel("staff-notifications-panel");
        });
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        window.location.href = "/login";
    });

    async function loadStages(projectId, container) {
        const response = await fetch(`/staff/projects/${projectId}/stages`, { headers: authHeaders() });
        if (!response.ok) {
            container.innerHTML = `<p>Could not load stages (${response.status}).</p>`;
            return;
        }
        const stages = await response.json();
        container.innerHTML = `
            <div class="portal-table-wrap">
                <table class="staff-table">
                    <thead>
                        <tr><th>#</th><th>Stage</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                        ${stages.map((s) => `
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
                            </tr>`).join("")}
                    </tbody>
                </table>
            </div>`;
    }

    function populateProjectSelect(selectEl, projects, emptyLabel) {
        if (!selectEl) return;
        if (projects.length === 0) {
            selectEl.innerHTML = `<option value="">${emptyLabel}</option>`;
            return;
        }
        selectEl.innerHTML = `<option value="">Choose an assigned project</option>` + projects
            .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.customer_name)})</option>`)
            .join("");
    }

    async function loadStaffUpdates() {
        if (!spProject || !staffUpdatesList) return;
        const projectId = spProject.value;
        if (!projectId) {
            staffUpdatesList.innerHTML = `<p>Select a project to view its progress updates.</p>`;
            return;
        }
        const response = await fetch(`/progress/project/${projectId}`, { headers: authHeaders() });
        if (!response.ok) {
            staffUpdatesList.innerHTML = `<p>Could not load updates (${response.status}).</p>`;
            return;
        }
        const updates = await response.json();
        if (updates.length === 0) {
            staffUpdatesList.innerHTML = `<p>No progress updates posted for this project yet.</p>`;
            return;
        }
        staffUpdatesList.innerHTML = updates.map((u) => `
            <div class="timeline-item">
                <strong>${escapeHtml(u.title)}</strong>
                <span class="timeline-date">${escapeHtml(u.update_date)}</span>
                <p>${escapeHtml(u.description)}</p>
            </div>
        `).join("");
    }

    async function loadStaffPhotos() {
        if (!staffPhotosGallery) return;
        const filterId = sphFilterProject ? sphFilterProject.value : "";
        const url = filterId ? `/project-images?project_id=${filterId}` : "/project-images";
        const response = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
            staffPhotosGallery.innerHTML = `<p>Could not load property photos (${response.status}).</p>`;
            return;
        }
        const images = await response.json();
        if (images.length === 0) {
            staffPhotosGallery.innerHTML = `<p>No property photos uploaded for your assigned projects yet.</p>`;
            return;
        }
        staffPhotosGallery.innerHTML = `
            <div class="property-gallery">
                ${images.map((img) => `
                    <div class="property-photo-card">
                        <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="property-photo-link">
                            <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title)}" class="property-photo-img">
                        </a>
                        <div class="property-photo-meta">
                            <strong>${escapeHtml(img.title)}</strong>
                            <small>${escapeHtml(img.project_name)} &middot; ${escapeHtml(img.customer_name)}</small>
                            <small>Uploaded: ${escapeHtml(img.uploaded_at)}</small>
                            <div class="property-photo-actions">
                                <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="portal-quick-link">View Full</a>
                                <button type="button" class="toggle-btn delete-photo-btn" data-id="${img.id}">Delete</button>
                            </div>
                        </div>
                    </div>
                `).join("")}
            </div>
        `;
    }

    async function loadStaffMaterials() {
        if (!smProject || !staffMaterialsBody) return;
        const projectId = smProject.value;
        if (!projectId) {
            staffMaterialsBody.innerHTML = `<tr><td colspan="5">Select a project to view recorded materials.</td></tr>`;
            return;
        }
        const response = await fetch(`/materials/project/${projectId}`, { headers: authHeaders() });
        if (!response.ok) {
            staffMaterialsBody.innerHTML = `<tr><td colspan="5">Could not load materials (${response.status}).</td></tr>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            staffMaterialsBody.innerHTML = `<tr><td colspan="5">No materials recorded for this project yet.</td></tr>`;
            return;
        }
        staffMaterialsBody.innerHTML = rows.map((m) => `
            <tr>
                <td>${escapeHtml(m.name)}</td>
                <td>${Number(m.quantity).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.unit)}</td>
                <td>&#8377; ${Number(m.price).toLocaleString("en-IN")}</td>
                <td>${escapeHtml(m.supplier || "Not specified")}</td>
            </tr>
        `).join("");
    }

    async function loadStaffPayments() {
        if (!staffPaymentsBody) return;
        const response = await fetch("/admin/payments", { headers: authHeaders() });
        if (!response.ok) {
            staffPaymentsBody.innerHTML = `<tr><td colspan="7">Could not load payment requests (${response.status}).</td></tr>`;
            return;
        }
        const payments = await response.json();
        if (payments.length === 0) {
            staffPaymentsBody.innerHTML = `<tr><td colspan="7">No payment requests found for your assigned projects.</td></tr>`;
            return;
        }
        staffPaymentsBody.innerHTML = payments.map((p) => {
            const cls = p.status === "Paid" ? "status-paid" : (p.status === "Rejected" ? "status-rejected" : "status-pending");
            return `
                <tr>
                    <td>#${p.id}</td>
                    <td>${escapeHtml(p.project_name)}</td>
                    <td>${escapeHtml(p.customer_name)}</td>
                    <td>${escapeHtml(p.title)}</td>
                    <td>&#8377; ${Number(p.amount).toLocaleString("en-IN")}</td>
                    <td><span class="portal-badge ${cls}">${escapeHtml(p.status)}</span></td>
                    <td>
                        ${p.status === "Pending" ? `
                            <button type="button" class="payment-action approve-payment" data-id="${p.id}" data-action="approve">Mark Paid</button>
                            <button type="button" class="payment-action reject-payment" data-id="${p.id}" data-action="toggle-reject">Reject</button>
                            <div class="inline-reject-box" id="staff-reject-box-${p.id}" hidden>
                                <input type="text" id="staff-reject-reason-${p.id}" placeholder="Reason for rejection..." maxlength="255">
                                <div style="display:flex; gap:6px;">
                                    <button type="button" class="payment-action reject-payment" data-id="${p.id}" data-action="confirm-reject">Confirm Reject</button>
                                    <button type="button" class="toggle-btn" data-id="${p.id}" data-action="cancel-reject">Cancel</button>
                                </div>
                            </div>
                        ` : escapeHtml(p.rejection_reason || "Verified")}
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function loadProjects() {
        const response = await fetch("/staff/projects", { headers: authHeaders() });
        if (response.status === 401 || response.status === 403) {
            greeting.textContent = "Access denied for your role.";
            list.innerHTML = "";
            return;
        }
        if (!response.ok) {
            greeting.textContent = `Could not load projects (${response.status}).`;
            return;
        }

        const projects = await response.json();
        populateProjectSelect(spProject, projects, "No assigned projects");
        populateProjectSelect(sphProject, projects, "No assigned projects");
        if (sphFilterProject) {
            sphFilterProject.innerHTML = `<option value="">All Assigned Projects</option>` + projects
                .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.customer_name)})</option>`)
                .join("");
        }
        populateProjectSelect(smProject, projects, "No assigned projects");
        populateProjectSelect(payProject, projects, "No assigned projects");

        if (projects.length === 0) {
            greeting.textContent = "No projects are assigned to you yet.";
            list.innerHTML = "";
            return;
        }

        greeting.textContent = `You are assigned to ${projects.length} project(s).`;
        list.innerHTML = projects.map((p) => `
            <section class="card-dash">
                <h3>${escapeHtml(p.name)}</h3>
                <p style="margin-bottom:16px;">${escapeHtml(p.customer_name)} &middot; ${escapeHtml(p.location)} &middot; Project status: ${escapeHtml(p.status)}</p>
                <div class="stage-container" data-project="${p.id}">Loading stages...</div>
            </section>`).join("");

        projects.forEach((p) => {
            const container = list.querySelector(`.stage-container[data-project="${p.id}"]`);
            loadStages(p.id, container);
        });
    }

    list.addEventListener("change", async (event) => {
        const select = event.target.closest(".stage-select");
        if (!select) return;

        const response = await fetch(`/staff/stages/${select.dataset.id}`, {
            method: "PATCH",
            headers: authHeaders(),
            body: JSON.stringify({ status: select.value }),
        });

        if (response.ok) {
            setMessage(message, "Stage updated and customer notified.", true);
        } else {
            setMessage(message, "Could not update the stage.", false);
        }
    });

    if (spProject) spProject.addEventListener("change", loadStaffUpdates);
    if (sphFilterProject) sphFilterProject.addEventListener("change", loadStaffPhotos);
    if (smProject) smProject.addEventListener("change", loadStaffMaterials);

    if (sphForm) {
        sphForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            sphMessage.textContent = "";
            const selectedProject = sphProject.value;
            const fileInput = document.getElementById("sph-file");
            const file = fileInput && fileInput.files[0];

            if (!selectedProject || !file) {
                setMessage(sphMessage, "Please select a project and an image file.", false);
                return;
            }

            const formData = new FormData();
            formData.append("project_id", selectedProject);
            formData.append("title", document.getElementById("sph-title").value.trim());
            formData.append("file", file);

            const submitBtn = sphForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.textContent = "Uploading...";

            try {
                const response = await fetch("/project-images", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` },
                    body: formData,
                });
                const data = await response.json();
                if (!response.ok) {
                    setMessage(sphMessage, data.detail || "Could not upload image.", false);
                    return;
                }
                setMessage(sphMessage, "Property photo uploaded and customer notified.", true);
                sphForm.reset();
                sphProject.value = selectedProject;
                await loadStaffPhotos();
            } catch {
                setMessage(sphMessage, "Could not connect to the server.", false);
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = "Upload Property Photo";
            }
        });
    }

    if (staffPhotosGallery) {
        staffPhotosGallery.addEventListener("click", async (event) => {
            const delBtn = event.target.closest(".delete-photo-btn");
            if (!delBtn) return;
            delBtn.disabled = true;
            const response = await fetch(`/project-images/${delBtn.dataset.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.ok) {
                setMessage(sphMessage, "Property photo deleted.", true);
                loadStaffPhotos();
            } else {
                delBtn.disabled = false;
                setMessage(sphMessage, "Could not delete photo.", false);
            }
        });
    }

    if (spForm) {
        spForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            spMessage.textContent = "";
            const selectedProject = spProject.value;

            const response = await fetch("/progress", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    project_id: Number(selectedProject),
                    title: document.getElementById("sp-title").value.trim(),
                    update_date: spDate.value,
                    description: document.getElementById("sp-description").value.trim(),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMessage(spMessage, Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", ") : data.detail, false);
                return;
            }
            setMessage(spMessage, "Progress update published and customer notified.", true);
            spForm.reset();
            spProject.value = selectedProject;
            spDate.value = new Date().toISOString().split("T")[0];
            loadStaffUpdates();
        });
    }

    if (smForm) {
        smForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            smMessage.textContent = "";
            const selectedProject = smProject.value;

            const response = await fetch("/materials", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    project_id: Number(selectedProject),
                    name: document.getElementById("sm-name").value.trim(),
                    quantity: Number(document.getElementById("sm-quantity").value),
                    unit: document.getElementById("sm-unit").value.trim(),
                    price: Number(document.getElementById("sm-price").value),
                    supplier: document.getElementById("sm-supplier").value.trim() || null,
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMessage(smMessage, Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", ") : data.detail, false);
                return;
            }
            setMessage(smMessage, "Material entry added.", true);
            smForm.reset();
            smProject.value = selectedProject;
            loadStaffMaterials();
        });
    }

    if (payForm) {
        payForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            payMessage.textContent = "";

            const response = await fetch("/admin/payments", {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({
                    project_id: Number(payProject.value),
                    title: document.getElementById("pay-title").value.trim(),
                    amount: Number(document.getElementById("pay-amount").value),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMessage(payMessage, Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", ") : data.detail, false);
                return;
            }
            setMessage(payMessage, "Payment request created and customer notified.", true);
            payForm.reset();
            loadStaffPayments();
        });
    }

    if (staffPaymentsBody) {
        staffPaymentsBody.addEventListener("click", async (event) => {
            const button = event.target.closest("button[data-action]");
            if (!button) return;

            const paymentId = Number(button.dataset.id);
            const action = button.dataset.action;

            if (action === "approve") {
                button.disabled = true;
                const response = await fetch(`/admin/payments/${paymentId}/decision`, {
                    method: "PATCH",
                    headers: authHeaders(),
                    body: JSON.stringify({ status: "Paid" }),
                });
                if (response.ok) {
                    setMessage(payMessage, `Payment #${paymentId} marked as Paid.`, true);
                    loadStaffPayments();
                } else {
                    const data = await response.json();
                    setMessage(payMessage, data.detail || "Could not update payment.", false);
                }
            } else if (action === "toggle-reject") {
                const box = document.getElementById(`staff-reject-box-${paymentId}`);
                if (box) box.hidden = !box.hidden;
            } else if (action === "cancel-reject") {
                const box = document.getElementById(`staff-reject-box-${paymentId}`);
                if (box) box.hidden = true;
            } else if (action === "confirm-reject") {
                const input = document.getElementById(`staff-reject-reason-${paymentId}`);
                const reason = input ? input.value.trim() : "";
                if (!reason) {
                    setMessage(payMessage, "Rejection reason is required.", false);
                    return;
                }
                button.disabled = true;
                const response = await fetch(`/admin/payments/${paymentId}/decision`, {
                    method: "PATCH",
                    headers: authHeaders(),
                    body: JSON.stringify({ status: "Rejected", rejection_reason: reason }),
                });
                if (response.ok) {
                    setMessage(payMessage, `Payment #${paymentId} marked as Rejected.`, true);
                    loadStaffPayments();
                } else {
                    const data = await response.json();
                    setMessage(payMessage, data.detail || "Could not update payment.", false);
                }
            }
        });
    }

    loadProjects();
    loadStaffPayments();
    loadStaffPhotos();
})();
