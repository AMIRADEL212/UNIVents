document.addEventListener("DOMContentLoaded", async function () {

    const API_URL = "http://localhost:5000/api";

    // Get selected event
    const selectedEvent = localStorage.getItem("selectedEvent");

    const eventTitle = document.getElementById("event-title");

    if (!selectedEvent) {
        eventTitle.textContent = "Event Not Found";
        return;
    }

    try {
        // Get all events from MongoDB
        const response = await fetch(`${API_URL}/events`);
        const events = await response.json();

        if (!response.ok) {
            throw new Error("Failed to load events");
        }

        // Find the selected event by title
        const event = events.find(item =>
            item.title === selectedEvent
        );

        if (!event) {
            eventTitle.textContent = "Event Not Found";
            return;
        }

        // Display event information
        eventTitle.textContent = event.title;

        document.getElementById("event-name").textContent =
            event.title;

        document.getElementById("event-date").textContent =
            "Date: " + new Date(event.date).toLocaleDateString();

        document.getElementById("event-location").textContent =
            "Location: " + event.location;

        document.getElementById("event-category").textContent =
            "Category: " + event.category;

        document.getElementById("event-club").textContent =
            event.clubId?.name ? `Club: ${event.clubId.name}` : "Club: To be announced";

        const eventImage = document.getElementById("event-image");

        if (event.image) {
            eventImage.src = event.image;
            eventImage.alt = event.title;
            eventImage.style.display = "block";
        } else {
            eventImage.style.display = "none";
        }

        // Book Now button
        const bookButton = document.getElementById("book-now");
        const savedUser = JSON.parse(localStorage.getItem("user") || "null");
        if (savedUser?.role === "admin") {
            bookButton.disabled = true;
            bookButton.textContent = "Admin accounts cannot book";
        }
        bookButton.addEventListener("click", function () {
            if (savedUser?.role === "admin") {
                showFriendlyMessage("Admin accounts can manage workshops and view analytics, but cannot book them.");
                return;
            }

            const token = localStorage.getItem("token");

            if (!token) {
                showFriendlyMessage("Please log in to book this workshop.");
                window.location.href = "login.html";
                return;
            }

            localStorage.setItem("selectedEvent", event.title);

            window.location.href = "booking.html";
        });

        const token = localStorage.getItem("token");
        const favoriteButton = document.getElementById("favoriteButton");
        if (favoriteButton && token) {
            const favoriteResponse = await fetch(`${API_URL}/favorites`, { headers: { Authorization: `Bearer ${token}` } });
            const favorites = favoriteResponse.ok ? await favoriteResponse.json() : [];
            let saved = favorites.some(item => item._id === event._id);
            const paintFavorite = () => { favoriteButton.textContent = saved ? "♥ Saved to Favorites" : "♡ Save to Favorites"; };
            paintFavorite();
            favoriteButton.addEventListener("click", async () => {
                const response = await fetch(`${API_URL}/favorites/${event._id}`, { method: "PUT", headers: { Authorization: `Bearer ${token}` } });
                if (!response.ok) { showFriendlyMessage("We couldn't update your favorites. Please try again.", "error"); return; }
                saved = (await response.json()).favorited; paintFavorite();
            });
        } else if (favoriteButton) favoriteButton.addEventListener("click", () => showFriendlyMessage("Log in to save this event to your favorites."));

        const reviewForm = document.getElementById("reviewForm");
        const reviewsContainer = document.getElementById("reviewsContainer");
        const loadReviews = async () => {
            const response = await fetch(`${API_URL}/events/${event._id}/reviews`);
            const reviews = await response.json(); reviewsContainer.replaceChildren();
            if (!reviews.length) { reviewsContainer.textContent = "No reviews yet."; return; }
            reviews.forEach(review => { const article = document.createElement("article"); article.className = "review-card"; const author = document.createElement("strong"); author.textContent = review.userId?.fullName || "Student"; const rating = document.createElement("p"); rating.textContent = `${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}`; const comment = document.createElement("p"); comment.textContent = review.comment || "No comment"; article.append(author, rating, comment); reviewsContainer.appendChild(article); });
        };
        if (reviewForm) {
            if (!token) reviewForm.innerHTML = '<p>Log in to leave a review after the event.</p>';
            else reviewForm.addEventListener("submit", async submitEvent => {
                submitEvent.preventDefault();
                const response = await fetch(`${API_URL}/events/${event._id}/reviews`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ rating: Number(document.getElementById("reviewRating").value), comment: document.getElementById("reviewComment").value.trim() }) });
                const result = await response.json(); if (!response.ok) { showFriendlyMessage(result.message || "We couldn't submit your review.", "error"); return; }
                reviewForm.reset(); await loadReviews(); showFriendlyMessage("Thanks for sharing your feedback!");
            });
            await loadReviews();
        }

    } catch (error) {
        console.error("Event Details Error:", error);
        eventTitle.textContent = "Unable to Load Event";
    }

});
