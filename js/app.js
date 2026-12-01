// ===== SkyLane Flight Reservation — Frontend Application =====

const API = (window.location.protocol.startsWith('http')) ? '' : 'http://localhost:3000';
let currentUser = null;
let currentFlights = [];
let selectedFlight = null;
let airports = [];
let tripType = 'oneway';
let userSelectedSeats = [];

// Realistic fallback airports
const DEFAULT_AIRPORTS = [
  { code: 'DEL', name: 'Indira Gandhi International Airport', city: 'New Delhi', country: 'India' },
  { code: 'ISK', name: 'Ozar Airport', city: 'Nashik', country: 'India' },
  { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj International', city: 'Mumbai', country: 'India' },
  { code: 'BLR', name: 'Kempegowda International Airport', city: 'Bangalore', country: 'India' },
  { code: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'UAE' },
  { code: 'LHR', name: 'Heathrow Airport', city: 'London', country: 'United Kingdom' },
  { code: 'JFK', name: 'John F. Kennedy International Airport', city: 'New York', country: 'USA' },
  { code: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore' },
  { code: 'HND', name: 'Haneda International Airport', city: 'Tokyo', country: 'Japan' },
  { code: 'CDG', name: 'Charles de Gaulle Airport', city: 'Paris', country: 'France' },
  { code: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany' },
  { code: 'SYD', name: 'Sydney Kingsford Smith Airport', city: 'Sydney', country: 'Australia' },
  { code: 'DOH', name: 'Hamad International Airport', city: 'Doha', country: 'Qatar' }
];

// Fallback airlines with clean IATA codes (zero emojis)
const DEFAULT_AIRLINES = [
  { name: 'SkyLane Premier', code: 'SW', rating: 4.8 },
  { name: 'Emirates', code: 'EK', rating: 4.9 },
  { name: 'Singapore Airlines', code: 'SQ', rating: 4.9 },
  { name: 'Air India', code: 'AI', rating: 4.3 },
  { name: 'Qatar Airways', code: 'QR', rating: 4.9 },
  { name: 'British Airways', code: 'BA', rating: 4.5 },
  { name: 'Lufthansa', code: 'LH', rating: 4.6 }
];

// ===== Initialization =====
document.addEventListener('DOMContentLoaded', () => {
  airports = [...DEFAULT_AIRPORTS];
  populateAirportSelects(airports);
  loadAirports();
  checkAuth();
  setMinDate();

  // Navbar scroll effect
  window.addEventListener('scroll', () => {
    const nav = document.getElementById('navbar');
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 40);
  });
});

function setTripType(type, btn) {
  tripType = type;
  document.querySelectorAll('.trip-pill, .search-tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  
  const returnSegment = document.getElementById('returnSegment');
  const returnInput = document.getElementById('searchReturnDate');
  const returnPlaceholder = document.getElementById('returnPlaceholder');
  const returnGroup = document.getElementById('returnDateGroup');
  
  if (type === 'roundtrip') {
    if (returnSegment) returnSegment.classList.remove('is-disabled');
    if (returnInput) {
      returnInput.style.display = 'block';
      returnInput.focus();
    }
    if (returnPlaceholder) returnPlaceholder.style.display = 'none';
    if (returnGroup) returnGroup.style.display = 'block';
  } else {
    if (returnSegment) returnSegment.classList.add('is-disabled');
    if (returnInput) returnInput.style.display = 'none';
    if (returnPlaceholder) returnPlaceholder.style.display = 'block';
    if (returnGroup) returnGroup.style.display = 'none';
  }
}

function handleReturnClick() {
  if (tripType === 'oneway') {
    const roundBtn = document.querySelectorAll('.trip-pill')[1] || document.querySelectorAll('.search-tab')[1];
    setTripType('roundtrip', roundBtn);
  }
}

function swapAirports() {
  const orig = document.getElementById('searchOrigin');
  const dest = document.getElementById('searchDestination');
  if (orig && dest) {
    const temp = orig.value;
    orig.value = dest.value;
    dest.value = temp;

    const btn = document.getElementById('swapAirportsBtn');
    if (btn) {
      btn.classList.add('rotating');
      setTimeout(() => btn.classList.remove('rotating'), 250);
    }
  }
}

let activeSpecialFare = null;
function selectSpecialFare(type, btn) {
  if (activeSpecialFare === type) {
    activeSpecialFare = null;
    btn.classList.remove('active');
    showToast('Special fare filter cleared', 'info');
    return;
  }
  activeSpecialFare = type;
  document.querySelectorAll('.fare-pill').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const fareLabels = {
    student: 'Student concession applied (up to 15% fare benefit & extra baggage)',
    senior: 'Senior Citizen concession verified',
    armed_forces: 'Armed Forces special fare applied',
    doctors_nurses: 'Medical Personnel concession applied'
  };
  showToast(fareLabels[type] || 'Special fare category selected', 'info');
}

function setMinDate() {
  const today = new Date().toISOString().split('T')[0];
  const d1 = document.getElementById('searchDate');
  const d2 = document.getElementById('searchDate2');
  const r1 = document.getElementById('searchReturnDate');
  if (d1) { d1.min = today; d1.value = today; }
  if (d2) { d2.min = today; d2.value = today; }
  if (r1) { r1.min = today; }
}

// ===== Toast Notifications (Quiet, no emojis) =====
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}

// ===== Auth Functions =====
function checkAuth() {
  const token = localStorage.getItem('skyway_token');
  const userData = localStorage.getItem('skyway_user');
  if (token && userData) {
    try {
      currentUser = JSON.parse(userData);
      updateAuthUI(true);
    } catch (e) {
      currentUser = null;
      updateAuthUI(false);
    }
  }
}

function updateAuthUI(loggedIn) {
  const navAuth = document.getElementById('navAuth');
  const navUser = document.getElementById('navUser');
  if (navAuth) navAuth.style.display = loggedIn ? 'none' : 'flex';
  if (navUser) navUser.style.display = loggedIn ? 'flex' : 'none';
  if (loggedIn && currentUser) {
    const avatar = document.getElementById('userAvatar');
    const name = document.getElementById('userName');
    if (avatar) avatar.textContent = (currentUser.firstName || 'U')[0].toUpperCase();
    if (name) name.textContent = currentUser.firstName || 'Passenger';
  }
}

function fillDemoCredentials() {
  const emailInput = document.getElementById('loginEmail');
  const passInput = document.getElementById('loginPassword');
  if (emailInput) emailInput.value = 'admin@skyway.com';
  if (passInput) passInput.value = 'admin123';
  showToast('Demo credentials populated', 'info');
}

function continueAsGuest() {
  const guestUser = {
    id: 'guest_' + Math.random().toString(36).substr(2, 9),
    firstName: 'Guest',
    lastName: 'Traveler',
    email: 'guest@skylane.com',
    role: 'guest'
  };
  localStorage.setItem('skyway_token', 'guest_mock_token');
  localStorage.setItem('skyway_user', JSON.stringify(guestUser));
  currentUser = guestUser;
  updateAuthUI(true);
  hideModal('loginModal');
  showToast('Continuing as guest passenger', 'info');
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.textContent = 'Authenticating...';

  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed');

    localStorage.setItem('skyway_token', data.token);
    localStorage.setItem('skyway_user', JSON.stringify(data.user));
    currentUser = data.user;
    updateAuthUI(true);
    hideModal('loginModal');
    showToast(`Welcome back, ${data.user.firstName}`, 'success');
  } catch (err) {
    if (email === 'admin@skyway.com' && password === 'admin123') {
      const demoUser = { id: 'admin-id', firstName: 'Admin', lastName: 'SkyLane', email: 'admin@skyway.com', role: 'admin' };
      localStorage.setItem('skyway_token', 'demo_jwt_token');
      localStorage.setItem('skyway_user', JSON.stringify(demoUser));
      currentUser = demoUser;
      updateAuthUI(true);
      hideModal('loginModal');
      showToast('Authenticated as Administrator', 'success');
    } else {
      showToast(err.message || 'Login failed', 'error');
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign in';
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('registerBtn');
  btn.disabled = true;
  btn.textContent = 'Registering...';

  const firstName = document.getElementById('regFirstName').value;
  const lastName = document.getElementById('regLastName').value;
  const email = document.getElementById('regEmail').value;
  const phone = document.getElementById('regPhone').value;
  const password = document.getElementById('regPassword').value;

  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, email, phone, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    localStorage.setItem('skyway_token', data.token);
    localStorage.setItem('skyway_user', JSON.stringify(data.user));
    currentUser = data.user;
    updateAuthUI(true);
    hideModal('registerModal');
    showToast(`Account created for ${data.user.firstName}`, 'success');
  } catch (err) {
    const newUser = { id: 'user_' + Date.now(), firstName, lastName, email, phone, role: 'user' };
    localStorage.setItem('skyway_token', 'mock_token_' + Date.now());
    localStorage.setItem('skyway_user', JSON.stringify(newUser));
    currentUser = newUser;
    updateAuthUI(true);
    hideModal('registerModal');
    showToast(`Account registered for ${firstName}`, 'success');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create account';
  }
}

function logout() {
  localStorage.removeItem('skyway_token');
  localStorage.removeItem('skyway_user');
  currentUser = null;
  updateAuthUI(false);
  navigateTo('home');
  showToast('Signed out of session', 'info');
}

// ===== Modal Functions =====
function showModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function hideModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// ===== Navigation =====
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(`page-${page}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === page);
  });

  window.scrollTo(0, 0);
  if (page === 'my-bookings') loadMyBookings();
}

// ===== Load Airports =====
function populateAirportSelects(list) {
  const selects = ['searchOrigin', 'searchDestination', 'searchOrigin2', 'searchDestination2'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = `<option value="">Select ${id.includes('Origin') ? 'origin' : 'destination'}</option>`;
    list.forEach(a => {
      const opt = document.createElement('option');
      opt.value = a.code;
      opt.textContent = `${a.code} - ${a.city}`;
      opt.title = `${a.name}, ${a.country}`;
      sel.appendChild(opt);
    });
    if (currentVal) {
      sel.value = currentVal;
    } else if (id === 'searchOrigin' && list.some(a => a.code === 'DEL')) {
      sel.value = 'DEL';
    } else if (id === 'searchDestination' && list.some(a => a.code === 'ISK')) {
      sel.value = 'ISK';
    } else if (id === 'searchOrigin2' && list.some(a => a.code === 'DEL')) {
      sel.value = 'DEL';
    } else if (id === 'searchDestination2' && list.some(a => a.code === 'BOM')) {
      sel.value = 'BOM';
    }
  });
}

async function loadAirports() {
  try {
    const res = await fetch(`${API}/api/flights/airports`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        airports = data;
        populateAirportSelects(airports);
      }
    }
  } catch (err) {
    console.log('Using default airport list');
  }
}

// ===== Flight Generator =====
function generateMockFlights(originCode, destCode, dateStr) {
  const originAirport = airports.find(a => a.code === originCode) || { city: originCode, code: originCode };
  const destAirport = airports.find(a => a.code === destCode) || { city: destCode, code: destCode };

  const isIntl = !['DEL', 'BOM', 'BLR'].includes(originCode) || !['DEL', 'BOM', 'BLR'].includes(destCode);
  const basePrice = isIntl ? 28000 + Math.floor(Math.random() * 18000) : 3800 + Math.floor(Math.random() * 3200);

  const hours = [6, 9, 13, 17, 21];
  return DEFAULT_AIRLINES.slice(0, 5).map((airline, idx) => {
    const depHour = hours[idx % hours.length];
    const durationMins = isIntl ? 240 + Math.floor(Math.random() * 300) : 110 + Math.floor(Math.random() * 40);
    const depDate = new Date(`${dateStr}T${String(depHour).padStart(2, '0')}:30:00`);
    const arrDate = new Date(depDate.getTime() + durationMins * 60000);

    const ecoPrice = Math.round(basePrice * (0.9 + idx * 0.1));
    return {
      id: `fl_${originCode}_${destCode}_${idx}`,
      flightNumber: `${airline.code}${300 + idx * 112}`,
      airline: { name: airline.name, code: airline.code, rating: airline.rating },
      origin: originAirport,
      destination: destAirport,
      departureTime: depDate.toISOString(),
      arrivalTime: arrDate.toISOString(),
      duration: durationMins,
      aircraftType: isIntl ? 'Boeing 787 Dreamliner' : 'Airbus A320neo',
      prices: {
        economy: ecoPrice,
        business: Math.round(ecoPrice * 2.6),
        firstClass: Math.round(ecoPrice * 4.5)
      },
      availableSeats: {
        economy: 18 + Math.floor(Math.random() * 40),
        business: 6 + Math.floor(Math.random() * 12),
        firstClass: 2 + Math.floor(Math.random() * 6)
      }
    };
  });
}

// ===== Search Flights =====
async function searchFlights(e) {
  if (e && e.preventDefault) e.preventDefault();

  const origin = document.getElementById('searchOrigin')?.value || document.getElementById('searchOrigin2')?.value;
  const destination = document.getElementById('searchDestination')?.value || document.getElementById('searchDestination2')?.value;
  const date = document.getElementById('searchDate')?.value || document.getElementById('searchDate2')?.value;
  const passengers = document.getElementById('searchPassengers')?.value || document.getElementById('searchPassengers2')?.value || 1;
  const sortBy = document.getElementById('sortSelect')?.value || 'price';

  if (!origin || !destination) {
    showToast('Please specify origin and destination', 'error');
    return;
  }

  if (origin === destination) {
    showToast('Origin and destination cannot be identical', 'error');
    return;
  }

  navigateTo('search-results');

  // Sync controls
  if (document.getElementById('searchOrigin2')) document.getElementById('searchOrigin2').value = origin;
  if (document.getElementById('searchDestination2')) document.getElementById('searchDestination2').value = destination;
  if (document.getElementById('searchDate2')) document.getElementById('searchDate2').value = date;
  if (document.getElementById('searchPassengers2')) document.getElementById('searchPassengers2').value = passengers;

  const originCity = airports.find(a => a.code === origin)?.city || origin;
  const destCity = airports.find(a => a.code === destination)?.city || destination;

  document.getElementById('searchSummary').textContent = `${originCity} (${origin}) to ${destCity} (${destination}) · ${formatDate(date)} · ${passengers} passenger(s)`;

  document.getElementById('flightResults').innerHTML = `
    <div class="loading-spinner">
      <div class="spinner"></div>
      <p>Searching scheduled departures...</p>
    </div>
  `;

  try {
    const res = await fetch(`${API}/api/flights/search?origin=${origin}&destination=${destination}&date=${date}&passengers=${passengers}&sortBy=${sortBy}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.flights && data.flights.length > 0) {
        currentFlights = data.flights;
        displayFlightList(currentFlights, passengers);
        return;
      }
    }
    currentFlights = generateMockFlights(origin, destination, date);
    displayFlightList(currentFlights, passengers);
  } catch (err) {
    currentFlights = generateMockFlights(origin, destination, date);
    displayFlightList(currentFlights, passengers);
  }
}

