const registerForm = document.getElementById("registerForm");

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

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const studentId = document.getElementById("studentId").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    // Check passwords
    if (password !== confirmPassword) {
        showToast("Passwords do not match!", "error");
        return;
    }

    if (password.length < 6) {
        showToast("Password must be at least 6 characters!", "error");
        return;
    }

    const button = registerForm.querySelector("button[type='submit']");

    button.disabled = true;
    button.textContent = "Creating Account...";

    try {
        const response = await fetch("http://localhost:5000/api/auth/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                fullName,
                email,
                studentId,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Registration failed");
        }

        showToast("Account created successfully!");

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

    } catch (error) {
        showToast(
            error.message || "Cannot connect to server. Please try again.",
            "error"
        );

    } finally {
        button.disabled = false;
        button.textContent = "Create Account";
    }
});