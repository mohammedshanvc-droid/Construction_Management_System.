(function () {
    const token = localStorage.getItem("token");
    if (!token || localStorage.getItem("role") !== "admin") {
        window.location.href = "/login";
        return;
    }

    const projectSelect = document.getElementById("img_project");
    const filterSelect = document.getElementById("img_filter_project");
    const form = document.getElementById("admin-images-form");
    const message = document.getElementById("admin-images-message");
    const gallery = document.getElementById("admin-images-gallery");

    const params = new URLSearchParams(window.location.search);
    const initialProjectId = params.get("project_id");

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

    function setMessage(text, ok) {
        message.style.color = ok ? "#247344" : "#a83d3d";
        message.textContent = text;
    }

    async function loadProjects() {
        const response = await fetch("/admin/projects", {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
            projectSelect.innerHTML = `<option value="">Could not load projects</option>`;
            return;
        }
        const rows = await response.json();
        if (rows.length === 0) {
            projectSelect.innerHTML = `<option value="">No projects yet</option>`;
            return;
        }
        const options = rows
            .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.customer_name)})</option>`)
            .join("");

        projectSelect.innerHTML = `<option value="">Choose a project</option>` + options;
        filterSelect.innerHTML = `<option value="">All Projects</option>` + options;

        if (initialProjectId) {
            projectSelect.value = initialProjectId;
            filterSelect.value = initialProjectId;
        }
    }

    async function loadImages() {
        const filterId = filterSelect.value;
        const url = filterId ? `/project-images?project_id=${filterId}` : "/project-images";
        const response = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
            gallery.innerHTML = `<p>Could not load images (${response.status}).</p>`;
            return;
        }
        const images = await response.json();
        if (images.length === 0) {
            gallery.innerHTML = `<p>No property images uploaded yet.</p>`;
            return;
        }
        gallery.innerHTML = `
            <div class="property-gallery">
                ${images.map((img) => `
                    <div class="property-photo-card">
                        <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="property-photo-link">
                            <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title)}" class="property-photo-img">
                        </a>
                        <div class="property-photo-meta">
                            <strong>${escapeHtml(img.title)}</strong>
                            <small>${escapeHtml(img.project_name)} &middot; ${escapeHtml(img.customer_name)}</small>
                            <small>Uploaded: ${escapeHtml(img.uploaded_at)} by ${escapeHtml(img.uploaded_by || "team")}</small>
                            <div class="property-photo-actions">
                                <a href="${escapeHtml(img.image_url)}" target="_blank" rel="noopener" class="portal-quick-link">View Full</a>
                                <button type="button" class="toggle-btn delete-image-btn" data-id="${img.id}">Delete</button>
                            </div>
                        </div>
                    </div>
                `).join("")}
            </div>
        `;
    }

    filterSelect.addEventListener("change", loadImages);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        message.textContent = "";

        const selectedProject = projectSelect.value;
        const fileInput = document.getElementById("img_file");
        const file = fileInput && fileInput.files[0];

        if (!selectedProject || !file) {
            setMessage("Please choose a project and image file.", false);
            return;
        }

        const formData = new FormData();
        formData.append("project_id", selectedProject);
        formData.append("title", document.getElementById("img_title").value.trim());
        formData.append("file", file);

        const submitBtn = form.querySelector('button[type="submit"]');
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
                setMessage(data.detail || "Could not upload image.", false);
                return;
            }
            setMessage("Property image uploaded and customer notified.", true);
            form.reset();
            projectSelect.value = selectedProject;
            await loadImages();
        } catch {
            setMessage("Could not connect to the server.", false);
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Upload Image";
        }
    });

    gallery.addEventListener("click", async (event) => {
        const btn = event.target.closest(".delete-image-btn");
        if (!btn) return;
        btn.disabled = true;
        const response = await fetch(`/project-images/${btn.dataset.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
            setMessage("Property image deleted.", true);
            loadImages();
        } else {
            btn.disabled = false;
            setMessage("Could not delete image.", false);
        }
    });

    loadProjects().then(loadImages);
})();