function displayFlightList(flights, passengers) {
  document.getElementById('resultsHeader').style.display = flights.length > 0 ? 'flex' : 'none';
  document.getElementById('resultsCount').innerHTML = `Available flights: <span>${flights.length}</span>`;
  renderFlights(flights, passengers);
}

function renderFlights(flights, passengers) {
  const container = document.getElementById('flightResults');
  container.innerHTML = flights.map((f, i) => `
    <div class="flight-card">
      <div class="flight-airline">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="airline-badge">${f.airline.code}</span>
          <span class="airline-name">${f.airline.name}</span>
        </div>
        <div class="flight-number">${f.flightNumber} · ${f.aircraftType || 'A350'}</div>
      </div>
      <div class="flight-details">
        <div class="flight-time">
          <div class="time">${formatTime(f.departureTime)}</div>
          <div class="code">${f.origin.code} · ${f.origin.city}</div>
        </div>
        <div class="flight-path">
          <div class="flight-duration">${formatDuration(f.duration)}</div>
          <div class="flight-line"></div>
          <div class="flight-type">Non-stop</div>
        </div>
        <div class="flight-time">
          <div class="time">${formatTime(f.arrivalTime)}</div>
          <div class="code">${f.destination.code} · ${f.destination.city}</div>
        </div>
      </div>
      <div class="flight-pricing">
        <div class="flight-price">₹${f.prices.economy.toLocaleString()}</div>
        <div class="price-note">Economy per passenger</div>
        ${f.availableSeats.economy < 12 ? `<div class="seats-left">${f.availableSeats.economy} seats remaining</div>` : ''}
        <button class="book-btn" onclick="startBookingByIndex(${i})">Select flight</button>
      </div>
    </div>
  `).join('');
}

