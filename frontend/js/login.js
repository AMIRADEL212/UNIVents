const loginForm = document.getElementById("loginForm");

const toast = document.getElementById("toast");
const toastIcon = document.getElementById("toastIcon");
const toastMessage = document.getElementById("toastMessage");
const toastClose = document.getElementById("toastClose");

let toastTimer;

function showToast(message, type = "success") {
    clearTimeout(toastTimer);

    toast.classList.remove("error");
    toast.classList.add("show");

    if (type === "error") {
        toast.classList.add("error");
        toastIcon.textContent = "✕";
    } else {
        toastIcon.textContent = "✓";
    }

    toastMessage.textContent = message;

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

toastClose.addEventListener("click", () => {
    clearTimeout(toastTimer);
    toast.classList.remove("show");
});

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const button = loginForm.querySelector("button[type='submit']");

    button.disabled = true;
    button.textContent = "Logging in...";

    try {
        const response = await fetch("http://localhost:5000/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed");
        }

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        showToast("Welcome back, " + data.user.fullName + "!");

        setTimeout(() => {
            if (data.user.role === "admin") {
                window.location.href = "admin.html";
            } else {
                window.location.href = "profile.html";
            }
        }, 1200);

    } catch (error) {
        showToast(error.message || "Cannot connect to server.", "error");

    } finally {
        button.disabled = false;
        button.textContent = "Login";
    }
});