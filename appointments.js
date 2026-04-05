// routes/appointments.js
const express = require('express');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all appointments
router.get('/', authenticate, async (req, res) => {
    try {
        const { status, date, patientId, doctorId } = req.query;
        let query = {};

        if (status && status !== 'all') {
            query.status = status;
        }

        if (date) {
            const startDate = new Date(date);
            const endDate = new Date(date);
            endDate.setDate(endDate.getDate() + 1);
            query.date = { $gte: startDate, $lt: endDate };
        }

        if (patientId) {
            query.patientId = patientId;
        }

        if (doctorId) {
            query.doctorId = doctorId;
        }

        const appointments = await Appointment.find(query)
            .populate('patientId', 'name phone')
            .populate('doctorId', 'name specialty fee')
            .sort({ date: 1 });

        res.json({ success: true, appointments });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get single appointment
router.get('/:id', authenticate, async (req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id)
            .populate('patientId')
            .populate('doctorId');
        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }
        res.json({ success: true, appointment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Create appointment
router.post('/', authenticate, async (req, res) => {
    try {
        const { patientId, doctorId, date, reason } = req.body;

        // Check if doctor is available at that time
        const existingAppointment = await Appointment.findOne({
            doctorId,
            date: { $gte: new Date(date).setHours(0, 0, 0), $lt: new Date(date).setHours(23, 59, 59) },
            status: 'scheduled'
        });

        if (existingAppointment) {
            return res.status(400).json({ success: false, message: 'Doctor already has an appointment at this time' });
        }

        const appointment = new Appointment(req.body);
        await appointment.save();

        const populatedAppointment = await Appointment.findById(appointment._id)
            .populate('patientId')
            .populate('doctorId');

        res.status(201).json({ success: true, appointment: populatedAppointment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Update appointment
router.put('/:id', authenticate, async (req, res) => {
    try {
        const appointment = await Appointment.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        ).populate('patientId').populate('doctorId');

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }
        res.json({ success: true, appointment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Delete appointment
router.delete('/:id', authenticate, authorize('admin', 'receptionist'), async (req, res) => {
    try {
        const appointment = await Appointment.findByIdAndDelete(req.params.id);
        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }
        res.json({ success: true, message: 'Appointment deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get today's appointments
router.get('/today', authenticate, async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const appointments = await Appointment.find({
            date: { $gte: today, $lt: tomorrow },
            status: 'scheduled'
        }).populate('patientId').populate('doctorId').sort({ date: 1 });

        res.json({ success: true, appointments });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;