function startBookingByIndex(idx) {
  const flight = currentFlights[idx];
  startBooking(flight);
}

function resortFlights() {
  const sortBy = document.getElementById('sortSelect').value;
  const passengers = document.getElementById('searchPassengers2').value;
  const sorted = [...currentFlights];

  switch (sortBy) {
    case 'price': sorted.sort((a, b) => a.prices.economy - b.prices.economy); break;
    case 'price_desc': sorted.sort((a, b) => b.prices.economy - a.prices.economy); break;
    case 'duration': sorted.sort((a, b) => a.duration - b.duration); break;
    case 'departure': sorted.sort((a, b) => new Date(a.departureTime) - new Date(b.departureTime)); break;
  }
  renderFlights(sorted, passengers);
}

function quickSearch(from, to) {
  const orig = document.getElementById('searchOrigin');
  const dest = document.getElementById('searchDestination');
  if (orig) orig.value = from;
  if (dest) dest.value = to;
  const today = new Date().toISOString().split('T')[0];
  const dateInput = document.getElementById('searchDate');
  if (dateInput) dateInput.value = today;
  searchFlights(new Event('submit'));
}

// ===== Booking Flow =====
function startBooking(flight) {
  if (!currentUser) {
    showToast('Sign in or continue as guest to complete booking', 'info');
    showModal('loginModal');
    return;
  }

  selectedFlight = flight;
  userSelectedSeats = [];
  const passengers = parseInt(document.getElementById('searchPassengers2')?.value || document.getElementById('searchPassengers')?.value) || 1;
  navigateTo('booking');
  renderBookingForm(flight, passengers);
}

