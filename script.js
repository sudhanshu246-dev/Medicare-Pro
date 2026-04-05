// script.js - Complete API Integrated Version
// API Configuration
const API_URL = 'http://localhost:5000/api';
let currentUser = null;
let authToken = localStorage.getItem('authToken');

// Global Data Stores (will be populated from API)
let patients = [];
let doctors = [];
let appointments = [];
let prescriptions = [];
let invoices = [];
let rooms = [];

// Chart Instances
let appointmentsChart = null;
let revenueChart = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
    setupEventListeners();
    loadTheme();
    checkAuth();
    updateDateTime();
    setInterval(updateDateTime, 1000);

    // Load data from backend if authenticated
    if (authToken) {
        await loadAllData();
    }

    initializeCharts();
});

// API Call Function
async function apiCall(endpoint, method = 'GET', data = null) {
    const headers = {
        'Content-Type': 'application/json',
    };

    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }

    const config = {
        method,
        headers,
    };

    if (data) {
        config.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        const result = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                logout();
            }
            throw new Error(result.message || 'API call failed');
        }

        return result;
    } catch (error) {
        console.error('API Error:', error);
        showToast(error.message, 'error');
        throw error;
    }
}

// Load All Data from Backend
async function loadAllData() {
    try {
        showToast('Loading data...', 'info');

        // Load all data in parallel
        const [patientsRes, doctorsRes, appointmentsRes, invoicesRes, roomsRes, prescriptionsRes] = await Promise.all([
            apiCall('/patients').catch(() => ({ patients: [] })),
            apiCall('/doctors').catch(() => ({ doctors: [] })),
            apiCall('/appointments').catch(() => ({ appointments: [] })),
            apiCall('/invoices').catch(() => ({ invoices: [] })),
            apiCall('/rooms').catch(() => ({ rooms: [] })),
            apiCall('/prescriptions').catch(() => ({ prescriptions: [] }))
        ]);

        patients = patientsRes.patients || [];
        doctors = doctorsRes.doctors || [];
        appointments = appointmentsRes.appointments || [];
        invoices = invoicesRes.invoices || [];
        rooms = roomsRes.rooms || [];
        prescriptions = prescriptionsRes.prescriptions || [];

        // Refresh all displays
        displayPatients();
        displayDoctors();
        displayAppointments();
        displayPrescriptions();
        displayInvoices();
        displayRooms();
        await loadDashboardData();

        showToast('Data loaded successfully!', 'success');
    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Error loading data. Please check backend connection.', 'error');
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('[data-page]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            navigateTo(page);
        });
    });

    // Menu Toggle
    document.getElementById('menuToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar')?.classList.toggle('active');
    });

    // Dark Mode
    document.getElementById('darkModeToggle')?.addEventListener('click', toggleDarkMode);

    // Search Functionality
    document.getElementById('patientSearch')?.addEventListener('input', filterPatients);
    document.getElementById('appointmentSearch')?.addEventListener('input', filterAppointments);

    // Filter Changes
    document.getElementById('bloodGroupFilter')?.addEventListener('change', filterPatients);
    document.getElementById('appointmentStatusFilter')?.addEventListener('change', filterAppointments);
    document.getElementById('appointmentDateFilter')?.addEventListener('change', filterAppointments);

    // Modal Close Buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', () => {
            closeAllModals();
        });
    });

    // Form Submissions
    document.getElementById('loginForm')?.addEventListener('submit', login);
    document.getElementById('registerForm')?.addEventListener('submit', register);
    document.getElementById('appointmentForm')?.addEventListener('submit', saveAppointment);
    document.getElementById('patientForm')?.addEventListener('submit', savePatient);
    document.getElementById('doctorForm')?.addEventListener('submit', saveDoctor);
    document.getElementById('prescriptionForm')?.addEventListener('submit', savePrescription);
    document.getElementById('invoiceForm')?.addEventListener('submit', saveInvoice);
    document.getElementById('roomForm')?.addEventListener('submit', saveRoom);

    // Login/Register Buttons
    document.getElementById('loginBtn')?.addEventListener('click', () => {
        closeAllModals();
        document.getElementById('loginModal').style.display = 'block';
    });

    document.getElementById('registerBtn')?.addEventListener('click', () => {
        closeAllModals();
        document.getElementById('registerModal').style.display = 'block';
    });

    document.getElementById('logoutBtn')?.addEventListener('click', logout);

    // Chatbot
    document.getElementById('chatbotToggle')?.addEventListener('click', toggleChatbot);
    document.getElementById('closeChatbot')?.addEventListener('click', toggleChatbot);
    document.getElementById('sendMessage')?.addEventListener('click', sendChatMessage);
    document.getElementById('chatbotInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });

    // Close modals on outside click
    window.onclick = (event) => {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    };
}

