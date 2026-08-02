const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
const MONGO_URI = 'mongodb+srv://ruchihere4_db_user:KBmGx5BcSIu2b89z@cluster0.bvvw32b.mongodb.net/?appName=Cluster0';
mongoose.connect(MONGO_URI)
    .then(() => console.log('Connected to MongoDB successfully'))
    .catch((err) => console.error('MongoDB connection error:', err));

// Appointment Schema & Model
const appointmentSchema = new mongoose.Schema({
    doctorName: {
        type: String,
        required: true,
        trim: true
    },
    date: {
        type: String, // YYYY-MM-DD format
        required: true
    },
    slot: {
        type: String, // E.g., "10:00 AM - 10:30 AM"
        required: true
    },
    patientName: {
        type: String,
        required: true,
        trim: true
    },
    patientPhone: {
        type: String,
        required: true,
        trim: true
    },
    patientAge: {
        type: Number,
        required: true,
        min: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Enforce unique bookings for the same doctor, date, and slot
appointmentSchema.index({ doctorName: 1, date: 1, slot: 1 }, { unique: true });

const Appointment = mongoose.model('Appointment', appointmentSchema);

// API Endpoints

// 1. Get booked slots for a specific doctor on a specific date
app.get('/api/appointments/booked', async (req, res) => {
    const { doctorName, date } = req.query;

    if (!doctorName || !date) {
        return res.status(400).json({ message: 'doctorName and date are required query parameters' });
    }

    try {
        const bookings = await Appointment.find({ doctorName, date }).select('slot');
        const bookedSlots = bookings.map(b => b.slot);
        res.json(bookedSlots);
    } catch (error) {
        console.error('Error fetching booked slots:', error);
        res.status(500).json({ message: 'Server error fetching booked slots' });
    }
});

// 2. Book a new appointment
app.post('/api/appointments/book', async (req, res) => {
    const { doctorName, date, slot, patientName, patientPhone, patientAge } = req.body;

    // Basic validation
    if (!doctorName || !date || !slot || !patientName || !patientPhone || !patientAge) {
        return res.status(400).json({ message: 'All fields are required' });
    }

    try {
        // Check if slot is already booked (backend-side check to prevent race conditions)
        const existingBooking = await Appointment.findOne({ doctorName, date, slot });
        if (existingBooking) {
            return res.status(400).json({ message: 'This time slot is already booked for this doctor on this day' });
        }

        const newAppointment = new Appointment({
            doctorName,
            date,
            slot,
            patientName,
            patientPhone,
            patientAge: Number(patientAge)
        });

        await newAppointment.save();
        res.status(201).json({
            message: 'Appointment booked successfully!',
            appointment: newAppointment
        });
    } catch (error) {
        // Handle mongoose unique index collision
        if (error.code === 11000) {
            return res.status(400).json({ message: 'This slot was just booked by another user. Please choose a different slot.' });
        }
        console.error('Error booking appointment:', error);
        res.status(500).json({ message: 'Server error booking appointment' });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
