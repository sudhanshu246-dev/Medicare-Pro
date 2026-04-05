// models/Prescription.js
const mongoose = require('mongoose');

const medicationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    dosage: String,
    duration: String,
    frequency: String,
    timing: [String]
});

const prescriptionSchema = new mongoose.Schema({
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
    diagnosis: {
        type: String,
        required: true
    },
    medications: [medicationSchema],
    instructions: String,
    followupDate: Date,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

prescriptionSchema.pre('save', async function (next) {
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

module.exports = mongoose.model('Prescription', prescriptionSchema);