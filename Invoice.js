// models/Invoice.js
const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
    description: String,
    quantity: {
        type: Number,
        default: 1
    },
    unitPrice: Number,
    total: Number
});

const invoiceSchema = new mongoose.Schema({
    invoiceNumber: {
        type: String,
        unique: true
    },
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true
    },
    patientName: String,
    items: [invoiceItemSchema],
    subtotal: {
        type: Number,
        default: 0
    },
    tax: {
        type: Number,
        default: 0
    },
    discount: {
        type: Number,
        default: 0
    },
    total: {
        type: Number,
        required: true
    },
    paymentMethod: {
        type: String,
        enum: ['cash', 'card', 'upi', 'insurance'],
        required: true
    },
    status: {
        type: String,
        enum: ['paid', 'pending', 'partial'],
        default: 'pending'
    },
    paidAmount: {
        type: Number,
        default: 0
    },
    dueDate: Date,
    notes: String,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

invoiceSchema.pre('save', async function (next) {
    if (!this.invoiceNumber) {
        const count = await mongoose.model('Invoice').countDocuments();
        this.invoiceNumber = `INV${String(count + 1).padStart(5, '0')}`;
    }
    if (this.isModified('patientId') && !this.patientName) {
        const Patient = mongoose.model('Patient');
        const patient = await Patient.findById(this.patientId);
        if (patient) this.patientName = patient.name;
    }
    next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);