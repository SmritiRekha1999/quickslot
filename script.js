/* ============================================================
   QuickSlot — script.js
   Improvements:
   - Toast notifications replace alert()
   - Inline field validation (no weekends, no empty fields)
   - Provider metadata shown on select
   - Slots grouped by Morning / Afternoon
   - Cleaner state management & helper extraction
   - Loading spinner on fetch
============================================================ */

/* --- Configuration ---------------------------------------- */
const CONFIG = {
  rosterUrl: "https://jsonplaceholder.typicode.com/users?_limit=10",
  clockUrl:  "https://worldtimeapi.org/api/timezone/Asia/Kolkata",
  storageKey: "quickslot-bookings",
  slotStart: 9,
  slotEnd:   17,
};

/* --- DOM Cache -------------------------------------------- */
const dom = {
  providerSelect:  document.getElementById("providerSelect"),
  dateInput:       document.getElementById("dateInput"),
  loadSlotsBtn:    document.getElementById("loadSlotsBtn"),
  slotsGrid:       document.getElementById("slotsGrid"),
  slotsHeadline:   document.getElementById("slotsHeadline"),
  slotsMeta:       document.getElementById("slotsMeta"),
  bookingsList:    document.getElementById("bookingsList"),
  bookingsBadge:   document.getElementById("bookingsBadge"),
  clearBookingsBtn:document.getElementById("clearBookingsBtn"),
  statProviders:   document.getElementById("statProviders"),
  statBookings:    document.getElementById("statBookings"),
  statClock:       document.getElementById("statClock"),
  lastSync:        document.getElementById("lastSync"),
  syncIndicator:   document.getElementById("syncIndicator"),
  providerMeta:    document.getElementById("providerMeta"),
  dateError:       document.getElementById("dateError"),
  confirmModal:    document.getElementById("confirmModal"),
  confirmTitle:    document.getElementById("confirmTitle"),
  confirmMeta:     document.getElementById("confirmMeta"),
  confirmBtn:      document.getElementById("confirmBtn"),
  notesInput:      document.getElementById("notesInput"),
  toastContainer:  document.getElementById("toastContainer"),
};

const confirmModal = new bootstrap.Modal(dom.confirmModal);

/* --- State ------------------------------------------------- */
const state = {
  providers:   [],
  nowUtc:      null,
  target:      null,
  bookings:    [],
  pendingSlot: null,
};

/* --- Toast Notifications ----------------------------------- */
function showToast(message, type = "success") {
  const icons = { success: "bi-check-circle-fill", error: "bi-x-circle-fill", info: "bi-info-circle-fill" };
  const toast = document.createElement("div");
  toast.className = `qs-toast qs-toast--${type}`;
  toast.innerHTML = `
    <i class="bi ${icons[type] || icons.info} me-2"></i>
    <span>${message}</span>
  `;
  dom.toastContainer.appendChild(toast);

  // Trigger enter animation
  requestAnimationFrame(() => toast.classList.add("qs-toast--visible"));

  setTimeout(() => {
    toast.classList.remove("qs-toast--visible");
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
  }, 3200);
}

/* --- Local Storage ---------------------------------------- */
function readBookings() {
  try {
    const stored = localStorage.getItem(CONFIG.storageKey);
    state.bookings = stored ? JSON.parse(stored) : [];
  } catch {
    state.bookings = [];
  }
}

function saveBookings() {
  localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.bookings));
  updateBookingCount();
}

function updateBookingCount() {
  const count = state.bookings.length;
  dom.statBookings.textContent = count;
  dom.bookingsBadge.textContent = count;
  dom.bookingsBadge.classList.toggle("d-none", count === 0);
}

/* --- Fetch Providers --------------------------------------- */
async function fetchProviders() {
  dom.providerSelect.disabled = true;
  dom.providerSelect.innerHTML = `<option>Loading…</option>`;

  try {
    const res  = await fetch(CONFIG.rosterUrl);
    const data = await res.json();

    state.providers = data.map((u) => ({
      id:        u.id,
      name:      u.name,
      specialty: u.company?.bs  || "General Practice",
      city:      u.address?.city || "Remote",
      email:     u.email,
    }));

    dom.statProviders.textContent = state.providers.length;
    renderProviderOptions();
  } catch (err) {
    dom.providerSelect.innerHTML = `<option>Error loading providers</option>`;
    showToast("Failed to load providers. Please refresh.", "error");
    console.error(err);
  }
}

function renderProviderOptions() {
  dom.providerSelect.disabled = false;
  dom.providerSelect.innerHTML = `<option value="">Select a provider…</option>`;
  state.providers.forEach((p) => {
    const opt = document.createElement("option");
    opt.value       = p.id;
    opt.textContent = `${p.name}`;
    dom.providerSelect.appendChild(opt);
  });
}

