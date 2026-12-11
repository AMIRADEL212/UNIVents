(() => {
    window.showFriendlyMessage = function (message, type = "info") {
        let toast = document.getElementById("friendlyMessage");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "friendlyMessage";
            toast.className = "friendly-message";
            toast.setAttribute("role", "status");
            toast.setAttribute("aria-live", "polite");
            document.body.appendChild(toast);
        }
        toast.classList.toggle("friendly-message-error", type === "error");
        toast.textContent = message;
        toast.classList.add("friendly-message-visible");
        clearTimeout(window.friendlyMessageTimer);
        window.friendlyMessageTimer = setTimeout(() => toast.classList.remove("friendly-message-visible"), 4500);
    };
})();