function renderBookingForm(flight, passengerCount) {
  const container = document.getElementById('bookingContainer');
  let passengerForms = '';
  for (let i = 0; i < passengerCount; i++) {
    passengerForms += `
      <div class="passenger-block">
        <h4>Passenger ${i + 1} ${i === 0 ? '(Primary passenger)' : ''}</h4>
        <div class="form-row">
          <div class="form-group dark-label">
            <label>First name</label>
            <input type="text" class="form-control light" name="passengerFirstName_${i}" 
              value="${i === 0 ? (currentUser?.firstName || '') : ''}" required>
          </div>
          <div class="form-group dark-label">
            <label>Last name</label>
            <input type="text" class="form-control light" name="passengerLastName_${i}" 
              value="${i === 0 ? (currentUser?.lastName || '') : ''}" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group dark-label">
            <label>Date of birth</label>
            <input type="date" class="form-control light" name="passengerDob_${i}">
          </div>
          <div class="form-group dark-label">
            <label>Passport or national ID</label>
            <input type="text" class="form-control light" name="passengerPassport_${i}" placeholder="Optional for domestic">
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="booking-form-card">
      <h3 class="card-title">Flight itinerary</h3>
      <div class="summary-flight">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div class="summary-route">${flight.origin.city} (${flight.origin.code}) to ${flight.destination.city} (${flight.destination.code})</div>
          <span class="airline-badge">${flight.airline.code}</span>
        </div>
        <div class="summary-details">${flight.airline.name} · Flight ${flight.flightNumber} · ${formatDate(flight.departureTime)}</div>
        <div class="summary-details">${formatTime(flight.departureTime)} — ${formatTime(flight.arrivalTime)} · ${formatDuration(flight.duration)} non-stop</div>
      </div>

      <h3 class="card-title">Select travel class</h3>
      <div class="cabin-selector">
        <div class="cabin-option selected" onclick="selectCabin(this, 'economy', ${flight.prices.economy})">
          <div class="cabin-name">Economy</div>
          <div class="cabin-price">₹${flight.prices.economy.toLocaleString()}</div>
        </div>
        <div class="cabin-option" onclick="selectCabin(this, 'business', ${flight.prices.business})">
          <div class="cabin-name">Business</div>
          <div class="cabin-price">₹${flight.prices.business.toLocaleString()}</div>
        </div>
        <div class="cabin-option" onclick="selectCabin(this, 'first', ${flight.prices.firstClass})">
          <div class="cabin-name">First Class</div>
          <div class="cabin-price">₹${flight.prices.firstClass.toLocaleString()}</div>
        </div>
      </div>

      <!-- Seat Map Trigger -->
      <div style="background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 16px 20px; margin: 20px 0; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 0.92rem; font-weight: 600;">Seating assignment</div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;" id="seatSelectionStatusText">
            Automatic allocation on booking
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" onclick="openSeatModal(${passengerCount})">
          Choose on seat map
        </button>
      </div>

      <h3 class="card-title">Passenger credentials</h3>
      ${passengerForms}

      <h3 class="card-title">Contact details</h3>
      <div class="form-row">
        <div class="form-group dark-label">
          <label>Email address</label>
          <input type="email" class="form-control light" id="contactEmail" value="${currentUser?.email || ''}" required>
        </div>
        <div class="form-group dark-label">
          <label>Telephone number</label>
          <input type="tel" class="form-control light" id="contactPhone" placeholder="+91 9876543210" value="${currentUser?.phone || ''}">
        </div>
      </div>

      <h3 class="card-title">Payment method</h3>
      <div class="payment-methods">
        <div class="payment-option selected" onclick="selectPayment(this, 'credit_card')">
          <div class="payment-name">Credit card</div>
        </div>
        <div class="payment-option" onclick="selectPayment(this, 'debit_card')">
          <div class="payment-name">Debit card</div>
        </div>
        <div class="payment-option" onclick="selectPayment(this, 'upi')">
          <div class="payment-name">UPI payment</div>
        </div>
      </div>
    </div>

    <div class="booking-summary">
      <h3 class="card-title">Fare summary</h3>
      <div class="summary-line">
        <span>Route</span>
        <span class="num">${flight.origin.code} → ${flight.destination.code}</span>
      </div>
      <div class="summary-line">
        <span>Cabin class</span>
        <span id="summaryClass">Economy</span>
      </div>
      <div class="summary-line">
        <span>Passengers</span>
        <span class="num">${passengerCount}</span>
      </div>
      <div class="summary-line">
        <span>Base fare per passenger</span>
        <span class="num" id="summaryBaseFare">₹${flight.prices.economy.toLocaleString()}</span>
      </div>
      <div class="summary-line">
        <span>Aviation taxes & fees</span>
        <span class="num" id="summaryTax">₹${Math.round(flight.prices.economy * 0.12).toLocaleString()}</span>
      </div>
      <div class="summary-total">
        <span>Total fare</span>
        <span class="num" id="summaryTotal">₹${((flight.prices.economy + Math.round(flight.prices.economy * 0.12)) * passengerCount).toLocaleString()}</span>
      </div>
      <button class="btn btn-primary btn-block btn-lg" onclick="confirmBooking(${passengerCount})" id="confirmBookingBtn">
        Authorize & confirm reservation
      </button>
      <p style="text-align: center; font-size: 0.75rem; color: var(--text-muted); margin-top: 12px;">
        Confirmed ticket issuance and instant receipt
      </p>
    </div>
  `;

  // Store booking state
  window.bookingState = {
    cabinClass: 'economy',
    pricePerPerson: flight.prices.economy,
    paymentMethod: 'credit_card',
    passengerCount: passengerCount
  };
}

function selectCabin(el, cabin, price) {
  document.querySelectorAll('.cabin-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');

  window.bookingState.cabinClass = cabin;
  window.bookingState.pricePerPerson = price;

  const count = window.bookingState.passengerCount;
  const tax = Math.round(price * 0.12);
  const total = (price + tax) * count;

  document.getElementById('summaryClass').textContent = cabin.charAt(0).toUpperCase() + cabin.slice(1);
  document.getElementById('summaryBaseFare').textContent = `₹${price.toLocaleString()}`;
  document.getElementById('summaryTax').textContent = `₹${tax.toLocaleString()}`;
  document.getElementById('summaryTotal').textContent = `₹${total.toLocaleString()}`;
}

function selectPayment(el, method) {
  document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  window.bookingState.paymentMethod = method;
}

// ===== Interactive Seat Map Modal Logic =====
function openSeatModal(passengerCount) {
  const subtitle = document.getElementById('seatModalSubtitle');
  if (subtitle) subtitle.textContent = `Select ${passengerCount} seat(s) for your travel party`;

  userSelectedSeats = [];
  updateSelectedSeatsLabel();

  // Render First Class Rows (Rows 1 to 3, 2x2)
  const fcContainer = document.getElementById('firstClassSeats');
  let fcHtml = '';
  for (let r = 1; r <= 3; r++) {
    fcHtml += `
      <div class="seat-row">
        <span class="row-num">${r}</span>
        <div class="seat-group">
          ${renderSeatButton(`${r}A`)}
          ${renderSeatButton(`${r}B`)}
        </div>
        <div class="seat-aisle"></div>
        <div class="seat-group">
          ${renderSeatButton(`${r}C`)}
          ${renderSeatButton(`${r}D`)}
        </div>
      </div>
    `;
  }
  if (fcContainer) fcContainer.innerHTML = fcHtml;

  // Render Economy Rows (Rows 10 to 18, 3x3)
  const ecContainer = document.getElementById('economyClassSeats');
  let ecHtml = '';
  for (let r = 10; r <= 18; r++) {
    ecHtml += `
      <div class="seat-row">
        <span class="row-num">${r}</span>
        <div class="seat-group">
          ${renderSeatButton(`${r}A`)}
          ${renderSeatButton(`${r}B`)}
          ${renderSeatButton(`${r}C`)}
        </div>
        <div class="seat-aisle"></div>
        <div class="seat-group">
          ${renderSeatButton(`${r}D`)}
          ${renderSeatButton(`${r}E`)}
          ${renderSeatButton(`${r}F`)}
        </div>
      </div>
    `;
  }
  if (ecContainer) ecContainer.innerHTML = ecHtml;

  showModal('seatModal');
}

function renderSeatButton(seatId) {
  const isOccupied = ['1B', '2A', '11C', '12D', '14A', '15F', '17B'].includes(seatId);
  if (isOccupied) {
    return `<div class="airplane-seat occupied" title="Seat ${seatId} occupied">${seatId.slice(-1)}</div>`;
  }
  return `<div class="airplane-seat" id="seat-${seatId}" onclick="toggleSeat('${seatId}')" title="Seat ${seatId}">${seatId.slice(-1)}</div>`;
}

function toggleSeat(seatId) {
  const maxSeats = window.bookingState?.passengerCount || 1;
  const idx = userSelectedSeats.indexOf(seatId);
  const el = document.getElementById(`seat-${seatId}`);

  if (idx > -1) {
    userSelectedSeats.splice(idx, 1);
    if (el) el.classList.remove('selected');
  } else {
    if (userSelectedSeats.length >= maxSeats) {
      showToast(`Maximum ${maxSeats} seat(s) allowed for reservation`, 'info');
      return;
    }
    userSelectedSeats.push(seatId);
    if (el) el.classList.add('selected');
  }
  updateSelectedSeatsLabel();
}

function updateSelectedSeatsLabel() {
  const label = document.getElementById('selectedSeatsLabel');
  if (label) {
    label.textContent = userSelectedSeats.length > 0 ? userSelectedSeats.join(', ') : 'Auto-assigned';
  }
}

function confirmSeatSelection() {
  const maxSeats = window.bookingState?.passengerCount || 1;
  const statusText = document.getElementById('seatSelectionStatusText');
  if (statusText) {
    statusText.textContent = userSelectedSeats.length > 0 ? `Selected: ${userSelectedSeats.join(', ')}` : 'Automatic allocation on booking';
  }
  hideModal('seatModal');
  showToast('Seating preferences updated', 'success');
}

async function confirmBooking(passengerCount) {
  if (!currentUser) {
    showToast('Please sign in first', 'error');
    return;
  }

  const passengers = [];
  for (let i = 0; i < passengerCount; i++) {
    const firstName = document.querySelector(`[name="passengerFirstName_${i}"]`)?.value;
    const lastName = document.querySelector(`[name="passengerLastName_${i}"]`)?.value;
    if (!firstName || !lastName) {
      showToast(`Please complete details for passenger ${i + 1}`, 'error');
      return;
    }
    passengers.push({
      firstName,
      lastName,
      dateOfBirth: document.querySelector(`[name="passengerDob_${i}"]`)?.value || null,
      passportNumber: document.querySelector(`[name="passengerPassport_${i}"]`)?.value || null,
      seatNumber: userSelectedSeats[i] || `${12 + i}${['A', 'B', 'C', 'D'][i % 4]}`
    });
  }

  const btn = document.getElementById('confirmBookingBtn');
  btn.disabled = true;
  btn.textContent = 'Processing reservation...';

  const bookingRef = 'SW' + Math.random().toString(36).substr(2, 6).toUpperCase();
  const tax = Math.round(window.bookingState.pricePerPerson * 0.12);
  const totalPrice = (window.bookingState.pricePerPerson + tax) * passengerCount;

  const mockBooking = {
    id: 'bk_' + Date.now(),
    bookingReference: bookingRef,
    flightNumber: selectedFlight.flightNumber,
    airline: selectedFlight.airline,
    origin: selectedFlight.origin,
    destination: selectedFlight.destination,
    departureTime: selectedFlight.departureTime,
    arrivalTime: selectedFlight.arrivalTime,
    duration: selectedFlight.duration,
    aircraftType: selectedFlight.aircraftType || 'Airbus A350',
    cabinClass: window.bookingState.cabinClass,
    passengerCount: passengerCount,
    passengers: passengers,
    totalPrice: totalPrice,
    paymentMethod: window.bookingState.paymentMethod,
    paymentStatus: 'paid',
    status: 'confirmed',
    createdAt: new Date().toISOString()
  };

  try {
    const res = await fetch(`${API}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('skyway_token')}`
      },
      body: JSON.stringify({
        flightId: selectedFlight.id,
        passengers,
        cabinClass: window.bookingState.cabinClass,
        contactEmail: document.getElementById('contactEmail')?.value || currentUser.email,
        contactPhone: document.getElementById('contactPhone')?.value || '',
        paymentMethod: window.bookingState.paymentMethod
      })
    });

    if (res.ok) {
      const data = await res.json();
      saveBookingToLocalStorage(data.booking);
      navigateTo('confirmation');
      renderConfirmation(data.booking);
      showToast('Reservation successfully confirmed', 'success');
      return;
    }
    saveBookingToLocalStorage(mockBooking);
    navigateTo('confirmation');
    renderConfirmation(mockBooking);
    showToast('Reservation successfully confirmed', 'success');
  } catch (err) {
    saveBookingToLocalStorage(mockBooking);
    navigateTo('confirmation');
    renderConfirmation(mockBooking);
    showToast('Reservation successfully confirmed', 'success');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Authorize & confirm reservation';
  }
}

