const form = document.getElementById("login-form");
const message = document.getElementById("message");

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

    if (!response.ok) {
        const data = await response.json();
        message.textContent = data.detail;
        return;
    }

    const data = await response.json();
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("role", data.role);
    message.textContent = `Logged in as ${data.role}. Token saved.`;
});