/* Show provider city + specialty under the dropdown */
dom.providerSelect.addEventListener("change", () => {
  const provider = state.providers.find((p) => p.id === Number(dom.providerSelect.value));
  if (provider) {
    dom.providerMeta.innerHTML = `
      <i class="bi bi-geo-alt me-1"></i>${provider.city}
      <span class="mx-2">·</span>
      <i class="bi bi-briefcase me-1"></i>${provider.specialty}
    `;
    dom.providerMeta.classList.remove("d-none");
  } else {
    dom.providerMeta.classList.add("d-none");
  }
});

/* --- Clock ------------------------------------------------ */
async function syncClock() {
  setSyncState("syncing");
  try {
    const res  = await fetch(CONFIG.clockUrl);
    const data = await res.json();
    state.nowUtc = new Date(data.datetime);
    setSyncState("ok");
  } catch {
    state.nowUtc = new Date();
    setSyncState("fallback");
  }

  dom.statClock.textContent  = state.nowUtc.toLocaleTimeString("en-IN");
  dom.lastSync.textContent   = `Synced at ${new Date().toLocaleTimeString("en-IN")}`;
}

function setSyncState(status) {
  const map = {
    syncing:  ["Connecting…",              "syncing"],
    ok:       ["Connected — live data",    "ok"],
    fallback: ["Fallback to device clock", "fallback"],
  };
  const [label, cls] = map[status];
  dom.syncIndicator.innerHTML = `<div class="sync-dot"></div><span>${label}</span>`;
  dom.syncIndicator.className = `sync-indicator sync-indicator--${cls}`;
}

/* --- Slot Helpers ----------------------------------------- */
function buildTimeSlots() {
  const slots = [];
  for (let h = CONFIG.slotStart; h <= CONFIG.slotEnd; h++) {
    ["00", "30"].forEach((m) => slots.push(`${String(h).padStart(2, "0")}:${m}`));
  }
  return slots;
}

function isSlotBooked(date, slotLabel, providerId) {
  return state.bookings.some(
    (b) => b.date === date && b.slot === slotLabel && b.providerId === providerId
  );
}

function isSlotPast(date, slotLabel) {
  const target = new Date(`${date}T${slotLabel}:00+05:30`);
  return target < (state.nowUtc || new Date());
}

function isWeekend(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return d.getDay() === 0 || d.getDay() === 6;
}

/* --- Render Slots ----------------------------------------- */
function renderSlots(providerId, date) {
  const provider = state.providers.find((p) => p.id === Number(providerId));
  if (!provider || !date) return resetSlotsPanel();

  state.target = { providerId: provider.id, providerName: provider.name, date };
  dom.slotsHeadline.textContent = provider.name;

  const allSlots = buildTimeSlots();
  const available = allSlots.filter((s) => !isSlotPast(date, s) && !isSlotBooked(date, s, provider.id));

  // Update meta count
  dom.slotsMeta.textContent = `${available.length} slot${available.length !== 1 ? "s" : ""} free`;
  dom.slotsMeta.classList.toggle("d-none", false);

  // Group into Morning / Afternoon
  const groups = {
    Morning:   allSlots.filter((s) => parseInt(s) < 12),
    Afternoon: allSlots.filter((s) => parseInt(s) >= 12),
  };

  dom.slotsGrid.innerHTML = "";

  Object.entries(groups).forEach(([label, slots]) => {
    const groupEl = document.createElement("div");
    groupEl.className = "slot-group mb-3";
    groupEl.innerHTML = `<div class="slot-group-label">${label}</div>`;

    const grid = document.createElement("div");
    grid.className = "row g-2";

    slots.forEach((slotLabel) => {
      const past   = isSlotPast(date, slotLabel);
      const booked = isSlotBooked(date, slotLabel, provider.id);
      const disabled = past || booked;
      const status = past ? "past" : booked ? "booked" : "free";

      const col  = document.createElement("div");
      col.className = "col-6 col-sm-4 col-md-3";

      const card = document.createElement("div");
      card.className = `slot-card slot-card--${status}`;
      card.innerHTML = `
        <div class="slot-time">${slotLabel}</div>
        <div class="slot-status">${past ? "Past" : booked ? "Booked" : "Available"}</div>
      `;

      if (!disabled) {
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.addEventListener("click", () => openModal(provider, date, slotLabel));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") openModal(provider, date, slotLabel);
        });
      }

      col.appendChild(card);
      grid.appendChild(col);
    });

    groupEl.appendChild(grid);
    dom.slotsGrid.appendChild(groupEl);
  });
}

function resetSlotsPanel() {
  dom.slotsHeadline.textContent = "Select Provider + Date";
  dom.slotsMeta.classList.add("d-none");
  dom.slotsGrid.innerHTML = `
    <div class="empty-state empty-state--sm">
      <i class="bi bi-calendar2-event empty-icon"></i>
      <p>Pick a provider and date to view slots.</p>
    </div>
  `;
  state.target = null;
}

