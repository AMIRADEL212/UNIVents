function customEditPrompt(label, value, type = "text") {
    return new Promise((resolve) => {
        const modal = document.getElementById("editModal");
        const input = document.getElementById("editInput");
        const inputLabel = document.getElementById("editInputLabel");
        const saveBtn = document.getElementById("saveEditBtn");
        const cancelBtn = document.getElementById("cancelEditBtn");

        inputLabel.textContent = label;
        input.type = type;
        input.value = value || "";

        modal.style.display = "flex";
        input.focus();

        function closeModal(result) {
            modal.style.display = "none";

            saveBtn.removeEventListener("click", save);
            cancelBtn.removeEventListener("click", cancel);

            resolve(result);
        }

        function save() {
            closeModal(input.value.trim());
        }

        function cancel() {
            closeModal(null);
        }

        saveBtn.addEventListener("click", save);
        cancelBtn.addEventListener("click", cancel);
    });
}
function customEditSelect(label, options, selectedValue = "") {
    return new Promise(resolve => {
        const modal = document.getElementById("editModal");
        const input = document.getElementById("editInput");
        const inputLabel = document.getElementById("editInputLabel");
        const saveBtn = document.getElementById("saveEditBtn");
        const cancelBtn = document.getElementById("cancelEditBtn");
        const select = document.createElement("select");
        select.id = "editClubSelect";
        select.style.width = "100%";
        options.forEach(optionData => {
            const option = document.createElement("option");
            option.value = optionData.value;
            option.textContent = optionData.label;
            select.appendChild(option);
        });
        select.value = selectedValue || options[0]?.value || "";
        inputLabel.textContent = label;
        inputLabel.htmlFor = select.id;
        input.replaceWith(select);
        modal.style.display = "flex";
        select.focus();

        function closeModal(result) {
            modal.style.display = "none";
            select.replaceWith(input);
            inputLabel.htmlFor = input.id;
            saveBtn.removeEventListener("click", save);
            cancelBtn.removeEventListener("click", cancel);
            resolve(result);
        }
        function save() { closeModal(select.value); }
        function cancel() { closeModal(null); }
        saveBtn.addEventListener("click", save);
        cancelBtn.addEventListener("click", cancel);
    });
}
function customDeleteConfirm(itemDescription, title = "Delete Event", action = "delete", confirmLabel = action) {
    return new Promise((resolve) => {
        const modal = document.getElementById("deleteModal");
        const message = document.getElementById("deleteModalMessage");
        const confirmBtn = document.getElementById("confirmDeleteBtn");
        const cancelBtn = document.getElementById("cancelDeleteBtn");

        document.getElementById("deleteModalTitle").textContent = title;
        confirmBtn.textContent = confirmLabel;
        message.textContent = `Are you sure you want to ${action.toLowerCase()} ${itemDescription}?`;

        modal.style.display = "flex";

        function closeModal(result) {
            modal.style.display = "none";

            confirmBtn.removeEventListener("click", confirmDelete);
            cancelBtn.removeEventListener("click", cancelDelete);

            resolve(result);
        }

        function confirmDelete() {
            closeModal(true);
        }

        function cancelDelete() {
            closeModal(false);
        }

        confirmBtn.addEventListener("click", confirmDelete);
        cancelBtn.addEventListener("click", cancelDelete);
    });
}
function showSuccessModal(message) {
    const overlay = document.createElement("div");

    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.6);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
    `;

    const modal = document.createElement("div");

    modal.style.cssText = `
        background: white;
        padding: 35px;
        border-radius: 15px;
        width: 350px;
        max-width: 90%;
        text-align: center;
        box-shadow: 0 5px 25px rgba(0,0,0,0.2);
    `;

    const title = document.createElement("h2");
    title.textContent = "Success!";
    title.style.color = "#7b2cbf";

    const text = document.createElement("p");
    text.textContent = message;
    text.style.color = "#444";

    const button = document.createElement("button");
    button.textContent = "OK";

    button.style.cssText = `
        background: linear-gradient(90deg, #7b2cbf, #e91e8f);
        color: white;
        border: none;
        padding: 12px 35px;
        border-radius: 8px;
        cursor: pointer;
        margin-top: 15px;
        font-size: 16px;
    `;

    button.addEventListener("click", () => {
        overlay.remove();
    });

    modal.append(title, text, button);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
}

document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "http://localhost:5000/api";

    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user") || "null");

    // Admin access check
    if (!token || !user || user.role !== "admin") {
        showFriendlyMessage("This dashboard is for administrators. Please sign in with an admin account.", "error");
        setTimeout(() => { window.location.href = "login.html"; }, 1400);
        return;
    }

    const tableBody = document.getElementById("bookingsTable");
    const totalBookings = document.getElementById("totalBookings");
    const eventForm = document.getElementById("eventForm");
    const eventMessage = document.getElementById("eventMessage");
    const eventsTable = document.getElementById("eventsTable");
    const eventClub = document.getElementById("eventClub");
    let availableClubs = [];

    async function loadClubs() {
        try {
            const response = await fetch(`${API_URL}/clubs`);
            const clubs = await response.json();
            if (!response.ok) throw new Error(clubs.message || "Unable to load clubs.");
            availableClubs = clubs;
            eventClub.replaceChildren();
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = "Choose a club";
            eventClub.appendChild(placeholder);
            clubs.forEach(club => {
                const option = document.createElement("option");
                option.value = club._id;
                option.textContent = club.name;
                eventClub.appendChild(option);
            });
        } catch (error) {
            eventClub.replaceChildren();
            const option = document.createElement("option");
            option.value = "";
            option.textContent = "Clubs could not be loaded";
            eventClub.appendChild(option);
            showFriendlyMessage("We couldn't load the clubs for the workshop form.", "error");
        }
    }

    // =====================================
    // LOAD ALL BOOKINGS
    // =====================================

    async function loadBookings() {
        try {
            const response = await fetch(`${API_URL}/admin/bookings`, {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });

            const bookings = await response.json();

            if (!response.ok) {
                throw new Error(bookings.message || "Failed to load bookings");
            }

            totalBookings.textContent = bookings.length;
            tableBody.replaceChildren();

            if (bookings.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 7;
                cell.textContent = "No bookings found.";
                row.appendChild(cell);
                tableBody.appendChild(row);
                return;
            }

            bookings.forEach(booking => {
                const row = document.createElement("tr");

                const values = [
                    booking.name,
                    booking.email,
                    booking.studentId,
                    booking.event,
                    booking.bookingCode || booking._id,
                    new Date(booking.createdAt).toLocaleDateString()
                ];

                values.forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value || "-";
                    row.appendChild(cell);
                });

                const actionsCell = document.createElement("td");
                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.className = "event-action-btn delete-event-btn";
                cancelButton.textContent = "Cancel booking";
                cancelButton.addEventListener("click", () => cancelBooking(booking));
                actionsCell.appendChild(cancelButton);
                row.appendChild(actionsCell);
                tableBody.appendChild(row);
            });

        } catch (error) {
            console.error("Bookings Error:", error);
            tableBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 7;
            cell.textContent = error.message;

            row.appendChild(cell);
            tableBody.appendChild(row);
        }
    }

    async function cancelBooking(booking) {
        const confirmed = await customDeleteConfirm(
            `${booking.name}'s booking for "${booking.event}"`,
            "Cancel booking?",
            "cancel",
            "Cancel booking"
        );
        if (!confirmed) return;

        try {
            const response = await fetch(`${API_URL}/admin/bookings/${booking._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Unable to cancel this booking.");
            showFriendlyMessage(`Booking for ${booking.name} was cancelled.`);
            await Promise.all([loadBookings(), loadAnalytics()]);
        } catch (error) {
            showFriendlyMessage(error.message || "We couldn't cancel this booking.", "error");
        }
    }

    async function loadAnalytics() {
        const analyticsTable = document.getElementById("analyticsTable");
        try {
            const response = await fetch(`${API_URL}/admin/analytics`, { headers: { Authorization: `Bearer ${token}` } });
            const workshops = await response.json();
            if (!response.ok) throw new Error(workshops.message || "Unable to load analytics.");
            analyticsTable.replaceChildren();
            if (!workshops.length) {
                const row = document.createElement("tr"); const cell = document.createElement("td"); cell.colSpan = 4; cell.textContent = "No workshops to report yet."; row.appendChild(cell); analyticsTable.appendChild(row); return;
            }
            workshops.forEach(workshop => {
                const row = document.createElement("tr");
                [workshop.title, workshop.bookings, workshop.averageRating === null ? "No ratings yet" : `${workshop.averageRating} / 5`, workshop.reviewCount].forEach(value => { const cell = document.createElement("td"); cell.textContent = value; row.appendChild(cell); });
                analyticsTable.appendChild(row);
            });
        } catch (error) {
            analyticsTable.replaceChildren(); const row = document.createElement("tr"); const cell = document.createElement("td"); cell.colSpan = 4; cell.textContent = "Workshop analytics are temporarily unavailable."; row.appendChild(cell); analyticsTable.appendChild(row);
            console.error("Analytics error:", error);
        }
    }

    async function loadAnnouncements() {
        const announcementsTable = document.getElementById("adminAnnouncementsTable");
        try {
            const response = await fetch(`${API_URL}/admin/announcements`, { headers: { Authorization: `Bearer ${token}` } });
            const announcements = await response.json();
            if (!response.ok) throw new Error(announcements.message || "Unable to load announcements.");
            announcementsTable.replaceChildren();
            if (!announcements.length) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 4;
                cell.textContent = "There are no announcements yet.";
                row.appendChild(cell);
                announcementsTable.appendChild(row);
                return;
            }
            announcements.forEach(announcement => {
                const row = document.createElement("tr");
                const eventCell = document.createElement("td");
                eventCell.textContent = announcement.eventId?.title || "Workshop removed";
                const messageCell = document.createElement("td");
                messageCell.textContent = announcement.message;
                const dateCell = document.createElement("td");
                dateCell.textContent = new Date(announcement.createdAt).toLocaleString();
                const actionsCell = document.createElement("td");
                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "event-action-btn delete-event-btn";
                deleteButton.textContent = "Delete announcement";
                deleteButton.addEventListener("click", () => deleteAnnouncement(announcement));
                actionsCell.appendChild(deleteButton);
                row.append(eventCell, messageCell, dateCell, actionsCell);
                announcementsTable.appendChild(row);
            });
        } catch (error) {
            announcementsTable.replaceChildren();
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 4;
            cell.textContent = "Announcements are temporarily unavailable.";
            row.appendChild(cell);
            announcementsTable.appendChild(row);
            console.error("Announcements error:", error);
        }
    }

    async function deleteAnnouncement(announcement) {
        const workshopTitle = announcement.eventId?.title || "this workshop";
        const confirmed = await customDeleteConfirm(
            `the announcement for "${workshopTitle}"`,
            "Delete announcement?",
            "delete"
        );
        if (!confirmed) return;
        try {
            const response = await fetch(`${API_URL}/admin/announcements/${announcement._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Unable to delete this announcement.");
            showFriendlyMessage("Announcement deleted.");
            await loadAnnouncements();
        } catch (error) {
            showFriendlyMessage(error.message || "We couldn't delete this announcement.", "error");
        }
    }

    // =====================================
    // LOAD AND DISPLAY EVENTS
    // =====================================

    async function loadEvents() {
        try {
            const response = await fetch(`${API_URL}/events`);
            const events = await response.json();

            if (!response.ok) {
                throw new Error(events.message || "Failed to load events");
            }

            eventsTable.replaceChildren();

            const announcementSelect = document.getElementById("announcementEvent");
            if (announcementSelect) {
                announcementSelect.replaceChildren();
                const placeholder = document.createElement("option"); placeholder.value = ""; placeholder.textContent = "Choose an event"; announcementSelect.appendChild(placeholder);
                events.forEach(event => { const option = document.createElement("option"); option.value = event._id; option.textContent = event.title; announcementSelect.appendChild(option); });
            }

            if (events.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 6;
                cell.textContent = "No events found.";
                row.appendChild(cell);
                eventsTable.appendChild(row);
                return;
            }

            events.forEach(event => {
                const row = document.createElement("tr");

                const values = [
                    event.title,
                    new Date(event.date).toLocaleDateString(),
                    event.location,
                    event.category,
                    event.clubId?.name || "Unassigned"
                ];

                values.forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value || "-";
                    row.appendChild(cell);
                });

                // Actions cell
                const actionsCell = document.createElement("td");

                const editButton = document.createElement("button");
                editButton.type = "button";
                editButton.textContent = "Edit";
                editButton.className = "event-action-btn edit-event-btn";

                editButton.addEventListener("click", () => editEvent(event));

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.textContent = "Delete";
                deleteButton.className = "event-action-btn delete-event-btn";

                deleteButton.addEventListener("click", () => deleteEvent(event));

                actionsCell.append(editButton, deleteButton);
                row.appendChild(actionsCell);

                eventsTable.appendChild(row);
            });

        } catch (error) {
            console.error("Events Error:", error);
            eventsTable.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 6;
            cell.textContent = error.message || "Unable to load events.";

            row.appendChild(cell);
            eventsTable.appendChild(row);
        }
    }

    // =====================================
    // EDIT EVENT
    // =====================================

    async function editEvent(event) {

        const title = await customEditPrompt(
            "Event Title:",
            event.title
        );
        if (title === null) return;

        const date = await customEditPrompt(
            "Event Date:",
            new Date(event.date).toISOString().slice(0, 10),
            "date"
        );
        if (date === null) return;

        const location = await customEditPrompt(
            "Location:",
            event.location
        );
        if (location === null) return;

        const category = await customEditPrompt(
            "Category:",
            event.category
        );
        if (category === null) return;

        const image = await customEditPrompt(
            "Image URL:",
            event.image
        );
        if (image === null) return;

        if (!availableClubs.length) await loadClubs();
        if (!availableClubs.length) {
            showFriendlyMessage("We couldn't load clubs. Please try again before editing this workshop.", "error");
            return;
        }
        const clubId = await customEditSelect(
            "Related Club:",
            availableClubs.map(club => ({ value: club._id, label: club.name })),
            event.clubId?._id || event.clubId || ""
        );
        if (clubId === null) return;

        const updatedEvent = {
            title: title.trim(),
            date,
            location: location.trim(),
            category: category.trim(),
            image: image.trim(),
            clubId
        };

        if (Object.values(updatedEvent).some(value => !value)) {
            showFriendlyMessage("Please complete all workshop fields before saving.", "error");
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/admin/events/${event._id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify(updatedEvent)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to update event");
            }

            showSuccessModal("Event updated successfully!");
            loadEvents();

        } catch (error) {
            showFriendlyMessage(error.message || "We couldn't update this workshop.", "error");
        }
    }
    // =====================================
    // DELETE EVENT
    // =====================================

    async function deleteEvent(event) {

        const confirmed = await customDeleteConfirm(event.title);

        if (!confirmed) return;

        try {
            const response = await fetch(
                `${API_URL}/admin/events/${event._id}`,
                {
                    method: "DELETE",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to delete event");
            }

            showSuccessModal("Event deleted successfully!");
            loadEvents();

        } catch (error) {
            showFriendlyMessage(error.message || "We couldn't delete this workshop.", "error");
        }
    }
    // =====================================
    // ADD NEW EVENT
    // =====================================

    eventForm.addEventListener("submit", async function (e) {
        e.preventDefault();

        eventMessage.textContent = "Adding event...";
        eventMessage.style.color = "black";

        const eventData = {
            title: document.getElementById("eventTitle").value.trim(),
            date: document.getElementById("eventDate").value,
            location: document.getElementById("eventLocation").value.trim(),
            category: document.getElementById("eventCategory").value.trim(),
            image: document.getElementById("eventImage").value.trim(),
            clubId: eventClub.value
        };

        try {
            const response = await fetch(`${API_URL}/admin/events`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(eventData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to add event");
            }

            eventMessage.textContent = "Event added successfully!";
            eventMessage.style.color = "green";

            eventForm.reset();

            loadEvents();

        } catch (error) {
            eventMessage.textContent = error.message;
            eventMessage.style.color = "red";
        }
    });

    // Initial loading
    loadBookings();
    loadEvents();
    loadClubs();
    loadAnalytics();
    loadAnnouncements();

    const exportButton = document.getElementById("exportBookings");
    if (exportButton) exportButton.addEventListener("click", async () => {
        try {
            const response = await fetch(`${API_URL}/admin/bookings.csv`, { headers: { Authorization: `Bearer ${token}` } });
            if (!response.ok) throw new Error("Could not export attendee list.");
            const blob = await response.blob(); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "event-attendees.csv"; link.click(); URL.revokeObjectURL(link.href);
        } catch (error) { showFriendlyMessage(error.message || "We couldn't export the attendee list.", "error"); }
    });

    const announcementForm = document.getElementById("announcementForm");
    if (announcementForm) announcementForm.addEventListener("submit", async event => {
        event.preventDefault(); const status = document.getElementById("announcementMessageStatus"); status.textContent = "Publishing...";
        try {
            const response = await fetch(`${API_URL}/admin/announcements`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ eventId: document.getElementById("announcementEvent").value, message: document.getElementById("announcementMessage").value.trim() }) });
            const result = await response.json(); if (!response.ok) throw new Error(result.message || "Could not publish announcement.");
            announcementForm.reset(); status.textContent = "Announcement published."; await loadAnnouncements();
        } catch (error) { status.textContent = error.message; }
    });

});
