
document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("loginForm");
    const message = document.getElementById("loginMessage");
    const button = document.getElementById("loginButton");
    const password = document.getElementById("password");
    const toggle = document.getElementById("togglePassword");

    toggle.addEventListener("click", function () {
        const visible = password.type === "text";

        password.type = visible ? "password" : "text";
        toggle.textContent = visible ? "SHOW" : "HIDE";
    });

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        message.className = "form-message";
        message.textContent = "";

        const username = document.getElementById("username").value.trim();
        const passwordValue = password.value;

        button.disabled = true;
        button.innerHTML = "SIGNING IN...";

        try {
            const response = await fetch("/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: username,
                    password: passwordValue
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Login failed. Please try again.");
            }

            if (!data.access_token || !data.role) {
                throw new Error("Invalid login response.");
            }

            localStorage.removeItem("token");
            localStorage.removeItem("role");
            localStorage.removeItem("customer_name");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("role");
            sessionStorage.removeItem("customer_name");

            const storage = document.getElementById("rememberMe").checked
                ? localStorage
                : sessionStorage;

            storage.setItem("token", data.access_token);
            storage.setItem("role", data.role);

            if (data.role === "customer") {
                storage.setItem("customer_name", username);
            }

            message.textContent = "Login successful. Redirecting...";
            message.className = "form-message success";

            const destinations = {
                admin: "/admin/dashboard-page",
                staff: "/staff/dashboard",
                customer: "/customer/dashboard"
            };

            const destination = destinations[data.role];

            if (!destination) {
                throw new Error("Unknown account role.");
            }

            window.location.href = destination;

        } catch (error) {
            message.textContent = error.message;
            message.className = "form-message error";

            button.disabled = false;
            button.innerHTML = 'SIGN IN <span>↗</span>';
        }
    });

});
