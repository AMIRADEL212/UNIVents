const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from backend/.env");
}

const app = express();

app.use(cors());
app.use(express.json());
// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully");

        app.listen(5000, () => {
            console.log("Server running on port 5000");
        });
    })
    .catch((err) => {
        console.log("MongoDB Error:", err);
    });

// =====================================
// USER SCHEMA
// =====================================

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    studentId: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user"
    },
    interests: { type: [String], default: [] },
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: "Event" }]
}, { timestamps: true });

const User = mongoose.model("User", userSchema);


// =====================================
// BOOKING SCHEMA (EXISTING)
// =====================================

const bookingSchema = new mongoose.Schema({
    bookingCode: { type: String, unique: true, sparse: true },
    userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
},
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    studentId: {
        type: String,
        required: true
    },
    event: {
        type: String,
        required: true
    }
}, { timestamps: true });

const Booking = mongoose.model("Booking", bookingSchema);

// =====================================
// EVENT SCHEMA
// =====================================

const eventSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    date: {
        type: Date,
        required: true
    },
    location: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        trim: true
    },
    clubId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Club",
        index: true
    },
    image: {
        type: String,
        required: true
    }
}, { timestamps: true });

const Event = mongoose.model("Event", eventSchema);

const reviewSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 500 }
}, { timestamps: true });
reviewSchema.index({ userId: 1, eventId: 1 }, { unique: true });
const Review = mongoose.model("Review", reviewSchema);

const announcementSchema = new mongoose.Schema({
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
const Announcement = mongoose.model("Announcement", announcementSchema);

const clubSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    category: { type: String, default: "" }
});
const Club = mongoose.model("Club", clubSchema);

async function ensureDefaultClubs() {
    if (!await Club.exists({})) {
        await Club.insertMany([
            { name: "Technology Club", description: "Explore technology, programming, and innovation.", category: "Technology" },
            { name: "Sports Club", description: "Join sports activities, teams, and competitions.", category: "Sports" },
            { name: "Art Club", description: "Discover creativity through art and culture.", category: "Art" }
        ], { ordered: false }).catch(() => {});
    }
}

// =====================================
// AUTHENTICATION MIDDLEWARE
// =====================================

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. No token provided."
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.userId = decoded.userId;
        next();
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

// ADMIN AUTHORIZATION MIDDLEWARE
const verifyAdmin = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (user.role !== "admin") {
            return res.status(403).json({
                message: "Access denied. Admin only."
            });
        }

        next();
    } catch (error) {
        return res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};
// =====================================
// HOME ROUTE
// =====================================

app.get("/", (req, res) => {
    res.send("EventHub Backend is Running!");
});


// =====================================
// REGISTER
// =====================================

app.post("/api/auth/register", async (req, res) => {
    try {
        const { fullName, email, studentId, password } = req.body;

        if (!fullName || !email || !studentId || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters"
            });
        }

        // Check existing account
        const existingUser = await User.findOne({
            $or: [
                { email: email.trim().toLowerCase() },
                { studentId: studentId.trim() }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email or Student ID already registered"
            });
        }

        // Encrypt password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const newUser = new User({
            fullName,
            email,
            studentId,
            password: hashedPassword
        });

        await newUser.save();

        res.status(201).json({
            message: "Account created successfully",
            user: {
                id: newUser._id,
                fullName: newUser.fullName,
                email: newUser.email,
                studentId: newUser.studentId
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email or Student ID already registered"
            });
        }

        res.status(500).json({
            message: "Registration failed",
            error: error.message
        });
    }
});


// =====================================
// LOGIN
// =====================================

app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Find user
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Compare passwords
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Generate JWT
        const token = jwt.sign(
            { userId: user._id },
            JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                studentId: user.studentId,
                role: user.role,
                interests: user.interests || []
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Login failed",
            error: error.message
        });
    }
});


// =====================================
// GET USER PROFILE
// =====================================

app.get("/api/auth/profile", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                studentId: user.studentId,
                role: user.role,
                interests: user.interests || []
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Profile error",
            error: error.message
        });
    }
});
// =====================================
// CREATE BOOKING
// =====================================

