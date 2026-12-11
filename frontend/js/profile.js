const API_URL = "http://localhost:5000/api";

// =====================================
// LOAD USER PROFILE
// =====================================

async function loadProfile() {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const headers = {
        "Authorization": `Bearer ${token}`
    };

    try {
        // Get user profile
        const profileResponse = await fetch(
            `${API_URL}/auth/profile`,
            { headers }
        );

        const profileData = await profileResponse.json();

        if (!profileResponse.ok) {
        const error = new Error(
        profileData.message || "Failed to load profile"
    );
    error.status = profileResponse.status;
    throw error;
}

        document.getElementById("profileName").textContent =
            profileData.user.fullName;

        document.getElementById("profileEmail").textContent =
            profileData.user.email;

        document.getElementById("profileID").textContent =
            profileData.user.studentId;

        const interestChoices = document.getElementById("interestChoices");
        const interestCategories = ["Technology", "Sports", "Art", "Business", "Culture", "Science"];
        if (interestChoices) {
            interestCategories.forEach(category => {
                const label = document.createElement("label");
                const input = document.createElement("input"); input.type = "checkbox"; input.value = category; input.checked = (profileData.user.interests || []).includes(category);
                label.append(input, document.createTextNode(category)); interestChoices.appendChild(label);
            });
            document.getElementById("saveInterests").addEventListener("click", async () => {
                const interests = [...interestChoices.querySelectorAll("input:checked")].map(input => input.value);
                const response = await fetch(`${API_URL}/auth/interests`, { method: "PUT", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ interests }) });
                document.getElementById("interestMessage").textContent = response.ok ? "Interests saved. Recommendations are updated." : "Could not save interests.";
            });
        }

        const favoritesResponse = await fetch(`${API_URL}/favorites`, { headers });
        const favorites = favoritesResponse.ok ? await favoritesResponse.json() : [];
        const favoritesContainer = document.getElementById("favoritesContainer");
        if (favoritesContainer) {
            favoritesContainer.replaceChildren();
            if (!favorites.length) favoritesContainer.textContent = "No favorite events saved yet.";
            favorites.forEach(event => { const card = document.createElement("div"); card.className = "booking-item"; const title = document.createElement("h3"); title.textContent = event.title; const date = document.createElement("p"); date.textContent = new Date(event.date).toLocaleDateString(); const remove = document.createElement("button"); remove.textContent = "Remove"; remove.addEventListener("click", async () => { await fetch(`${API_URL}/favorites/${event._id}`, { method: "PUT", headers }); location.reload(); }); card.append(title, date, remove); favoritesContainer.appendChild(card); });
        }

        // Get user's bookings
        await loadBookings(headers);

    } catch (error) {
        console.error("Profile Error:", error);

        showFriendlyMessage("We couldn't load your profile. Please try again.", "error");

        // Clear login data only if the token is invalid
        if (error.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "login.html";
        }
    }
}


// =====================================
// LOAD MY BOOKINGS
// =====================================

async function loadBookings(headers) {
    const container = document.getElementById("bookingsContainer");

    const response = await fetch(
        `${API_URL}/bookings/my`,
        { headers }
    );

    const bookings = await response.json();

    if (!response.ok) {
    const error = new Error(
        bookings.message || "Failed to load bookings"
    );
    error.status = response.status;
    throw error;
}

    container.replaceChildren();

    if (bookings.length === 0) {
        const empty = document.createElement("div");
        empty.className = "booking-empty";

        const icon = document.createElement("span");
        icon.textContent = "📅";

        const title = document.createElement("h3");
        title.textContent = "No Bookings Yet";

        const message = document.createElement("p");
        message.textContent = "You haven't booked any events yet.";

        const link = document.createElement("a");
        link.href = "events.html";
        link.textContent = "Explore Events";

        empty.append(icon, title, message, link);
        container.appendChild(empty);

        return;
    }

    // Display bookings
    bookings.forEach(booking => {
        const card = document.createElement("div");
        card.className = "booking-item";

        const title = document.createElement("h3");
        title.textContent = booking.event;

        const date = document.createElement("p");
        date.textContent = "Booked on: " +
            new Date(booking.createdAt).toLocaleDateString();

        const bookingId = document.createElement("p");
        bookingId.textContent = `Booking ID: ${booking.bookingCode || booking._id}`;

        card.append(title, date, bookingId);
        container.appendChild(card);
    });
}


// =====================================
// START PROFILE
// =====================================

loadProfile();

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "login.html";
    });
}
