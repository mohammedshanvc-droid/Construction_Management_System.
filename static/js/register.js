
document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("registerForm");
    const message = document.getElementById("registerMessage");
    const button = document.getElementById("registerButton");
    const password = document.getElementById("regPassword");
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

        const fullName = document.getElementById("fullName").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const username = document.getElementById("regUsername").value.trim();
        const email = document.getElementById("email").value.trim();
        const passwordValue = password.value;

        button.disabled = true;
        button.innerHTML = "CREATING ACCOUNT...";

        try {
            const response = await fetch("/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    full_name: fullName,
                    phone: phone,
                    username: username,
                    email: email,
                    password: passwordValue
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Registration failed.");
            }

            message.textContent = "Account created successfully. Redirecting to login...";
            message.className = "form-message success";

            form.reset();

            setTimeout(function () {
                window.location.href = "/login";
            }, 1500);

        } catch (error) {
            message.textContent = error.message;
            message.className = "form-message error";

            button.disabled = false;
            button.innerHTML = 'CREATE ACCOUNT <span>↗</span>';
        }
    });

});