app.post("/api/bookings", verifyToken, async (req, res) => {
    try {
        const { event } = req.body;

        if (!event) {
            return res.status(400).json({
                message: "Event is required"
            });
        }

        // Get logged-in user
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (user.role === "admin") {
            return res.status(403).json({ message: "Admin accounts cannot book workshops." });
        }

        const workshop = await Event.findOne({ title: event });
        if (!workshop) {
            return res.status(404).json({ message: "This workshop could not be found." });
        }

        const existingBooking = await Booking.findOne({ userId: user._id, event: workshop.title });
        if (existingBooking) {
            return res.status(409).json({ message: "You already have a booking for this workshop." });
        }

        // Create booking
        const newBooking = new Booking({
            userId: user._id,
            name: user.fullName,
            email: user.email,
            studentId: user.studentId,
            event: workshop.title,
            bookingCode: `ECU-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
        });

        await newBooking.save();

        res.status(201).json({
            message: "Booking created successfully",
            booking: newBooking
        });

    } catch (error) {
        res.status(500).json({
            message: "Error creating booking",
            error: error.message
        });
    }
});


// =====================================
// GET MY BOOKINGS
// =====================================

app.get("/api/bookings/my", verifyToken, async (req, res) => {
    try {
        const bookings = await Booking.find({
            userId: req.userId
        }).sort({ createdAt: -1 });

        res.status(200).json(bookings);

    } catch (error) {
        res.status(500).json({
            message: "Error fetching bookings",
            error: error.message
        });
    }
});

// =====================================
// ADMIN - GET ALL BOOKINGS
// =====================================

app.get(
    "/api/admin/bookings",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            const bookings = await Booking.find().sort({
                createdAt: -1
            });

            res.status(200).json(bookings);

        } catch (error) {
            res.status(500).json({
                message: "Error fetching all bookings",
                error: error.message
            });
        }
    }
);

app.delete("/api/admin/bookings/:id", verifyToken, verifyAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid booking ID." });
        }
        const booking = await Booking.findByIdAndDelete(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: "This booking was not found. It may already be cancelled." });
        }
        res.json({ message: "Booking cancelled successfully." });
    } catch (error) {
        res.status(500).json({ message: "Unable to cancel this booking.", error: error.message });
    }
});

app.get("/api/admin/analytics", verifyToken, verifyAdmin, async (req, res) => {
    try {
        const [events, bookingCounts, ratings] = await Promise.all([
            Event.find().sort({ date: 1 }).lean(),
            Booking.aggregate([{ $group: { _id: "$event", bookings: { $sum: 1 } } }]),
            Review.aggregate([{ $group: { _id: "$eventId", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } }])
        ]);
        const bookingsByTitle = new Map(bookingCounts.map(item => [item._id, item.bookings]));
        const ratingsByEvent = new Map(ratings.map(item => [String(item._id), item]));
        res.json(events.map(event => {
            const feedback = ratingsByEvent.get(String(event._id));
            return { ...event, bookings: bookingsByTitle.get(event.title) || 0, averageRating: feedback ? Number(feedback.averageRating.toFixed(1)) : null, reviewCount: feedback?.reviewCount || 0 };
        }));
    } catch (error) {
        res.status(500).json({ message: "Unable to load workshop analytics", error: error.message });
    }
});

// =====================================
// GET ALL EVENTS
// =====================================

app.get("/api/events", async (req, res) => {
    try {
        await ensureDefaultClubs();
        const [events, clubs] = await Promise.all([
            Event.find().populate("clubId", "name").sort({ date: 1 }).lean(),
            Club.find().select("name category").lean()
        ]);

        res.status(200).json(events.map(event => {
            if (event.clubId) return event;
            const legacyClub = clubs.find(club => club.category?.trim().toLowerCase() === event.category?.trim().toLowerCase());
            return legacyClub ? { ...event, clubId: { _id: legacyClub._id, name: legacyClub.name } } : event;
        }));

    } catch (error) {
        res.status(500).json({
            message: "Error fetching events",
            error: error.message
        });
    }
});

// Student features: favorites, interests, reviews, announcements, and clubs
app.get("/api/events/recommended", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        const events = await Event.find().populate("clubId", "name").sort({ date: 1 });
        const favoriteIds = new Set((user?.favorites || []).map(id => String(id)));
        const recommendations = events
            .filter(event => !favoriteIds.has(String(event._id)))
            .sort((a, b) => Number((user?.interests || []).some(i => i.toLowerCase() === b.category.toLowerCase())) - Number((user?.interests || []).some(i => i.toLowerCase() === a.category.toLowerCase())));
        res.json(recommendations);
    } catch (error) { res.status(500).json({ message: "Unable to load recommendations", error: error.message }); }
});

app.get("/api/favorites", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId).populate("favorites");
        res.json(user?.favorites || []);
    } catch (error) { res.status(500).json({ message: "Unable to load favorites", error: error.message }); }
});

app.put("/api/favorites/:eventId", verifyToken, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.eventId)) return res.status(400).json({ message: "Invalid event ID" });
        const event = await Event.findById(req.params.eventId);
        if (!event) return res.status(404).json({ message: "Event not found" });
        const user = await User.findById(req.userId);
        const exists = user.favorites.some(id => String(id) === String(event._id));
        user.favorites = exists ? user.favorites.filter(id => String(id) !== String(event._id)) : [...user.favorites, event._id];
        await user.save();
        res.json({ favorited: !exists });
    } catch (error) { res.status(500).json({ message: "Unable to update favorite", error: error.message }); }
});

app.put("/api/auth/interests", verifyToken, async (req, res) => {
    const interests = Array.isArray(req.body.interests) ? [...new Set(req.body.interests.map(value => String(value).trim()).filter(Boolean))] : [];
    try { const user = await User.findByIdAndUpdate(req.userId, { interests }, { new: true }); res.json({ interests: user.interests }); }
    catch (error) { res.status(500).json({ message: "Unable to save interests", error: error.message }); }
});

app.get("/api/events/:eventId/reviews", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.eventId)) return res.status(400).json({ message: "Invalid event ID" });
        const reviews = await Review.find({ eventId: req.params.eventId }).populate("userId", "fullName").sort({ createdAt: -1 });
        res.json(reviews);
    } catch (error) { res.status(500).json({ message: "Unable to load reviews", error: error.message }); }
});

app.post("/api/events/:eventId/reviews", verifyToken, async (req, res) => {
    try {
        const { rating, comment = "" } = req.body;
        if (!mongoose.isValidObjectId(req.params.eventId) || !await Event.exists({ _id: req.params.eventId })) return res.status(404).json({ message: "Event not found" });
        if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) return res.status(400).json({ message: "Rating must be from 1 to 5" });
        const booking = await Booking.exists({ userId: req.userId, event: (await Event.findById(req.params.eventId)).title, createdAt: { $lte: new Date() } });
        const event = await Event.findById(req.params.eventId);
        if (new Date(event.date) > new Date() || !booking) return res.status(403).json({ message: "You can review an event after attending it" });
        const review = await Review.findOneAndUpdate({ userId: req.userId, eventId: event._id }, { rating: Number(rating), comment }, { new: true, upsert: true, runValidators: true });
        res.status(201).json(review);
    } catch (error) { res.status(500).json({ message: "Unable to save review", error: error.message }); }
});

app.get("/api/clubs", async (req, res) => {
    try {
        await ensureDefaultClubs();
        const clubs = await Club.find().lean();
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        const events = await Event.find({ date: { $gte: today } }).populate("clubId", "name").sort({ date: 1 }).lean();
        res.json(clubs.map(club => ({
            ...club,
            events: events.filter(event => {
                if (event.clubId) return String(event.clubId._id) === String(club._id);
                // Older workshops predate club selection; match their category to a legacy club profile.
                return event.category?.trim().toLowerCase() === club.category?.trim().toLowerCase();
            })
        })));
    } catch (error) { res.status(500).json({ message: "Unable to load clubs", error: error.message }); }
});

app.get("/api/announcements", async (req, res) => {
    try { res.json(await Announcement.find().populate("eventId", "title date").sort({ createdAt: -1 })); }
    catch (error) { res.status(500).json({ message: "Unable to load announcements", error: error.message }); }
});

app.get("/api/admin/announcements", verifyToken, verifyAdmin, async (req, res) => {
    try {
        res.json(await Announcement.find().populate("eventId", "title date").sort({ createdAt: -1 }));
    } catch (error) {
        res.status(500).json({ message: "Unable to load announcements", error: error.message });
    }
});

app.delete("/api/admin/announcements/:id", verifyToken, verifyAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid announcement ID." });
        }
        const announcement = await Announcement.findByIdAndDelete(req.params.id);
        if (!announcement) {
            return res.status(404).json({ message: "This announcement was not found. It may already be deleted." });
        }
        res.json({ message: "Announcement deleted successfully." });
    } catch (error) {
        res.status(500).json({ message: "Unable to delete this announcement.", error: error.message });
    }
});

app.post("/api/admin/announcements", verifyToken, verifyAdmin, async (req, res) => {
    try {
        const { eventId, message } = req.body;
        if (!mongoose.isValidObjectId(eventId) || !message?.trim()) return res.status(400).json({ message: "Choose an event and enter an announcement" });
        const announcement = await Announcement.create({ eventId, message: message.trim(), createdBy: req.userId });
        res.status(201).json(await announcement.populate("eventId", "title date"));
    } catch (error) { res.status(500).json({ message: "Unable to publish announcement", error: error.message }); }
});

app.get("/api/admin/bookings.csv", verifyToken, verifyAdmin, async (req, res) => {
    try {
        const bookings = await Booking.find().sort({ createdAt: -1 });
        const escape = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
        const rows = [["Booking ID", "Name", "Email", "Student ID", "Event", "Booking Date"], ...bookings.map(b => [b.bookingCode || b._id, b.name, b.email, b.studentId, b.event, b.createdAt.toISOString()])];
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", "attachment; filename=event-attendees.csv");
        res.send("\uFEFF" + rows.map(row => row.map(escape).join(",")).join("\r\n"));
    } catch (error) { res.status(500).json({ message: "Unable to export bookings", error: error.message }); }
});


// =====================================
// ADMIN - CREATE EVENT
// =====================================

app.post(
    "/api/admin/events",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            const { title, date, location, category, image, clubId } = req.body;

            if (!title || !date || !location || !category || !image || !mongoose.isValidObjectId(clubId)) {
                return res.status(400).json({
                    message: "All workshop fields, including its club, are required"
                });
            }

            if (!await Club.exists({ _id: clubId })) {
                return res.status(400).json({ message: "Please choose a valid club for this workshop." });
            }

            const newEvent = new Event({
                title,
                date,
                location,
                category,
                image,
                clubId
            });

            await newEvent.save();

            res.status(201).json({
                message: "Event created successfully",
                event: newEvent
            });

        } catch (error) {
            res.status(500).json({
                message: "Error creating event",
                error: error.message
            });
        }
    }
);

// =====================================
// ADMIN - UPDATE EVENT
// =====================================

app.put(
    "/api/admin/events/:id",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            const { title, date, location, category, image, clubId } = req.body;

            if (!title || !date || !location || !category || !image) {
                return res.status(400).json({
                    message: "All event fields are required"
                });
            }

            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid event ID"
                });
            }

            if (clubId && (!mongoose.isValidObjectId(clubId) || !await Club.exists({ _id: clubId }))) {
                return res.status(400).json({ message: "Please choose a valid club for this workshop." });
            }

            const updatedEvent = await Event.findByIdAndUpdate(
                req.params.id,
                { title, date, location, category, image, ...(clubId ? { clubId } : {}) },
                { new: true, runValidators: true }
            );

            if (!updatedEvent) {
                return res.status(404).json({
                    message: "Event not found"
                });
            }

            res.status(200).json({
                message: "Event updated successfully",
                event: updatedEvent
            });

        } catch (error) {
            res.status(500).json({
                message: "Error updating event",
                error: error.message
            });
        }
    }
);


// =====================================
// ADMIN - DELETE EVENT
// =====================================

app.delete(
    "/api/admin/events/:id",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid event ID"
                });
            }

            const deletedEvent = await Event.findByIdAndDelete(
                req.params.id
            );

            if (!deletedEvent) {
                return res.status(404).json({
                    message: "Event not found"
                });
            }

            res.status(200).json({
                message: "Event deleted successfully"
            });

        } catch (error) {
            res.status(500).json({
                message: "Error deleting event",
                error: error.message
            });
        }
    }
);
// =====================================
// ADMIN - UPDATE EVENT
// =====================================

app.put(
    "/api/admin/events/:id",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            const { title, date, location, category, image } = req.body;

            if (!title || !date || !location || !category || !image) {
                return res.status(400).json({
                    message: "All event fields are required"
                });
            }

            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid event ID"
                });
            }

            if (req.body.clubId && (!mongoose.isValidObjectId(req.body.clubId) || !await Club.exists({ _id: req.body.clubId }))) {
                return res.status(400).json({ message: "Please choose a valid club for this workshop." });
            }

            const updatedEvent = await Event.findByIdAndUpdate(
                req.params.id,
                { title, date, location, category, image, ...(req.body.clubId ? { clubId: req.body.clubId } : {}) },
                { new: true, runValidators: true }
            );

            if (!updatedEvent) {
                return res.status(404).json({
                    message: "Event not found"
                });
            }

            res.status(200).json({
                message: "Event updated successfully",
                event: updatedEvent
            });

        } catch (error) {
            res.status(500).json({
                message: "Error updating event",
                error: error.message
            });
        }
    }
);


// =====================================
// ADMIN - DELETE EVENT
// =====================================

app.delete(
    "/api/admin/events/:id",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid event ID"
                });
            }

            const deletedEvent = await Event.findByIdAndDelete(
                req.params.id
            );

            if (!deletedEvent) {
                return res.status(404).json({
                    message: "Event not found"
                });
            }

            res.status(200).json({
                message: "Event deleted successfully"
            });

        } catch (error) {
            res.status(500).json({
                message: "Error deleting event",
                error: error.message
            });
        }
    }
);
