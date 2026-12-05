const form = document.getElementById("login-form");
const message = document.getElementById("message");
const expectedRole = form.dataset.expected;

const roleNames = { admin: "an admin", staff: "a staff", customer: "a customer" };
const dashboards = {
    admin: "/admin/dashboard-page",
    staff: "/staff/dashboard",
    customer: "/customer/dashboard",
};

function showError(text) {
    message.className = "error";
    message.textContent = text;
}

function showSuccess(text) {
    message.className = "success";
    message.textContent = text;
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";

    const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: document.getElementById("username").value,
            password: document.getElementById("password").value,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        showError(data.detail);
        return;
    }

    if (expectedRole !== "any" && data.role !== expectedRole) {
        showError(`This account is not ${roleNames[expectedRole]} account. Use the correct login page.`);
        return;
    }

    localStorage.setItem("token", data.access_token);
    localStorage.setItem("role", data.role);
    showSuccess("Login successful. Redirecting...");

    setTimeout(() => { window.location.href = dashboards[data.role]; }, 800);
});