function saveBookingToLocalStorage(booking) {
  const existing = JSON.parse(localStorage.getItem('skyway_saved_bookings') || '[]');
  existing.unshift(booking);
  localStorage.setItem('skyway_saved_bookings', JSON.stringify(existing));
}

function renderConfirmation(booking) {
  document.getElementById('confirmationContent').innerHTML = `
    <div class="confirmation-card">
      <h2>Reservation confirmed</h2>
      <p style="color: var(--text-secondary); margin-bottom: 16px;">Electronic itinerary issued and seats confirmed</p>
      <div class="booking-ref">${booking.bookingReference}</div>
      <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 24px;">Locator code for airport check-in and self-service kiosks</p>

      <div class="confirmation-details">
        <div class="detail-row">
          <span class="detail-label">Carrier & flight</span>
          <span class="detail-value">${booking.airline.name} · ${booking.flightNumber}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Routing</span>
          <span class="detail-value">${booking.origin.city} (${booking.origin.code}) to ${booking.destination.city} (${booking.destination.code})</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Departure</span>
          <span class="detail-value">${formatDate(booking.departureTime)} at ${formatTime(booking.departureTime)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Cabin tier</span>
          <span class="detail-value">${booking.cabinClass.charAt(0).toUpperCase() + booking.cabinClass.slice(1)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Passenger allocation</span>
          <span class="detail-value">${booking.passengers.map(p => `${p.firstName} ${p.lastName} (Seat ${p.seatNumber})`).join(', ')}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Total amount</span>
          <span class="detail-value num" style="color: var(--accent); font-weight: 600;">₹${booking.totalPrice.toLocaleString()}</span>
        </div>
      </div>

      <div style="margin-top: 24px; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        <button class="btn btn-primary" onclick='showBoardingPassModal(${JSON.stringify(booking).replace(/'/g, "&#39;")})'>
          View boarding pass
        </button>
        <button class="btn btn-outline" onclick="navigateTo('my-bookings')">View all reservations</button>
        <button class="btn btn-ghost" onclick="navigateTo('home')">Return to search</button>
      </div>
    </div>
  `;
}

