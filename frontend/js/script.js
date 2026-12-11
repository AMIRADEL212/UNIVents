document.addEventListener("DOMContentLoaded", async function () {

    const API_URL = "http://localhost:5000/api";

    // =====================================
    // LOAD EVENTS FROM DATABASE
    // =====================================

    const eventsContainer = document.getElementById("eventsContainer");
    const eventSelect = document.getElementById("event");
    let favoriteIds = new Set();
    const token = localStorage.getItem("token");

    if (token && eventsContainer) {
        try {
            const response = await fetch(`${API_URL}/favorites`, { headers: { Authorization: `Bearer ${token}` } });
            if (response.ok) favoriteIds = new Set((await response.json()).map(item => item._id));
        } catch (error) { console.error("Favorites error:", error); }
    }

    function makeEventCard(event) {
        const card = document.createElement("div"); card.className = "event-card";
        if (event.image) { const image = document.createElement("img"); image.src = event.image; image.alt = event.title; card.appendChild(image); }
        const title = document.createElement("h3"); title.textContent = event.title;
        const date = document.createElement("p"); date.textContent = `Date: ${new Date(event.date).toLocaleDateString()}`;
        const location = document.createElement("p"); location.textContent = `Location: ${event.location}`;
        const category = document.createElement("p"); category.textContent = `Category: ${event.category}`;
        const club = document.createElement("p"); club.textContent = `Club: ${event.clubId?.name || "To be announced"}`;
        const button = document.createElement("button"); button.textContent = "View Details";
        button.addEventListener("click", () => { localStorage.setItem("selectedEvent", event.title); window.location.href = "event-details.html"; });
        const favorite = document.createElement("button"); favorite.type = "button"; favorite.className = "favorite-card-btn";
        favorite.textContent = favoriteIds.has(event._id) ? "♥ Saved" : "♡ Save";
        favorite.addEventListener("click", async () => {
            if (!token) { showFriendlyMessage("Log in to save this event to your favorites.", "info"); return; }
            const response = await fetch(`${API_URL}/favorites/${event._id}`, { method: "PUT", headers: { Authorization: `Bearer ${token}` } });
            if (!response.ok) { showFriendlyMessage("We couldn't update your favorites. Please try again.", "error"); return; }
            if (favoriteIds.has(event._id)) favoriteIds.delete(event._id); else favoriteIds.add(event._id);
            favorite.textContent = favoriteIds.has(event._id) ? "♥ Saved" : "♡ Save";
        });
        card.append(title, date, location, category, club, button, favorite); return card;
    }

    let events = [];

    if (eventsContainer || eventSelect) {
        try {
            const response = await fetch(`${API_URL}/events`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to load events");
            }

            events = data;

            // Display events on Events page
            if (eventsContainer) {
                eventsContainer.replaceChildren();

                if (events.length === 0) {
                    eventsContainer.textContent = "No events available.";
                }

                events.forEach(event => eventsContainer.appendChild(makeEventCard(event)));
            }

            // Populate booking dropdown
            if (eventSelect) {
                eventSelect.replaceChildren();

                const defaultOption = document.createElement("option");
                defaultOption.value = "";
                defaultOption.textContent = "Choose an event";

                eventSelect.appendChild(defaultOption);

                events.forEach(event => {
                    const option = document.createElement("option");

                    option.value = event.title;
                    option.textContent = event.title;

                    eventSelect.appendChild(option);
                });
            }

        } catch (error) {
            console.error("Events Error:", error);

            if (eventsContainer) {
                eventsContainer.textContent = "Unable to load events.";
            }

            if (eventSelect) {
                eventSelect.replaceChildren();

                const option = document.createElement("option");
                option.value = "";
                option.textContent = "Unable to load events";

                eventSelect.appendChild(option);
                eventSelect.disabled = true;
            }
        }
    }

    // =====================================
    // BOOKING PAGE
    // =====================================

    const bookingForm = document.getElementById("bookingForm");

    if (bookingForm) {

        const token = localStorage.getItem("token");

        if (!token) {
            document.getElementById("bookingFeedback").textContent = "Please log in to reserve a place at this workshop.";
            bookingForm.hidden = true;
            return;
        }

        const successPopup = document.getElementById("successPopup");
        const closePopup = document.getElementById("closePopup");

        if (closePopup && successPopup) {
            closePopup.addEventListener("click", function () {
                successPopup.classList.remove("show");
            });
        }

        // Load logged-in user's information
        try {

            const profileResponse = await fetch(
                `${API_URL}/auth/profile`,
                {
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                }
            );

            const profileData = await profileResponse.json();

            if (!profileResponse.ok) {
                throw new Error(profileData.message || "Unable to load profile");
            }

            document.getElementById("name").value =
                profileData.user.fullName;

            document.getElementById("email").value =
                profileData.user.email;

            document.getElementById("studentId").value =
                profileData.user.studentId;

            if (profileData.user.role === "admin") {
                bookingForm.hidden = true;
                document.getElementById("bookingFeedback").textContent = "Admin accounts can manage workshops and view analytics, but cannot book them.";
                return;
            }

            // Select previously chosen event
            let selectedEvent = localStorage.getItem("selectedEvent");

            if (selectedEvent) {
                // Support old saved JSON event objects
                try {
                    const parsedEvent = JSON.parse(selectedEvent);

                    if (parsedEvent && typeof parsedEvent === "object") {
                        selectedEvent = parsedEvent.title || "";
                    }
                } catch (error) {
                    // The saved value is already a plain event title
                }

                const eventExists = events.some(
                    event => event.title === selectedEvent
                );

                if (eventExists) {
                    eventSelect.value = selectedEvent;
                }
            }

        } catch (error) {

            document.getElementById("bookingFeedback").textContent = "We couldn't verify your account. Please log in again.";
            if (error.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
            }
            return;
        }

        // =====================================
        // SUBMIT BOOKING
        // =====================================

        bookingForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const selectedEvent = eventSelect.value;

            if (!selectedEvent) {
                showFriendlyMessage("Choose a workshop before confirming your booking.", "error");
                return;
            }

            const button = bookingForm.querySelector(
                "button[type='submit']"
            );

            button.disabled = true;
            button.textContent = "Booking...";

            try {

                const response = await fetch(
                    `${API_URL}/bookings`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            event: selectedEvent
                        })
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || "Booking failed");
                }

                // Display confirmation
                document.getElementById("confirmName").textContent =
                    result.booking.name;

                document.getElementById("confirmEmail").textContent =
                    result.booking.email;

                document.getElementById("confirmId").textContent =
                    result.booking.studentId;

                document.getElementById("confirmEvent").textContent =
                    result.booking.event;
                document.getElementById("confirmBookingId").textContent =
                    result.booking.bookingCode || result.booking._id;

                successPopup.classList.add("show");

                localStorage.removeItem("selectedEvent");

            } catch (error) {

                const feedback = document.getElementById("bookingFeedback");
                feedback.textContent = error.message || "We couldn't complete your booking. Please try again.";
                feedback.classList.add("form-feedback-error");

            } finally {

                button.disabled = false;
                button.textContent = "Confirm Booking";

            }

        });
    }

    // Calendar view uses the events already loaded from the database.
    const calendarToggle = document.getElementById("calendarToggle");
    const calendar = document.getElementById("calendarContainer");
    const monthInput = document.getElementById("calendarMonth");
    if (calendarToggle && calendar && monthInput) {
        const now = new Date(); monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        const renderCalendar = () => {
            const [year, month] = monthInput.value.split("-").map(Number);
            calendar.replaceChildren();
            const days = new Date(year, month, 0).getDate();
            const first = new Date(year, month - 1, 1).getDay();
            ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(day => { const cell = document.createElement("strong"); cell.textContent = day; calendar.appendChild(cell); });
            for (let i = 0; i < first; i++) calendar.appendChild(document.createElement("span"));
            for (let day = 1; day <= days; day++) {
                const cell = document.createElement("div"); cell.className = "calendar-day";
                const label = document.createElement("strong"); label.textContent = day; cell.appendChild(label);
                events.filter(event => { const date = new Date(event.date); return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day; }).forEach(event => { const link = document.createElement("button"); link.type = "button"; link.textContent = event.title; link.addEventListener("click", () => { localStorage.setItem("selectedEvent", event.title); location.href = "event-details.html"; }); cell.appendChild(link); });
                calendar.appendChild(cell);
            }
        };
        calendarToggle.addEventListener("click", () => { calendar.hidden = !calendar.hidden; if (!calendar.hidden) renderCalendar(); }); monthInput.addEventListener("change", renderCalendar);
    }

    const announcements = document.getElementById("announcementsContainer");
    if (announcements) fetch(`${API_URL}/announcements`).then(response => response.json()).then(items => {
        announcements.replaceChildren();
        if (!items.length) { announcements.textContent = "No announcements yet."; return; }
        items.forEach(item => { const article = document.createElement("article"); article.className = "announcement-card"; const heading = document.createElement("h3"); heading.textContent = item.eventId?.title || "Event announcement"; const message = document.createElement("p"); message.textContent = item.message; const date = document.createElement("small"); date.textContent = new Date(item.createdAt).toLocaleString(); article.append(heading, message, date); announcements.appendChild(article); });
    }).catch(() => { announcements.textContent = "Unable to load announcements."; });

    const recommendationSection = document.getElementById("recommendationsSection");
    if (token && recommendationSection) fetch(`${API_URL}/events/recommended`, { headers: { Authorization: `Bearer ${token}` } }).then(response => response.ok ? response.json() : []).then(items => {
        const container = document.getElementById("recommendedEvents"); if (!items.length) return;
        recommendationSection.hidden = false; items.slice(0, 6).forEach(event => container.appendChild(makeEventCard(event)));
    }).catch(error => console.error("Recommendations error:", error));

    const clubsContainer = document.getElementById("clubsContainer");
    if (clubsContainer) fetch(`${API_URL}/clubs`).then(response => response.json()).then(clubs => {
        clubsContainer.replaceChildren();
        clubs.forEach(club => {
            const card = document.createElement("article");
            card.className = "event-card club-card";
            if (club.image) { const image = document.createElement("img"); image.src = club.image; image.alt = club.name; card.appendChild(image); }
            const title = document.createElement("h3"); title.textContent = club.name;
            const description = document.createElement("p"); description.textContent = club.description;
            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className = "booking-btn";
            viewButton.textContent = "View upcoming events";
            const eventList = document.createElement("div");
            eventList.className = "club-event-list";
            eventList.hidden = true;
            viewButton.addEventListener("click", () => {
                const opening = eventList.hidden;
                eventList.hidden = !opening;
                viewButton.textContent = opening ? "Hide upcoming events" : "View upcoming events";
                if (!opening || eventList.childElementCount) return;
                if (!club.events?.length) {
                    const emptyMessage = document.createElement("p");
                    emptyMessage.className = "club-no-events";
                    emptyMessage.textContent = "There are no upcoming events for this club yet.";
                    eventList.appendChild(emptyMessage);
                    return;
                }
                club.events.forEach(event => {
                    const eventButton = document.createElement("button");
                    eventButton.type = "button";
                    eventButton.className = "club-event-link";
                    eventButton.textContent = `${event.title} — ${new Date(event.date).toLocaleDateString()}`;
                    eventButton.addEventListener("click", () => {
                        localStorage.setItem("selectedEvent", event.title);
                        window.location.href = "event-details.html";
                    });
                    eventList.appendChild(eventButton);
                });
            });
            card.append(title, description, viewButton, eventList);
            clubsContainer.appendChild(card);
        });
    }).catch(() => { clubsContainer.textContent = "We couldn't load clubs right now. Please try again."; });

});
