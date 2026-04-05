// routes/prescriptions.js
const express = require('express');
const Prescription = require('../models/Prescription');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all prescriptions
router.get('/', authenticate, async (req, res) => {
    try {
        const { patientId, doctorId } = req.query;
        let query = {};

        if (patientId) query.patientId = patientId;
        if (doctorId) query.doctorId = doctorId;

        const prescriptions = await Prescription.find(query)
            .populate('patientId', 'name phone')
            .populate('doctorId', 'name specialty')
            .sort({ createdAt: -1 });

        res.json({ success: true, prescriptions });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get single prescription
router.get('/:id', authenticate, async (req, res) => {
    try {
        const prescription = await Prescription.findById(req.params.id)
            .populate('patientId')
            .populate('doctorId');
        if (!prescription) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        res.json({ success: true, prescription });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Create prescription
router.post('/', authenticate, authorize('admin', 'doctor'), async (req, res) => {
    try {
        const prescription = new Prescription(req.body);
        await prescription.save();

        const populatedPrescription = await Prescription.findById(prescription._id)
            .populate('patientId')
            .populate('doctorId');

        res.status(201).json({ success: true, prescription: populatedPrescription });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Update prescription
router.put('/:id', authenticate, authorize('admin', 'doctor'), async (req, res) => {
    try {
        const prescription = await Prescription.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        ).populate('patientId').populate('doctorId');

        if (!prescription) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        res.json({ success: true, prescription });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Delete prescription
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const prescription = await Prescription.findByIdAndDelete(req.params.id);
        if (!prescription) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        res.json({ success: true, message: 'Prescription deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;