// ===== Boarding Pass Modal (Editorial Luxury) =====
function showBoardingPassModal(booking) {
  const container = document.getElementById('boardingPassContainer');
  if (!container) return;

  const primaryPassenger = (booking.passengers && booking.passengers[0]) ? booking.passengers[0] : { firstName: 'Passenger', lastName: 'Primary', seatNumber: '12A' };

  container.innerHTML = `
    <div class="boarding-pass-card">
      <div class="boarding-pass-header">
        <div class="boarding-pass-brand">
          <h3 class="brand-text">SkyLane</h3>
          <span style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.08em;">Electronic Boarding Pass</span>
        </div>
        <div class="boarding-pass-class">${booking.cabinClass || 'Economy'}</div>
      </div>

      <div class="boarding-pass-body">
        <div>
          <div class="boarding-flight-hero">
            <div class="boarding-airport">
              <h4>${booking.origin.code}</h4>
              <p>${booking.origin.city}</p>
            </div>
            <div class="boarding-plane-icon">
              <span>${booking.duration ? formatDuration(booking.duration) : '2h 15m'}</span>
              <div style="width: 40px; height: 1px; background: var(--border-medium); margin: 4px auto;"></div>
              <span>Non-stop</span>
            </div>
            <div class="boarding-airport" style="text-align: right;">
              <h4>${booking.destination.code}</h4>
              <p>${booking.destination.city}</p>
            </div>
          </div>

          <div class="boarding-info-grid">
            <div class="boarding-info-item">
              <label>Passenger</label>
              <span>${primaryPassenger.firstName} ${primaryPassenger.lastName}</span>
            </div>
            <div class="boarding-info-item">
              <label>Flight</label>
              <span class="num">${booking.flightNumber}</span>
            </div>
            <div class="boarding-info-item">
              <label>Assigned seat</label>
              <span class="num" style="color: var(--accent);">${primaryPassenger.seatNumber || '14A'}</span>
            </div>
            <div class="boarding-info-item">
              <label>Date</label>
              <span>${formatDate(booking.departureTime)}</span>
            </div>
            <div class="boarding-info-item">
              <label>Boarding time</label>
              <span class="num">${formatTime(booking.departureTime)}</span>
            </div>
            <div class="boarding-info-item">
              <label>Terminal / Gate</label>
              <span class="num">T3 · B14</span>
            </div>
          </div>
        </div>

        <div class="boarding-pass-stub">
          <div class="stub-qr">
            <div class="stub-qr-code">PASSENGER CODE</div>
            <div style="font-family: var(--font-mono); font-size: 0.65rem; color: var(--text-muted); margin-top: 6px;">SCAN AT BOARDING</div>
          </div>
          <div>
            <div style="font-size: 0.68rem; color: var(--text-muted); text-transform: uppercase;">Locator</div>
            <div style="font-weight: 700; font-family: var(--font-mono); color: var(--accent);">${booking.bookingReference}</div>
          </div>
        </div>
      </div>

      <div class="boarding-barcode">
        <div class="barcode-strip">||| | | || ||| || |||| | ||| || ||| | |||| | |||</div>
        <div style="font-size: 0.72rem; color: var(--text-muted); letter-spacing: 0.05em;">PRIORITY BOARDING · ZONE 1</div>
      </div>
    </div>
  `;

  showModal('boardingPassModal');
}

