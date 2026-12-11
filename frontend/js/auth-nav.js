document.addEventListener("DOMContentLoaded", async function () {
    const authNav = document.getElementById("authNav");

    if (!authNav) return;

    const token = localStorage.getItem("token");
    const profileLink = document.querySelector('nav a[href="profile.html"]');

    function showRoleLink(role) {
        if (!profileLink) return;
        const isAdmin = role === "admin";
        profileLink.href = isAdmin ? "admin.html" : "profile.html";
        profileLink.textContent = isAdmin ? "Admin Dashboard" : "My Profile";
        profileLink.classList.toggle("admin-dashboard-nav-link", isAdmin);
    }

    function showLoggedOut() {
        showRoleLink(null);
        authNav.replaceChildren();

        const login = document.createElement("a");
        login.href = "login.html";
        login.textContent = "Login";

        const register = document.createElement("a");
        register.href = "register.html";
        register.textContent = "Register";

        authNav.append(login, register);
    }

    function showLoggedIn(name, role = null) {
        showRoleLink(role);
        authNav.replaceChildren();

        const account = document.createElement("span");
        account.textContent = name;
        account.className = "account-name";

        const logout = document.createElement("button");
        logout.type = "button";
        logout.textContent = "Logout";
        logout.className = "logout-btn";

        logout.addEventListener("click", function () {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "index.html";
        });

        authNav.append(account, logout);
    }

    if (!token) {
        showLoggedOut();
        return;
    }

    try {
        const response = await fetch(
            "http://localhost:5000/api/auth/profile",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            showLoggedOut();
            return;
        }

        if (!response.ok) {
            throw new Error("Could not load account");
        }

        const data = await response.json();
        showLoggedIn(data.user.fullName, data.user.role);

    } catch (error) {
        console.error("Authentication error:", error);
        showLoggedIn("My Account");
    }
});
