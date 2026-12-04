const token = localStorage.getItem("token");
const role = localStorage.getItem("role");
const greeting = document.getElementById("greeting");
const pageRole = document.body.dataset.role;

if (!token) {
    window.location.href = "/login";
}

document.getElementById("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    window.location.href = "/login";
});

fetch(pageRole === "admin" ? "/admin/dashboard" : "/customer/dashboard-data", {
    headers: { Authorization: `Bearer ${token}` },
})
    .then((response) => {
        if (response.status === 403 || response.status === 401) {
            greeting.textContent = "Access denied for your role.";
            return null;
        }
        return response.json();
    })
    .then((data) => {
        if (data) greeting.textContent = data.message;
    });