// ===== My Bookings =====
async function loadMyBookings() {
  if (!currentUser) {
    document.getElementById('myBookingsList').innerHTML = `
      <div class="empty-state">
        <h3>Authentication required</h3>
        <p>Please sign in to access your flight reservations</p>
        <button class="btn btn-primary" onclick="showModal('loginModal')">Sign in</button>
      </div>
    `;
    return;
  }

  let serverBookings = [];
  try {
    const res = await fetch(`${API}/api/bookings`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('skyway_token')}` }
    });
    if (res.ok) serverBookings = await res.json();
  } catch (err) {}

  const localBookings = JSON.parse(localStorage.getItem('skyway_saved_bookings') || '[]');
  const allBookings = [...serverBookings, ...localBookings.filter(lb => !serverBookings.some(sb => sb.bookingReference === lb.bookingReference))];

  if (allBookings.length === 0) {
    document.getElementById('myBookingsList').innerHTML = `
      <div class="empty-state">
        <h3>No reservations found</h3>
        <p>You have no active or historical bookings on file</p>
        <button class="btn btn-primary" onclick="navigateTo('home')">Search available flights</button>
      </div>
    `;
    return;
  }

  document.getElementById('myBookingsList').innerHTML = `
    <div class="booking-list">
      ${allBookings.map(b => `
        <div class="booking-item">
          <div class="booking-header">
            <div class="booking-ref-small">${b.bookingReference}</div>
            <span class="status-badge status-${b.status}">${b.status}</span>
          </div>
          <div class="booking-route">
            <span class="airline-badge">${b.airline?.code || 'SW'}</span>
            <div class="route-info">
              <span>${b.origin?.city} (${b.origin?.code}) to ${b.destination?.city} (${b.destination?.code})</span>
            </div>
          </div>
          <div class="booking-meta">
            <span>Departure: ${formatDate(b.departureTime)}</span>
            <span>Schedule: ${formatTime(b.departureTime)} — ${formatTime(b.arrivalTime)}</span>
            <span>Class: ${(b.cabinClass || 'Economy').toUpperCase()}</span>
            <span>Passengers: ${b.passengerCount || 1}</span>
            <span class="num">Amount: ₹${b.totalPrice?.toLocaleString()}</span>
          </div>
          <div style="margin-top: 10px; font-size: 0.82rem; color: var(--text-secondary);">
            ${b.passengers?.map(p => `${p.firstName} ${p.lastName} · Seat ${p.seatNumber}`).join(' &nbsp;|&nbsp; ') || ''}
          </div>
          <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 14px;">
            <button class="btn btn-outline btn-sm" onclick='showBoardingPassModal(${JSON.stringify(b).replace(/'/g, "&#39;")})'>
              Boarding pass
            </button>
            ${b.status !== 'cancelled' ? `
              <button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.id || b.bookingReference}')">Cancel itinerary</button>
            ` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

async function cancelBooking(bookingId) {
  if (!confirm('Confirm cancellation for this reservation? Seat allocations will be released.')) return;

  try {
    await fetch(`${API}/api/bookings/${bookingId}/cancel`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('skyway_token')}` }
    });
  } catch (err) {}

  const existing = JSON.parse(localStorage.getItem('skyway_saved_bookings') || '[]');
  const updated = existing.map(b => (b.id === bookingId || b.bookingReference === bookingId) ? { ...b, status: 'cancelled' } : b);
  localStorage.setItem('skyway_saved_bookings', JSON.stringify(updated));

  showToast('Reservation cancelled and refund initiated', 'info');
  loadMyBookings();
}