/* --- Modal ------------------------------------------------ */
function openModal(provider, date, slotLabel) {
  state.pendingSlot = { provider, date, slotLabel };

  const dateObj  = new Date(date + "T00:00:00");
  const friendly = dateObj.toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" });

  dom.confirmTitle.textContent = provider.name;
  dom.confirmMeta.innerHTML = `
    <i class="bi bi-calendar3 me-1"></i>${friendly}
    <span class="mx-2">·</span>
    <i class="bi bi-clock me-1"></i>${slotLabel} IST
  `;
  dom.notesInput.value = "";
  confirmModal.show();
}

dom.confirmBtn.addEventListener("click", () => {
  if (!state.pendingSlot) return;

  const { provider, date, slotLabel } = state.pendingSlot;

  const booking = {
    id:         crypto.randomUUID(),
    providerId: provider.id,
    provider:   provider.name,
    specialty:  provider.specialty,
    date,
    slot:       slotLabel,
    notes:      dom.notesInput.value.trim(),
    bookedAt:   new Date().toISOString(),
  };

  state.bookings.push(booking);
  saveBookings();
  renderBookings();
  confirmModal.hide();

  if (state.target) {
    renderSlots(state.target.providerId, state.target.date);
  }

  showToast(`Slot booked with ${provider.name} at ${slotLabel}`, "success");
});

/* --- Render Bookings -------------------------------------- */
function renderBookings() {
  dom.bookingsList.innerHTML = "";

  if (!state.bookings.length) {
    dom.bookingsList.innerHTML = `
      <div class="empty-state">
        <i class="bi bi-calendar2 empty-icon"></i>
        <p>No bookings yet.</p>
        <span>Your confirmed slots will appear here.</span>
      </div>
    `;
    return;
  }

  const sorted = [...state.bookings].sort((a, b) =>
    `${a.date}${a.slot}`.localeCompare(`${b.date}${b.slot}`)
  );

  sorted.forEach((booking) => {
    const dateObj  = new Date(booking.date + "T00:00:00");
    const friendly = dateObj.toLocaleDateString("en-IN", { weekday: "short", month: "short", day: "numeric" });

    const card = document.createElement("div");
    card.className = "booking-card";
    card.dataset.id = booking.id;

    card.innerHTML = `
      <div class="booking-info">
        <div class="booking-name">${booking.provider}</div>
        <div class="booking-time">
          <i class="bi bi-calendar3 me-1"></i>${friendly}
          <span class="mx-1">·</span>
          <i class="bi bi-clock me-1"></i>${booking.slot}
        </div>
        ${booking.notes ? `<div class="booking-notes">"${booking.notes}"</div>` : ""}
      </div>
      <button class="btn-cancel" aria-label="Cancel booking" title="Cancel">
        <i class="bi bi-x"></i>
      </button>
    `;

    card.querySelector(".btn-cancel").addEventListener("click", () => cancelBooking(booking.id));
    dom.bookingsList.appendChild(card);
  });
}

/* --- Cancel / Clear --------------------------------------- */
function cancelBooking(id) {
  const booking = state.bookings.find((b) => b.id === id);
  state.bookings = state.bookings.filter((b) => b.id !== id);
  saveBookings();
  renderBookings();

  if (state.target) renderSlots(state.target.providerId, state.target.date);
  if (booking) showToast(`Booking with ${booking.provider} cancelled.`, "info");
}

dom.clearBookingsBtn.addEventListener("click", () => {
  if (!state.bookings.length) return;
  if (confirm("Clear all bookings?")) {
    state.bookings = [];
    saveBookings();
    renderBookings();
    if (state.target) renderSlots(state.target.providerId, state.target.date);
    showToast("All bookings cleared.", "info");
  }
});

/* --- Load Slots Button ------------------------------------ */
dom.loadSlotsBtn.addEventListener("click", async () => {
  const providerId = dom.providerSelect.value;
  const date       = dom.dateInput.value;
  let valid = true;

  // Clear previous errors
  dom.dateError.classList.add("d-none");

  if (!providerId) {
    showToast("Please select a provider.", "error");
    dom.providerSelect.focus();
    valid = false;
  }

  if (!date) {
    showFieldError(dom.dateError, "Please pick a date.");
    valid = false;
  } else if (isWeekend(date)) {
    showFieldError(dom.dateError, "Weekends are unavailable. Please choose a weekday.");
    valid = false;
  }

  if (!valid) return;

  dom.loadSlotsBtn.disabled = true;
  dom.loadSlotsBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Loading…`;

  await syncClock();
  renderSlots(providerId, date);

  dom.loadSlotsBtn.disabled = false;
  dom.loadSlotsBtn.innerHTML = `<i class="bi bi-calendar2-check me-2"></i>View Available Slots`;
});

function showFieldError(el, msg) {
  el.querySelector("span").textContent = msg;
  el.classList.remove("d-none");
}

/* --- Init ------------------------------------------------- */
async function init() {
  readBookings();
  updateBookingCount();
  renderBookings();

  const today = new Date().toISOString().split("T")[0];
  dom.dateInput.min   = today;
  dom.dateInput.value = today;

  resetSlotsPanel();

  await Promise.all([fetchProviders(), syncClock()]);
}

document.addEventListener("DOMContentLoaded", init);




