// models/Appointment.js
const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true
    },
    patientName: String,
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Doctor',
        required: true
    },
    doctorName: String,
    date: {
        type: Date,
        required: true
    },
    reason: String,
    status: {
        type: String,
        enum: ['scheduled', 'completed', 'cancelled', 'no-show'],
        default: 'scheduled'
    },
    notes: String,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

appointmentSchema.pre('save', async function (next) {
    if (this.isModified('patientId') && !this.patientName) {
        const Patient = mongoose.model('Patient');
        const patient = await Patient.findById(this.patientId);
        if (patient) this.patientName = patient.name;
    }
    if (this.isModified('doctorId') && !this.doctorName) {
        const Doctor = mongoose.model('Doctor');
        const doctor = await Doctor.findById(this.doctorId);
        if (doctor) this.doctorName = doctor.name;
    }
    next();
});

module.exports = mongoose.model('Appointment', appointmentSchema);