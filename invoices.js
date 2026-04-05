// routes/invoices.js
const express = require('express');
const Invoice = require('../models/Invoice');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all invoices
router.get('/', authenticate, async (req, res) => {
    try {
        const { status, patientId, startDate, endDate } = req.query;
        let query = {};

        if (status && status !== 'all') query.status = status;
        if (patientId) query.patientId = patientId;

        if (startDate && endDate) {
            query.createdAt = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }

        const invoices = await Invoice.find(query)
            .populate('patientId', 'name phone email')
            .sort({ createdAt: -1 });

        res.json({ success: true, invoices });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get single invoice
router.get('/:id', authenticate, async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id).populate('patientId');
        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }
        res.json({ success: true, invoice });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Create invoice
router.post('/', authenticate, async (req, res) => {
    try {
        const invoice = new Invoice(req.body);
        await invoice.save();

        const populatedInvoice = await Invoice.findById(invoice._id).populate('patientId');
        res.status(201).json({ success: true, invoice: populatedInvoice });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Update invoice
router.put('/:id', authenticate, async (req, res) => {
    try {
        const invoice = await Invoice.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        ).populate('patientId');

        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }
        res.json({ success: true, invoice });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Delete invoice
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const invoice = await Invoice.findByIdAndDelete(req.params.id);
        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }
        res.json({ success: true, message: 'Invoice deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get invoice statistics
router.get('/stats/summary', authenticate, async (req, res) => {
    try {
        const totalRevenue = await Invoice.aggregate([
            { $match: { status: 'paid' } },
            { $group: { _id: null, total: { $sum: '$total' } } }
        ]);

        const pendingAmount = await Invoice.aggregate([
            { $match: { status: 'pending' } },
            { $group: { _id: null, total: { $sum: '$total' } } }
        ]);

        const monthlyRevenue = await Invoice.aggregate([
            { $match: { status: 'paid' } },
            {
                $group: {
                    _id: { $month: '$createdAt' },
                    total: { $sum: '$total' }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        res.json({
            success: true,
            stats: {
                totalRevenue: totalRevenue[0]?.total || 0,
                pendingAmount: pendingAmount[0]?.total || 0,
                monthlyRevenue
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;