// Navigation Function
function navigateTo(page) {
    // Update menu active state
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-page="${page}"]`)?.classList.add('active');

    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });

    // Show selected section
    document.getElementById(`${page}Section`)?.classList.add('active');

    // Load data for the section
    switch (page) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'appointments':
            displayAppointments();
            break;
        case 'patients':
            displayPatients();
            break;
        case 'doctors':
            displayDoctors();
            break;
        case 'prescriptions':
            displayPrescriptions();
            break;
        case 'invoices':
            displayInvoices();
            break;
        case 'rooms':
            displayRooms();
            break;
    }
}

// Dashboard Functions
async function loadDashboardData() {
    if (!authToken) return;

    try {
        const statsRes = await apiCall('/dashboard/stats');
        if (statsRes.success) {
            document.getElementById('totalPatients').textContent = statsRes.stats.totalPatients || 0;
            document.getElementById('totalDoctors').textContent = statsRes.stats.totalDoctors || 0;
            document.getElementById('todayAppointments').textContent = statsRes.stats.todayAppointments || 0;
            document.getElementById('availableBeds').textContent = statsRes.stats.availableBeds || 0;
        }

        const chartRes = await apiCall('/dashboard/chart-data');
        if (chartRes.success && appointmentsChart && revenueChart) {
            appointmentsChart.data.datasets[0].data = chartRes.chartData.appointments.map(d => d.count);
            appointmentsChart.update();

            revenueChart.data.datasets[0].data = chartRes.chartData.revenue.map(d => d.revenue);
            revenueChart.update();
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Display Functions
function displayDoctors() {
    const container = document.getElementById('doctorsList');
    if (!container) return;

    if (!doctors || doctors.length === 0) {
        container.innerHTML = '<div class="text-center" style="padding: 2rem;">No doctors found. Click "Add Doctor" to get started.</div>';
        return;
    }

    container.innerHTML = doctors.map(doctor => `
        <div class="doctor-card" onclick="viewDoctorDetails('${doctor._id}')">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div style="display: flex; gap: 1rem; align-items: center;">
                    <div style="width: 60px; height: 60px; background: linear-gradient(135deg, var(--primary-color), var(--secondary-color)); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-user-md" style="font-size: 30px; color: white;"></i>
                    </div>
                    <div>
                        <h3 style="margin-bottom: 0.25rem;">${escapeHtml(doctor.name)}</h3>
                        <p style="color: var(--primary-color); font-weight: 600;">${escapeHtml(doctor.specialty)}</p>
                    </div>
                </div>
                <div class="status-badge ${doctor.available ? 'status-scheduled' : 'status-cancelled'}">
                    ${doctor.available ? 'Available' : 'Not Available'}
                </div>
            </div>
            <div style="margin: 1rem 0;">
                <p><i class="fas fa-graduation-cap"></i> ${escapeHtml(doctor.qualification)}</p>
                <p><i class="fas fa-clock"></i> ${doctor.experience || 0} years experience</p>
                <p><i class="fas fa-phone"></i> ${doctor.phone || 'N/A'}</p>
                <p><i class="fas fa-envelope"></i> ${doctor.email || 'N/A'}</p>
                <p><i class="fas fa-rupee-sign"></i> Consultation: ₹${doctor.fee || 0}</p>
                <p><i class="fas fa-star" style="color: #fbbf24;"></i> ${doctor.rating || 0}/5</p>
            </div>
            <button class="btn-primary" style="width: 100%;" onclick="event.stopPropagation(); bookWithDoctor('${doctor._id}')">
                <i class="fas fa-calendar-plus"></i> Book Appointment
            </button>
        </div>
    `).join('');
}

function displayPatients() {
    const container = document.getElementById('patientsList');
    if (!container) return;

    let filteredPatients = [...patients];
    const searchTerm = document.getElementById('patientSearch')?.value.toLowerCase();
    const bloodGroup = document.getElementById('bloodGroupFilter')?.value;

    if (searchTerm) {
        filteredPatients = filteredPatients.filter(p =>
            p.name?.toLowerCase().includes(searchTerm) ||
            p.phone?.includes(searchTerm) ||
            p.email?.toLowerCase().includes(searchTerm)
        );
    }

    if (bloodGroup) {
        filteredPatients = filteredPatients.filter(p => p.bloodGroup === bloodGroup);
    }

    if (filteredPatients.length === 0) {
        container.innerHTML = '<div class="text-center" style="padding: 2rem;">No patients found. Click "Add New Patient" to get started.</div>';
        return;
    }

    container.innerHTML = filteredPatients.map(patient => `
        <div class="patient-card" onclick="viewPatientDetails('${patient._id}')">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div style="display: flex; gap: 1rem; align-items: center;">
                    <div style="width: 50px; height: 50px; background: var(--primary-color); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-user" style="font-size: 24px; color: white;"></i>
                    </div>
                    <div>
                        <h3>${escapeHtml(patient.name)}</h3>
                        <p style="color: var(--text-secondary);">ID: ${patient._id?.slice(-6) || 'N/A'}</p>
                    </div>
                </div>
                <span class="status-badge status-scheduled">${patient.bloodGroup || 'N/A'}</span>
            </div>
            <div style="margin: 1rem 0;">
                <p><i class="fas fa-venus-mars"></i> ${patient.gender || 'N/A'}, ${patient.age || 'N/A'} years</p>
                <p><i class="fas fa-phone"></i> ${patient.phone || 'N/A'}</p>
                <p><i class="fas fa-envelope"></i> ${patient.email || 'Not provided'}</p>
                <p><i class="fas fa-notes-medical"></i> ${patient.medicalHistory?.substring(0, 60) || 'No medical history'}${patient.medicalHistory?.length > 60 ? '...' : ''}</p>
            </div>
            <button class="btn-secondary" style="width: 100%;" onclick="event.stopPropagation(); viewPatientHistory('${patient._id}')">
                <i class="fas fa-history"></i> View History
            </button>
        </div>
    `).join('');
}

function displayAppointments() {
    const container = document.getElementById('appointmentsList');
    const recentContainer = document.getElementById('recentAppointments');
    const badge = document.getElementById('appointmentBadge');

    let filteredAppointments = [...appointments];
    const searchTerm = document.getElementById('appointmentSearch')?.value.toLowerCase();
    const statusFilter = document.getElementById('appointmentStatusFilter')?.value;
    const dateFilter = document.getElementById('appointmentDateFilter')?.value;

    if (searchTerm) {
        filteredAppointments = filteredAppointments.filter(a =>
            a.patientName?.toLowerCase().includes(searchTerm) ||
            a.doctorName?.toLowerCase().includes(searchTerm)
        );
    }

    if (statusFilter && statusFilter !== 'all') {
        filteredAppointments = filteredAppointments.filter(a => a.status === statusFilter);
    }

    if (dateFilter) {
        filteredAppointments = filteredAppointments.filter(a =>
            new Date(a.date).toDateString() === new Date(dateFilter).toDateString()
        );
    }

    // Update badge count
    const todayAppointments = appointments.filter(a =>
        new Date(a.date).toDateString() === new Date().toDateString() &&
        a.status === 'scheduled'
    ).length;
    if (badge) badge.textContent = todayAppointments;

    // Display in appointments grid
    if (container) {
        if (filteredAppointments.length === 0) {
            container.innerHTML = '<div class="text-center" style="padding: 2rem;">No appointments found</div>';
        } else {
            container.innerHTML = filteredAppointments.map(appointment => `
                <div class="appointment-card">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                        <div>
                            <h4>${escapeHtml(appointment.patientName || 'Unknown')}</h4>
                            <p style="color: var(--text-secondary); font-size: 0.875rem;">with ${escapeHtml(appointment.doctorName || 'Unknown')}</p>
                        </div>
                        <span class="status-badge status-${appointment.status}">${appointment.status}</span>
                    </div>
                    <div style="margin: 1rem 0;">
                        <p><i class="fas fa-calendar"></i> ${new Date(appointment.date).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</p>
                        <p><i class="fas fa-clock"></i> ${new Date(appointment.date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
                        <p><i class="fas fa-notes-medical"></i> ${appointment.reason || 'No reason provided'}</p>
                    </div>
                    <div style="display: flex; gap: 0.5rem;">
                        ${appointment.status === 'scheduled' ? `
                            <button class="btn-secondary" style="flex: 1;" onclick="completeAppointment('${appointment._id}')">Complete</button>
                            <button class="btn-secondary" style="flex: 1; background: var(--danger-color);" onclick="cancelAppointment('${appointment._id}')">Cancel</button>
                        ` : ''}
                        <button class="btn-primary" style="flex: 1;" onclick="viewAppointmentDetails('${appointment._id}')">View Details</button>
                    </div>
                </div>
            `).join('');
        }
    }

    // Display in recent appointments table
    if (recentContainer) {
        const recentAppointments = appointments.slice(0, 5);
        if (recentAppointments.length === 0) {
            recentContainer.innerHTML = '<tr><td colspan="5" class="text-center">No recent appointments</td></tr>';
        } else {
            recentContainer.innerHTML = recentAppointments.map(appointment => `
                <tr>
                    <td>${escapeHtml(appointment.patientName || 'Unknown')}</td>
                    <td>${escapeHtml(appointment.doctorName || 'Unknown')}</td>
                    <td>${new Date(appointment.date).toLocaleString()}</td>
                    <td><span class="status-badge status-${appointment.status}">${appointment.status}</span></td>
                    <td>
                        <button class="btn-secondary" style="padding: 0.25rem 0.5rem; font-size: 0.75rem;" onclick="viewAppointmentDetails('${appointment._id}')">View</button>
                    </td>
                </tr>
            `).join('');
        }
    }
}

// CRUD Operations with API

async function savePatient(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const dob = document.getElementById('patientDOB').value;
    const today = new Date();
    const birthDate = new Date(dob);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }

    const patientData = {
        name: document.getElementById('patientName').value,
        dob,
        age,
        gender: document.getElementById('patientGender').value,
        bloodGroup: document.getElementById('patientBloodGroup').value,
        phone: document.getElementById('patientPhone').value,
        email: document.getElementById('patientEmail').value,
        address: document.getElementById('patientAddress').value,
        emergencyContact: document.getElementById('patientEmergencyContact').value,
        medicalHistory: document.getElementById('patientHistory').value
    };

    try {
        const result = await apiCall('/patients', 'POST', patientData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Patient added successfully!', 'success');
            document.getElementById('patientForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function saveDoctor(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const doctorData = {
        name: document.getElementById('doctorName').value,
        specialty: document.getElementById('doctorSpecialty').value,
        qualification: document.getElementById('doctorQualification').value,
        experience: parseInt(document.getElementById('doctorExperience').value) || 0,
        phone: document.getElementById('doctorPhone').value,
        email: document.getElementById('doctorEmail').value,
        fee: parseInt(document.getElementById('doctorFee').value) || 0,
        available: true
    };

    try {
        const result = await apiCall('/doctors', 'POST', doctorData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Doctor added successfully!', 'success');
            document.getElementById('doctorForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function saveAppointment(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const appointmentData = {
        patientId: document.getElementById('appointmentPatient').value,
        doctorId: document.getElementById('appointmentDoctor').value,
        date: document.getElementById('appointmentDateTime').value,
        reason: document.getElementById('appointmentReason').value,
        status: document.getElementById('appointmentStatus').value
    };

    try {
        const result = await apiCall('/appointments', 'POST', appointmentData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Appointment scheduled successfully!', 'success');
            document.getElementById('appointmentForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function savePrescription(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const medications = [];
    document.querySelectorAll('.medication-item').forEach(item => {
        const name = item.querySelector('.med-name')?.value;
        const dosage = item.querySelector('.med-dosage')?.value;
        const duration = item.querySelector('.med-duration')?.value;
        if (name && dosage) {
            medications.push({ name, dosage, duration });
        }
    });

    const prescriptionData = {
        patientId: document.getElementById('prescriptionPatient').value,
        doctorId: document.getElementById('prescriptionDoctor').value,
        diagnosis: document.getElementById('diagnosis').value,
        medications: medications,
        instructions: document.getElementById('instructions').value,
        followupDate: document.getElementById('followupDate').value
    };

    try {
        const result = await apiCall('/prescriptions', 'POST', prescriptionData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Prescription created successfully!', 'success');
            document.getElementById('prescriptionForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function saveInvoice(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const invoiceData = {
        patientId: document.getElementById('invoicePatient').value,
        items: [{
            description: document.getElementById('serviceName').value,
            quantity: 1,
            unitPrice: parseInt(document.getElementById('invoiceAmount').value),
            total: parseInt(document.getElementById('invoiceAmount').value)
        }],
        total: parseInt(document.getElementById('invoiceAmount').value),
        paymentMethod: document.getElementById('paymentMethod').value,
        status: 'paid'
    };

    try {
        const result = await apiCall('/invoices', 'POST', invoiceData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Invoice generated successfully!', 'success');
            document.getElementById('invoiceForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function saveRoom(e) {
    e.preventDefault();

    if (!authToken) {
        showToast('Please login first', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const roomData = {
        number: document.getElementById('roomNumber').value,
        type: document.getElementById('roomType').value,
        floor: document.getElementById('roomFloor').value,
        price: parseInt(document.getElementById('roomPrice').value),
        status: 'available'
    };

    try {
        const result = await apiCall('/rooms', 'POST', roomData);
        if (result.success) {
            await loadAllData();
            closeAllModals();
            showToast('Room added successfully!', 'success');
            document.getElementById('roomForm').reset();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// Update Appointment Status
async function completeAppointment(appointmentId) {
    if (!authToken) {
        showToast('Please login first', 'error');
        return;
    }

    try {
        const result = await apiCall(`/appointments/${appointmentId}`, 'PUT', { status: 'completed' });
        if (result.success) {
            await loadAllData();
            showToast('Appointment marked as completed', 'success');
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function cancelAppointment(appointmentId) {
    if (!authToken) {
        showToast('Please login first', 'error');
        return;
    }

    try {
        const result = await apiCall(`/appointments/${appointmentId}`, 'PUT', { status: 'cancelled' });
        if (result.success) {
            await loadAllData();
            showToast('Appointment cancelled', 'warning');
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// Authentication Functions
async function login(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const result = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await result.json();

        if (data.success) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            checkAuth();
            closeAllModals();
            showToast(`Welcome back, ${currentUser.name}!`, 'success');
            await loadAllData();
            navigateTo('dashboard');
        } else {
            showToast(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        showToast('Network error. Is the backend running?', 'error');
    }
}

async function register(e) {
    e.preventDefault();
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const phone = document.getElementById('regPhone').value;
    const role = document.getElementById('regRole').value;

    try {
        const result = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, phone, role })
        });

        const data = await result.json();

        if (data.success) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            checkAuth();
            closeAllModals();
            showToast(`Welcome to MediCare Pro, ${name}!`, 'success');
            await loadAllData();
            navigateTo('dashboard');
        } else {
            showToast(data.message || 'Registration failed', 'error');
        }
    } catch (error) {
        showToast('Network error. Is the backend running?', 'error');
    }
}

function logout() {
    currentUser = null;
    authToken = null;
    localStorage.removeItem('currentUser');
    localStorage.removeItem('authToken');
    patients = [];
    doctors = [];
    appointments = [];
    prescriptions = [];
    invoices = [];
    rooms = [];
    checkAuth();
    showToast('Logged out successfully', 'success');
    navigateTo('dashboard');
    // Clear displays
    document.getElementById('patientsList').innerHTML = '<div class="text-center" style="padding: 2rem;">Please login to view data</div>';
    document.getElementById('doctorsList').innerHTML = '<div class="text-center" style="padding: 2rem;">Please login to view data</div>';
    document.getElementById('appointmentsList').innerHTML = '<div class="text-center" style="padding: 2rem;">Please login to view data</div>';
}

function checkAuth() {
    const savedUser = localStorage.getItem('currentUser');
    const savedToken = localStorage.getItem('authToken');

    if (savedUser && savedToken) {
        currentUser = JSON.parse(savedUser);
        authToken = savedToken;
        document.getElementById('userName').textContent = currentUser.name;
        document.getElementById('headerUserName').textContent = currentUser.name;
        document.getElementById('loginBtn').style.display = 'none';
        document.getElementById('registerBtn').style.display = 'none';
        document.getElementById('logoutBtn').style.display = 'block';
    } else {
        currentUser = null;
        authToken = null;
        document.getElementById('userName').textContent = 'Guest User';
        document.getElementById('headerUserName').textContent = 'Guest';
        document.getElementById('loginBtn').style.display = 'block';
        document.getElementById('registerBtn').style.display = 'block';
        document.getElementById('logoutBtn').style.display = 'none';
    }
}

// Modal Functions
function openAppointmentModal(doctorId = null) {
    if (!currentUser) {
        showToast('Please login to book appointment', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    // Populate patients dropdown
    const patientSelect = document.getElementById('appointmentPatient');
    if (patientSelect) {
        patientSelect.innerHTML = '<option value="">Select Patient</option>' +
            patients.map(p => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
    }

    // Populate doctors dropdown
    const doctorSelect = document.getElementById('appointmentDoctor');
    if (doctorSelect) {
        doctorSelect.innerHTML = '<option value="">Select Doctor</option>' +
            doctors.map(d => `<option value="${d._id}">${escapeHtml(d.name)} - ${escapeHtml(d.specialty)}</option>`).join('');
        if (doctorId) {
            doctorSelect.value = doctorId;
        }
    }

    // Set default date to next hour
    const defaultDate = new Date();
    defaultDate.setHours(defaultDate.getHours() + 1);
    defaultDate.setMinutes(0);
    document.getElementById('appointmentDateTime').value = defaultDate.toISOString().slice(0, 16);

    document.getElementById('appointmentModal').style.display = 'block';
}

function openPatientModal() {
    if (!currentUser) {
        showToast('Please login to add patient', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }
    document.getElementById('patientModal').style.display = 'block';
}

function openDoctorModal() {
    if (!currentUser) {
        showToast('Please login to add doctor', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }
    document.getElementById('doctorModal').style.display = 'block';
}

function openPrescriptionModal() {
    if (!currentUser) {
        showToast('Please login to create prescription', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const patientSelect = document.getElementById('prescriptionPatient');
    if (patientSelect) {
        patientSelect.innerHTML = '<option value="">Select Patient</option>' +
            patients.map(p => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
    }

    const doctorSelect = document.getElementById('prescriptionDoctor');
    if (doctorSelect) {
        doctorSelect.innerHTML = '<option value="">Select Doctor</option>' +
            doctors.map(d => `<option value="${d._id}">${escapeHtml(d.name)} - ${escapeHtml(d.specialty)}</option>`).join('');
    }

    document.getElementById('prescriptionModal').style.display = 'block';
}

function openInvoiceModal() {
    if (!currentUser) {
        showToast('Please login to generate invoice', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }

    const patientSelect = document.getElementById('invoicePatient');
    if (patientSelect) {
        patientSelect.innerHTML = '<option value="">Select Patient</option>' +
            patients.map(p => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
    }

    document.getElementById('invoiceModal').style.display = 'block';
}

function openRoomModal() {
    if (!currentUser) {
        showToast('Please login to add room', 'error');
        document.getElementById('loginModal').style.display = 'block';
        return;
    }
    document.getElementById('roomModal').style.display = 'block';
}

// Helper Functions
function updateDateTime() {
    const now = new Date();
    const dateTimeString = now.toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    const dateTimeElement = document.getElementById('currentDateTime');
    if (dateTimeElement) {
        dateTimeElement.textContent = dateTimeString;
    }
}

function filterPatients() {
    displayPatients();
}

function filterAppointments() {
    displayAppointments();
}

function bookWithDoctor(doctorId) {
    openAppointmentModal(doctorId);
}

function addMedication() {
    const medicationsList = document.getElementById('medicationsList');
    const newMedication = document.createElement('div');
    newMedication.className = 'medication-item';
    newMedication.innerHTML = `
        <input type="text" placeholder="Medicine Name" class="med-name">
        <input type="text" placeholder="Dosage" class="med-dosage">
        <input type="text" placeholder="Duration" class="med-duration">
        <button type="button" class="remove-med" onclick="removeMedication(this)">×</button>
    `;
    medicationsList.appendChild(newMedication);
}

function removeMedication(button) {
    button.parentElement.remove();
}

function viewAppointmentDetails(appointmentId) {
    const appointment = appointments.find(a => a._id === appointmentId);
    if (appointment) {
        alert(`Appointment Details:\n\nPatient: ${appointment.patientName}\nDoctor: ${appointment.doctorName}\nDate: ${new Date(appointment.date).toLocaleString()}\nReason: ${appointment.reason}\nStatus: ${appointment.status}`);
    }
}

function viewPatientDetails(patientId) {
    const patient = patients.find(p => p._id === patientId);
    if (patient) {
        alert(`Patient Details:\n\nName: ${patient.name}\nAge: ${patient.age}\nGender: ${patient.gender}\nBlood Group: ${patient.bloodGroup}\nPhone: ${patient.phone}\nEmail: ${patient.email || 'Not provided'}\nAddress: ${patient.address || 'Not provided'}\nEmergency Contact: ${patient.emergencyContact || 'Not provided'}\nMedical History: ${patient.medicalHistory || 'None'}`);
    }
}

function viewDoctorDetails(doctorId) {
    const doctor = doctors.find(d => d._id === doctorId);
    if (doctor) {
        alert(`Doctor Details:\n\nName: ${doctor.name}\nSpecialty: ${doctor.specialty}\nQualification: ${doctor.qualification}\nExperience: ${doctor.experience} years\nPhone: ${doctor.phone}\nEmail: ${doctor.email}\nConsultation Fee: ₹${doctor.fee}\nRating: ${doctor.rating}/5`);
    }
}

async function viewPatientHistory(patientId) {
    try {
        const appointmentsRes = await apiCall(`/appointments?patientId=${patientId}`);
        const prescriptionsRes = await apiCall(`/prescriptions?patientId=${patientId}`);

        const patientAppointments = appointmentsRes.appointments || [];
        const patientPrescriptions = prescriptionsRes.prescriptions || [];

        let historyText = `Medical History\n\n`;
        historyText += `Appointments (${patientAppointments.length}):\n`;
        patientAppointments.forEach(a => {
            historyText += `- ${new Date(a.date).toLocaleDateString()}: ${a.doctorName} - ${a.reason} (${a.status})\n`;
        });
        historyText += `\nPrescriptions (${patientPrescriptions.length}):\n`;
        patientPrescriptions.forEach(p => {
            historyText += `- ${new Date(p.createdAt).toLocaleDateString()}: ${p.diagnosis} - ${p.medications?.length || 0} medications\n`;
        });

        alert(historyText);
    } catch (error) {
        showToast('Error loading patient history', 'error');
    }
}

function generateReport(type) {
    switch (type) {
        case 'patients':
            const patientData = patients.map(p => `${p.name},${p.age},${p.gender},${p.bloodGroup},${p.phone}`).join('\n');
            downloadCSV(`patients_report_${new Date().toISOString().split('T')[0]}.csv`,
                'Name,Age,Gender,Blood Group,Phone\n' + patientData);
            break;
        case 'revenue':
            const totalRevenue = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
            alert(`Total Revenue: ₹${totalRevenue}\nTotal Invoices: ${invoices.length}`);
            break;
        case 'appointments':
            const appointmentData = appointments.map(a => `${a.patientName},${a.doctorName},${new Date(a.date).toLocaleDateString()},${a.status}`).join('\n');
            downloadCSV(`appointments_report_${new Date().toISOString().split('T')[0]}.csv`,
                'Patient,Doctor,Date,Status\n' + appointmentData);
            break;
        case 'doctors':
            const doctorData = doctors.map(d => `${d.name},${d.specialty},${d.experience},${d.fee},${d.rating}`).join('\n');
            downloadCSV(`doctors_report_${new Date().toISOString().split('T')[0]}.csv`,
                'Name,Specialty,Experience,Fee,Rating\n' + doctorData);
            break;
    }
    showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} report generated`, 'success');
}

function downloadCSV(filename, data) {
    const blob = new Blob([data], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

function exportInvoicesToExcel() {
    const csvData = invoices.map(inv =>
        `${inv.invoiceNumber},${inv.patientName},${inv.total},${inv.status},${new Date(inv.createdAt).toLocaleDateString()}`
    ).join('\n');
    downloadCSV(`invoices_export_${new Date().toISOString().split('T')[0]}.csv`,
        'Invoice Number,Patient,Amount,Status,Date\n' + csvData);
    showToast('Invoices exported to CSV', 'success');
}

function exportInvoicesToCSV() {
    exportInvoicesToExcel();
}

function assignRoom(roomId) {
    const patientId = prompt('Enter Patient ID to assign to this room:');
    if (patientId) {
        showToast('Room assignment feature requires backend implementation', 'info');
    }
}

function vacateRoom(roomId) {
    if (confirm('Vacate this room?')) {
        showToast('Room vacation feature requires backend implementation', 'info');
    }
}

function printPrescription(prescriptionId) {
    const prescription = prescriptions.find(p => p._id === prescriptionId);
    if (prescription) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
            <head>
                <title>Prescription - ${prescription.patientName}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .hospital-name { font-size: 24px; color: #2563eb; }
                    .prescription-details { margin: 20px 0; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background: #f5f5f5; }
                    .footer { margin-top: 50px; text-align: center; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="hospital-name">MediCare Hospital</div>
                    <p>123 Healthcare Ave, Medical District</p>
                    <p>Phone: +1 234-567-8900</p>
                </div>
                <div class="prescription-details">
                    <p><strong>Patient Name:</strong> ${prescription.patientName}</p>
                    <p><strong>Doctor:</strong> ${prescription.doctorName}</p>
                    <p><strong>Date:</strong> ${new Date(prescription.createdAt).toLocaleDateString()}</p>
                    <p><strong>Diagnosis:</strong> ${prescription.diagnosis}</p>
                </div>
                <table>
                    <thead>
                        <tr><th>Medicine</th><th>Dosage</th><th>Duration</th></tr>
                    </thead>
                    <tbody>
                        ${prescription.medications?.map(med => `
                            <tr>
                                <td>${med.name}</td>
                                <td>${med.dosage}</td>
                                <td>${med.duration}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <p><strong>Instructions:</strong> ${prescription.instructions}</p>
                ${prescription.followupDate ? `<p><strong>Follow-up Date:</strong> ${new Date(prescription.followupDate).toLocaleDateString()}</p>` : ''}
                <div class="footer">
                    <p>_________________________</p>
                    <p>Doctor's Signature</p>
                </div>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    }
}

function printInvoice(invoiceId) {
    const invoice = invoices.find(i => i._id === invoiceId);
    if (invoice) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
            <head>
                <title>Invoice ${invoice.invoiceNumber}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .hospital-name { font-size: 24px; color: #2563eb; }
                    .invoice-details { margin: 20px 0; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background: #f5f5f5; }
                    .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="hospital-name">MediCare Hospital</div>
                    <p>123 Healthcare Ave, Medical District</p>
                </div>
                <div class="invoice-details">
                    <h2>Tax Invoice</h2>
                    <p><strong>Invoice No:</strong> ${invoice.invoiceNumber}</p>
                    <p><strong>Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString()}</p>
                    <p><strong>Patient:</strong> ${invoice.patientName}</p>
                </div>
                <table>
                    <thead><tr><th>Description</th><th>Amount</th></tr></thead>
                    <tbody>
                        ${invoice.items?.map(item => `<tr><td>${item.description}</td><td>₹${item.total}</td></tr>`).join('')}
                    </tbody>
                </table>
                <div class="total">
                    <p>Total: ₹${invoice.total}</p>
                    <p>Status: ${invoice.status.toUpperCase()}</p>
                </div>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    }
}

// Theme Functions
function loadTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        const themeIcon = document.getElementById('darkModeToggle')?.querySelector('i');
        if (themeIcon) themeIcon.className = 'fas fa-sun';
    }
}

function toggleDarkMode() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        const themeIcon = document.getElementById('darkModeToggle')?.querySelector('i');
        if (themeIcon) themeIcon.className = 'fas fa-moon';
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        const themeIcon = document.getElementById('darkModeToggle')?.querySelector('i');
        if (themeIcon) themeIcon.className = 'fas fa-sun';
    }
}


// Chatbot Functions
function toggleChatbot() {
    const widget = document.getElementById('chatbotWidget');
    if (widget) {
        widget.classList.toggle('active');
    }
}

function sendChatMessage() {
    const input = document.getElementById('chatbotInput');
    const message = input.value.trim();
    if (!message) return;

    addChatMessage(message, 'user');
    input.value = '';

    // Simulate AI response
    setTimeout(() => {
        const response = getChatbotResponse(message);
        addChatMessage(response, 'bot');
    }, 500);
}

function addChatMessage(message, sender) {
    const messagesContainer = document.getElementById('chatbotMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    messageDiv.innerHTML = `<div class="message-content">${escapeHtml(message)}</div>`;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function getChatbotResponse(message) {
    const msg = message.toLowerCase();

    if (msg.match(/hello|hi|hey|greetings/)) {
        return "👋 Hello! I'm MediCare's AI assistant. How can I help you today? I can help with:\n• Booking appointments\n• Finding doctors\n• Health tips\n• Hospital information";
    }
    else if (msg.match(/appointment|book|schedule/)) {
        return "📅 To book an appointment:\n1. Go to Appointments section\n2. Click 'New Appointment'\n3. Select patient and doctor\n4. Choose date and time\n5. Click 'Schedule Appointment'\n\nWould you like me to help you book one?";
    }
    else if (msg.match(/doctor|specialist|physician/)) {
        const specialties = doctors.map(d => d.specialty).join(', ');
        return `👨‍⚕️ We have ${doctors.length} doctors specializing in: ${specialties}. You can view all doctors in the Doctors section. Which specialty are you looking for?`;
    }
    else if (msg.match(/symptom|pain|fever|cough|headache/)) {
        return "⚠️ I'm an AI assistant and cannot provide medical advice. Please consult a doctor for any health concerns. Would you like to book an appointment?";
    }
    else if (msg.match(/hours|timing|open|closed/)) {
        return "🏥 Hospital Hours:\n• Emergency: 24/7\n• OPD: 9:00 AM - 8:00 PM (Mon-Sat)\n• Pharmacy: 8:00 AM - 10:00 PM\n• Lab Services: 7:00 AM - 9:00 PM";
    }
    else if (msg.match(/fee|cost|price|consultation/)) {
        const avgFee = Math.round(doctors.reduce((sum, d) => sum + d.fee, 0) / doctors.length);
        return `💰 Consultation fees range from ₹${Math.min(...doctors.map(d => d.fee))} to ₹${Math.max(...doctors.map(d => d.fee))}. Average fee is ₹${avgFee}. Insurance accepted.`;
    }
    else if (msg.match(/bed|room|admit|admission/)) {
        const available = rooms.filter(r => r.status === 'available').length;
        return `🛏️ Currently ${available} beds/rooms available:\n• General Ward: ₹2000/day\n• Private Room: ₹5000/day\n• ICU: ₹10000/day\n\nWould you like to book a room?`;
    }
    else if (msg.match(/emergency|urgent|ambulance/)) {
        return "🚨 EMERGENCY! Please call our emergency helpline: 102 or visit the emergency department immediately. We're available 24/7.";
    }
    else if (msg.match(/thank|thanks/)) {
        return "You're welcome! 😊 Is there anything else I can help you with?";
    }
    else {
        return "I'm here to help! You can ask me about:\n• Booking appointments\n• Doctor information\n• Hospital hours\n• Room availability\n• Emergency services\n• Health tips\n\nWhat would you like to know?";
    }
}


// Utility Functions
function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.className = `toast show ${type}`;
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function initializeCharts() {
    const appointmentsCtx = document.getElementById('appointmentsChart')?.getContext('2d');
    const revenueCtx = document.getElementById('revenueChart')?.getContext('2d');

    if (appointmentsCtx) {
        appointmentsChart = new Chart(appointmentsCtx, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Appointments',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: { legend: { display: false } }
            }
        });
    }

    if (revenueCtx) {
        revenueChart = new Chart(revenueCtx, {
            type: 'bar',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                datasets: [{
                    label: 'Revenue (₹)',
                    data: [0, 0, 0, 0, 0, 0],
                    backgroundColor: '#10b981',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true
            }
        });
    }
}

function displayPrescriptions() {
    const container = document.getElementById('prescriptionsList');
    if (!container) return;

    if (!prescriptions || prescriptions.length === 0) {
        container.innerHTML = '<div class="text-center" style="padding: 2rem;">No prescriptions found</div>';
        return;
    }

    container.innerHTML = prescriptions.map(prescription => `
        <div class="appointment-card">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div>
                    <h4>${escapeHtml(prescription.patientName)}</h4>
                    <p style="color: var(--text-secondary);">Prescribed by ${escapeHtml(prescription.doctorName)}</p>
                </div>
                <span style="font-size: 0.75rem; color: var(--text-secondary);">${new Date(prescription.createdAt).toLocaleDateString()}</span>
            </div>
            <div style="margin: 1rem 0;">
                <p><strong>Diagnosis:</strong> ${escapeHtml(prescription.diagnosis)}</p>
                <p><strong>Medications:</strong></p>
                <ul style="margin-left: 1.5rem; margin-top: 0.5rem;">
                    ${prescription.medications?.map(med => `
                        <li>${escapeHtml(med.name)} - ${med.dosage} (${med.duration})</li>
                    `).join('')}
                </ul>
                <p><strong>Instructions:</strong> ${escapeHtml(prescription.instructions)}</p>
            </div>
            <button class="btn-secondary" style="width: 100%;" onclick="printPrescription('${prescription._id}')">
                <i class="fas fa-print"></i> Print Prescription
            </button>
        </div>
    `).join('');
}

function displayInvoices() {
    const container = document.getElementById('invoicesList');
    if (!container) return;

    if (!invoices || invoices.length === 0) {
        container.innerHTML = '<div class="text-center" style="padding: 2rem;">No invoices found</div>';
        return;
    }

    container.innerHTML = invoices.map(invoice => `
        <div class="appointment-card">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div>
                    <h4>${invoice.invoiceNumber || `INV${String(invoice._id).slice(-6)}`}</h4>
                    <p>${escapeHtml(invoice.patientName)}</p>
                </div>
                <span class="status-badge ${invoice.status === 'paid' ? 'status-completed' : 'status-scheduled'}">${invoice.status}</span>
            </div>
            <div style="margin: 1rem 0;">
                <p><strong>Amount:</strong> ₹${invoice.total}</p>
                <p><strong>Payment Method:</strong> ${invoice.paymentMethod}</p>
                <p><strong>Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString()}</p>
            </div>
            <button class="btn-primary" style="width: 100%;" onclick="printInvoice('${invoice._id}')">
                <i class="fas fa-print"></i> Print Invoice
            </button>
        </div>
    `).join('');
}

function displayRooms() {
    const container = document.getElementById('roomsList');
    if (!container) return;

    if (!rooms || rooms.length === 0) {
        container.innerHTML = '<div class="text-center" style="padding: 2rem;">No rooms found. Click "Add Room" to get started.</div>';
        return;
    }

    container.innerHTML = rooms.map(room => `
        <div class="room-card room-${room.status}">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h3>Room ${escapeHtml(room.number)}</h3>
                <span class="status-badge status-${room.status === 'available' ? 'scheduled' : room.status === 'occupied' ? 'completed' : 'cancelled'}">
                    ${room.status}
                </span>
            </div>
            <div style="margin: 1rem 0;">
                <p><strong>Type:</strong> ${room.type}</p>
                <p><strong>Floor:</strong> ${room.floor || 'N/A'}</p>
                <p><strong>Price:</strong> ₹${room.price}/day</p>
            </div>
            ${room.status === 'available' ? `
                <button class="btn-primary" style="width: 100%;" onclick="assignRoom('${room._id}')">
                    <i class="fas fa-bed"></i> Assign Room
                </button>
            ` : room.status === 'occupied' ? `
                <button class="btn-secondary" style="width: 100%;" onclick="vacateRoom('${room._id}')">
                    <i class="fas fa-sign-out-alt"></i> Vacate Room
                </button>
            ` : ''}
        </div>
    `).join('');
}

// Make functions globally available
window.viewPatientDetails = viewPatientDetails;
window.viewDoctorDetails = viewDoctorDetails;
window.viewPatientHistory = viewPatientHistory;
window.bookWithDoctor = bookWithDoctor;
window.completeAppointment = completeAppointment;
window.cancelAppointment = cancelAppointment;
window.viewAppointmentDetails = viewAppointmentDetails;
window.assignRoom = assignRoom;
window.vacateRoom = vacateRoom;
window.printPrescription = printPrescription;
window.printInvoice = printInvoice;
window.generateReport = generateReport;
window.addMedication = addMedication;
window.removeMedication = removeMedication;
window.openAppointmentModal = openAppointmentModal;
window.openPatientModal = openPatientModal;
window.openDoctorModal = openDoctorModal;
window.openPrescriptionModal = openPrescriptionModal;
window.openInvoiceModal = openInvoiceModal;
window.openRoomModal = openRoomModal;
window.exportInvoicesToExcel = exportInvoicesToExcel;
window.exportInvoicesToCSV = exportInvoicesToCSV;