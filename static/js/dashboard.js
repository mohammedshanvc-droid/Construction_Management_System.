const token = localStorage.getItem("token");
const pageRole = document.body.dataset.role;
const greeting = document.getElementById("greeting");

const dataEndpoints = {
    admin: "/admin/dashboard",
    staff: "/staff/dashboard-data",
    customer: "/customer/dashboard-data",
};

document.getElementById("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    window.location.href = "/login";
});

if (!token) {
    window.location.href = "/login";
} else {
    fetch(dataEndpoints[pageRole], {
        headers: { Authorization: `Bearer ${token}` },
    })
        .then((response) => {
            if (response.status === 401 || response.status === 403) {
                greeting.textContent = "Access denied for your role.";
                return null;
            }
            return response.json();
        })
        .then((data) => {
            if (data) greeting.textContent = data.message;
        });
}