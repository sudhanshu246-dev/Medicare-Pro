// routes/dashboard.js
const express = require('express');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const Room = require('../models/Room');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authenticate, async (req, res) => {
    try {
        const totalPatients = await Patient.countDocuments();
        const totalDoctors = await Doctor.countDocuments();

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const todayAppointments = await Appointment.countDocuments({
            date: { $gte: today, $lt: tomorrow },
            status: 'scheduled'
        });

        const availableBeds = await Room.countDocuments({ status: 'available' });

        const monthlyRevenue = await Invoice.aggregate([
            { $match: { status: 'paid', createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } } },
            { $group: { _id: null, total: { $sum: '$total' } } }
        ]);

        res.json({
            success: true,
            stats: {
                totalPatients,
                totalDoctors,
                todayAppointments,
                availableBeds,
                monthlyRevenue: monthlyRevenue[0]?.total || 0
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/recent-activities', authenticate, async (req, res) => {
    try {
        const recentAppointments = await Appointment.find()
            .populate('patientId', 'name')
            .populate('doctorId', 'name')
            .sort({ date: -1 })
            .limit(10);

        const recentPatients = await Patient.find()
            .sort({ createdAt: -1 })
            .limit(5);

        const recentInvoices = await Invoice.find()
            .populate('patientId', 'name')
            .sort({ createdAt: -1 })
            .limit(5);

        res.json({
            success: true,
            activities: {
                appointments: recentAppointments,
                patients: recentPatients,
                invoices: recentInvoices
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/chart-data', authenticate, async (req, res) => {
    try {
        // Last 7 days appointments
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            const nextDay = new Date(date);
            nextDay.setDate(nextDay.getDate() + 1);

            const count = await Appointment.countDocuments({
                date: { $gte: date, $lt: nextDay }
            });

            last7Days.push({
                date: date.toLocaleDateString('en-US', { weekday: 'short' }),
                count
            });
        }

        // Last 6 months revenue
        const last6Months = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
            const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);

            const revenue = await Invoice.aggregate([
                {
                    $match: {
                        status: 'paid',
                        createdAt: { $gte: startOfMonth, $lte: endOfMonth }
                    }
                },
                { $group: { _id: null, total: { $sum: '$total' } } }
            ]);

            last6Months.push({
                month: date.toLocaleDateString('en-US', { month: 'short' }),
                revenue: revenue[0]?.total || 0
            });
        }

        res.json({
            success: true,
            chartData: {
                appointments: last7Days,
                revenue: last6Months
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;