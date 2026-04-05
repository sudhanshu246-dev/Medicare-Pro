// routes/rooms.js
const express = require('express');
const Room = require('../models/Room');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all rooms
router.get('/', authenticate, async (req, res) => {
    try {
        const { status, type } = req.query;
        let query = {};

        if (status) query.status = status;
        if (type) query.type = type;

        const rooms = await Room.find(query).populate('patientId', 'name phone');
        res.json({ success: true, rooms });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get single room
router.get('/:id', authenticate, async (req, res) => {
    try {
        const room = await Room.findById(req.params.id).populate('patientId');
        if (!room) {
            return res.status(404).json({ success: false, message: 'Room not found' });
        }
        res.json({ success: true, room });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Create room
router.post('/', authenticate, authorize('admin'), async (req, res) => {
    try {
        const room = new Room(req.body);
        await room.save();
        res.status(201).json({ success: true, room });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Update room
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const room = await Room.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!room) {
            return res.status(404).json({ success: false, message: 'Room not found' });
        }
        res.json({ success: true, room });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Assign room to patient
router.put('/:id/assign', authenticate, authorize('admin', 'receptionist'), async (req, res) => {
    try {
        const { patientId } = req.body;
        const room = await Room.findById(req.params.id);

        if (!room) {
            return res.status(404).json({ success: false, message: 'Room not found' });
        }

        if (room.status !== 'available') {
            return res.status(400).json({ success: false, message: 'Room is not available' });
        }

        room.status = 'occupied';
        room.patientId = patientId;
        room.assignedDate = new Date();
        await room.save();

        res.json({ success: true, room });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Vacate room
router.put('/:id/vacate', authenticate, authorize('admin', 'receptionist'), async (req, res) => {
    try {
        const room = await Room.findById(req.params.id);

        if (!room) {
            return res.status(404).json({ success: false, message: 'Room not found' });
        }

        room.status = 'available';
        room.patientId = null;
        room.assignedDate = null;
        await room.save();

        res.json({ success: true, room });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Delete room
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const room = await Room.findByIdAndDelete(req.params.id);
        if (!room) {
            return res.status(404).json({ success: false, message: 'Room not found' });
        }
        res.json({ success: true, message: 'Room deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;