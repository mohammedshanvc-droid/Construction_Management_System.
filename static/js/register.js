const form = document.getElementById("register-form");
const message = document.getElementById("message");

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

    const response = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: document.getElementById("username").value,
            email: document.getElementById("email").value,
            password: document.getElementById("password").value,
            full_name: document.getElementById("full_name").value,
            phone: document.getElementById("phone").value,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        // Validation errors (422) return a list; other errors return a text message
        const text = Array.isArray(data.detail)
            ? data.detail.map((d) => d.msg).join(", ")
            : data.detail;
        showError(text);
        return;
    }

    showSuccess("Account created. Redirecting to login...");
    setTimeout(() => { window.location.href = "/login"; }, 1500);
});