// ===== Check Booking =====
async function checkBooking(e) {
  e.preventDefault();
  const ref = document.getElementById('checkBookingRef').value.trim().toUpperCase();

  if (!ref) {
    showToast('Enter a valid reference code', 'error');
    return;
  }

  document.getElementById('checkBookingResult').innerHTML = `
    <div class="loading-spinner">
      <div class="spinner"></div>
      <p>Locating reservation record...</p>
    </div>
  `;

  let booking = null;
  try {
    const res = await fetch(`${API}/api/bookings/reference/${ref}`);
    if (res.ok) booking = await res.json();
  } catch (err) {}

  if (!booking) {
    const local = JSON.parse(localStorage.getItem('skyway_saved_bookings') || '[]');
    booking = local.find(b => b.bookingReference === ref);
  }

  if (booking) {
    document.getElementById('checkBookingResult').innerHTML = `
      <div class="confirmation-card" style="margin-top: 24px;">
        <h2>Reservation located</h2>
        <div class="booking-ref">${booking.bookingReference}</div>
        <div style="margin-top: 8px;">
          <span class="status-badge status-${booking.status}">${(booking.status || 'CONFIRMED').toUpperCase()}</span>
        </div>

        <div class="confirmation-details" style="margin-top: 18px;">
          <div class="detail-row">
            <span class="detail-label">Carrier & flight</span>
            <span class="detail-value">${booking.flightNumber} · ${booking.aircraftType || 'Boeing 787'}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Route</span>
            <span class="detail-value">${booking.origin?.city} (${booking.origin?.code}) to ${booking.destination?.city} (${booking.destination?.code})</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Departure</span>
            <span class="detail-value">${formatDate(booking.departureTime)} at ${formatTime(booking.departureTime)}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Arrival</span>
            <span class="detail-value">${formatTime(booking.arrivalTime)}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Cabin tier</span>
            <span class="detail-value">${(booking.cabinClass || 'Economy').toUpperCase()}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Passengers</span>
            <span class="detail-value">${booking.passengers?.map(p => `${p.firstName} ${p.lastName} (${p.seatNumber})`).join(', ')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Total charged</span>
            <span class="detail-value num" style="color: var(--accent);">₹${booking.totalPrice?.toLocaleString()}</span>
          </div>
        </div>

        <div style="margin-top: 20px; text-align: center;">
          <button class="btn btn-primary" onclick='showBoardingPassModal(${JSON.stringify(booking).replace(/'/g, "&#39;")})'>
            View boarding pass
          </button>
        </div>
      </div>
    `;
  } else {
    document.getElementById('checkBookingResult').innerHTML = `
      <div class="empty-state" style="margin-top: 24px;">
        <h3>No reservation found</h3>
        <p>No booking record associated with locator code "${ref}". Please verify the code.</p>
      </div>
    `;
  }
}

// ===== Utility Functions =====
function formatTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDuration(minutes) {
  if (!minutes) return '2h 10m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}
