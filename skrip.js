Abdurasulov:
(() => {
  "use strict";

  const HOURLY_RATE = 200000;
  const BOOKINGS_KEY = "arena_pro_bookings_v1";
  const THEME_KEY = "arena_pro_theme";
  const THEMES = ["emerald", "gold", "royal", "crimson", "violet", "daylight"];
  const TIME_SLOTS = Array.from({ length: 16 }, (_, index) => {
    const start = (index + 8) % 24;
    const end = (start + 1) % 24;
    return `${String(start).padStart(2, "0")}:00 - ${String(end).padStart(2, "0")}:00`;
  });
  const $ = (selector) => document.querySelector(selector);
  const themeButtons = [...document.querySelectorAll("[data-theme-option]")];
  let activeTheme = "emerald";
  let toastTimer;
  let priceFrame = 0;

  function showToast(message, isError = false) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast${isError ? " error" : ""} show`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function setTheme(theme) {
    if (!THEMES.includes(theme)) return;
    activeTheme = theme;
    document.documentElement.dataset.theme = theme;
    themeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.themeOption === theme));
    });
  }

  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    const initialTheme = THEMES.includes(savedTheme)
      ? savedTheme
      : savedTheme === "light" ? "daylight" : "emerald";
    setTheme(initialTheme);
  } catch (error) {
    console.error("Mavzu sozlamasini o‘qib bo‘lmadi:", error);
    setTheme("emerald");
  }

  themeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextTheme = button.dataset.themeOption;
      if (!THEMES.includes(nextTheme) || nextTheme === activeTheme) return;
      activeTheme = nextTheme;
      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch (error) {
        console.error("Mavzu sozlamasini saqlab bo‘lmadi:", error);
        showToast("Mavzu saqlanmadi. Brauzer xotirasi mavjudligini tekshiring.", true);
      }
      requestAnimationFrame(() => setTheme(nextTheme));
    });
  });

  const dateInput = $("#bookingDate");
  const slotsGrid = $("#timeSlotsGrid");
  const bookingForm = $("#bookingForm");
  if (!dateInput || !slotsGrid || !bookingForm) return;

  const selectedSlotDisplay = $("#selectedSlotDisplay");
  const durationSelect = $("#durationSelect");
  const team1Input = $("#team1Input");
  const team2Input = $("#team2Input");
  const phoneInput = $("#phoneInput");
  const playersInput = $("#playersPerTeam");
  const bookingsContainer = $("#bookingsContainer");
  const bookingCount = $("#totalBookingsCount");
  let selectedSlotIndex = null;
  let selectedDuration = 0;
  let bookings = [];

  function loadBookings() {
    try {
      const parsed = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]");
      if (!Array.isArray(parsed)) throw new TypeError("Bandlar ro‘yxati massiv emas.");
      return parsed.filter((item) =>
        item && typeof item.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        Number.isInteger(item.startSlotIndex) && Number.isInteger(item.duration) &&
        item.startSlotIndex >= 0 && item.duration > 0
      );
    } catch (error) {
      console.error("Band qilingan o‘yinlarni o‘qib bo‘lmadi:", error);
      showToast("Saqlangan bandlarni o‘qib bo‘lmadi. Brauzer xotirasini tekshiring.", true);
      return [];
    }
  }

  function saveBookings() {
    try {
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
      return true;
    } catch (error) {
      console.error("Band qilingan o‘yinni saqlab bo‘lmadi:", error);
      showToast("Bandni saqlab bo‘lmadi. Brauzer xotirasi mavjudligini tekshiring.", true);
      return false;
    }
  }

  function formatMoney(amount) {
    return `${Math.round(amount).toLocaleString("uz-UZ")} so‘m`;
  }

  function todayString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2,

"0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function duration() {
    return Number.parseInt(durationSelect.value, 10) || 1;
  }

  function playersPerTeam() {
    const parsed = Number.parseInt(playersInput.value, 10);
    return Math.min(11, Math.max(3, Number.isNaN(parsed) ? 5 : parsed));
  }

  function updatePrices() {
    const total = HOURLY_RATE * duration();
    const split = total / 2;
    const perPlayer = split / playersPerTeam();
    const values = {
      "#formTotalPrice": formatMoney(total),
      "#formSplitPrice": formatMoney(split),
      "#formPerPlayerPrice": formatMoney(perPlayer)
    };
    Object.entries(values).forEach(([selector, value]) => {
      const element = $(selector);
      if (element) element.textContent = value;
    });
  }

  function schedulePriceUpdate() {
    if (priceFrame) return;
    priceFrame = requestAnimationFrame(() => {
      priceFrame = 0;
      updatePrices();
    });
  }

  function isBooked(date, slotIndex) {
    return bookings.some((item) => item.date === date &&
      slotIndex >= item.startSlotIndex && slotIndex < item.startSlotIndex + item.duration);
  }

  function renderSlots() {
    const date = dateInput.value;
    const fragment = document.createDocumentFragment();

    TIME_SLOTS.forEach((label, index) => {
      const booked = isBooked(date, index);
      const selected = selectedSlotIndex !== null &&
        index >= selectedSlotIndex && index < selectedSlotIndex + selectedDuration;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.slotIndex = String(index);
      button.className = `slot-btn ${booked ? "booked" : selected ? "selected" : "available"}`;
      button.disabled = booked;
      button.setAttribute("aria-label", `${label}: ${booked ? "Band" : selected ? "Tanlangan" : "Bo‘sh"}`);

      const time = document.createElement("span");
      time.className = "slot-time";
      time.textContent = label;
      const status = document.createElement("span");
      status.className = "slot-status";
      status.textContent = booked ? "Band" : selected ? "Tanlangan" : "Bo‘sh";
      button.append(time, status);

      if (!booked) button.addEventListener("click", () => selectSlot(index));
      fragment.append(button);
    });
    slotsGrid.replaceChildren(fragment);
  }

  function selectSlot(startIndex) {
    const hours = duration();
    if (startIndex + hours > TIME_SLOTS.length) {
      showToast("Tanlangan vaqt 00:00 dan oshib ketadi. Boshqa vaqt tanlang.", true);
      return;
    }
    for (let index = startIndex; index < startIndex + hours; index += 1) {
      if (isBooked(dateInput.value, index)) {
        showToast("Tanlangan oraliqda band soat bor. Boshqa vaqt tanlang.", true);
        return;
      }
    }
    const previousStart = selectedSlotIndex;
    const previousDuration = selectedDuration;
    selectedSlotIndex = startIndex;
    selectedDuration = hours;
    updateSelectionSlots(previousStart, previousDuration, startIndex, hours);
    const start = TIME_SLOTS[startIndex].slice(0, 5);
    const end = TIME_SLOTS[startIndex + hours - 1].slice(-5);
    selectedSlotDisplay.value = `${start} - ${end} (${hours} soat)`;
  }

  function updateSlotState(index) {
    const button = slotsGrid.children[index];
    if (!button) return;
    const booked = isBooked(dateInput.value, index);
    const selected = selectedSlotIndex !== null &&
      index >= selectedSlotIndex && index < selectedSlotIndex + selectedDuration;
    const status = button.querySelector(".slot-status");
    button.className = `slot-btn ${booked ? "booked" : selected ? "selected" : "available"}`;
    button.disabled = booked;
    button.setAttribute("aria-label", `${TIME_SLOTS[index]}: ${booked ? "Band" : selected ? "Tanlangan" : "Bo‘sh"}`);
    status.textContent = booked ? "Band" : selected ? "Tanlangan" : "Bo‘sh";
  }

  function updateSelectionSlots(previousStart, previousDuration, nextStart, nextDuration) {
    const changedSlots = new Set();
    if (previousStart !== null) {
      for (let index =


previousStart; index < previousStart + previousDuration; index += 1) changedSlots.add(index);
    }
    if (nextStart !== null) {
      for (let index = nextStart; index < nextStart + nextDuration; index += 1) changedSlots.add(index);
    }
    changedSlots.forEach(updateSlotState);
  }

  function clearSelection() {
    if (selectedSlotIndex === null) return;
    const previousStart = selectedSlotIndex;
    const previousDuration = selectedDuration;
    selectedSlotIndex = null;
    selectedDuration = 0;
    selectedSlotDisplay.value = "";
    updateSelectionSlots(previousStart, previousDuration, null, 0);
  }

  function createBookingCard(item) {
    const card = document.createElement("article");
    card.className = "booking-card";
    const top = document.createElement("div");
    top.className = "b-card-top";
    const date = document.createElement("strong");
    date.textContent = item.date;
    const dateLabel = document.createElement("span");
    dateLabel.append(document.createTextNode("📅 "), date);
    const timeLabel = document.createElement("span");
    timeLabel.className = "b-time-pill";
    timeLabel.textContent = item.timeRange;
    top.append(dateLabel, timeLabel);

    const match = document.createElement("div");
    match.className = "match-versus";
    const teamOne = document.createElement("div");
    teamOne.className = "team-block";
    const teamOneName = document.createElement("span");
    teamOneName.className = "team-name";
    teamOneName.textContent = item.team1;
    const teamOneShare = document.createElement("span");
    teamOneShare.className = "team-share";
    teamOneShare.textContent = formatMoney(item.splitPrice);
    teamOne.append(teamOneName, teamOneShare);
    const versus = document.createElement("span");
    versus.className = "vs-badge";
    versus.textContent = "VS";
    const teamTwo = document.createElement("div");
    teamTwo.className = "team-block right";
    const teamTwoName = document.createElement("span");
    teamTwoName.className = "team-name";
    teamTwoName.textContent = item.team2;
    const teamTwoShare = document.createElement("span");
    teamTwoShare.className = "team-share";
    teamTwoShare.textContent = formatMoney(item.splitPrice);
    teamTwo.append(teamTwoName, teamTwoShare);
    match.append(teamOne, versus, teamTwo);

    const footer = document.createElement("div");
    footer.className = "b-card-footer";
    const details = document.createElement("div");
    const total = document.createElement("span");
    total.className = "b-total";
    total.textContent = `Jami: ${formatMoney(item.totalPrice)}`;
    const phone = document.createElement("strong");
    phone.textContent = item.phone;
    details.append(total, document.createElement("br"), phone);
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn-cancel";
    cancel.dataset.cancelBooking = item.id;
    cancel.textContent = "Bekor qilish";
    footer.append(details, cancel);
    card.append(top, match, footer);
    return card;
  }

  function renderBookings() {
    bookingCount.textContent = `${bookings.length} ta o‘yin`;
    const fragment = document.createDocumentFragment();
    if (!bookings.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const icon = document.createElement("i");
      icon.className = "ri-calendar-close-line";
      const heading = document.createElement("h3");
      heading.textContent = "Hozircha band qilingan o‘yinlar yo‘q";
      const message = document.createElement("p");
      message.textContent = "Jadvaldan bo‘sh vaqt tanlab, birinchi o‘yinni band qiling!";
      empty.append(icon, heading, message);
      fragment.append(empty);
      bookingsContainer.replaceChildren(fragment);
      return;
    }
    [...bookings]
      .sort((a, b) => a.date.localeCompare(b.date) || a.startSlotIndex - b.startSlotIndex)
      .forEach((item) => fragment.append(createBookingCard(item)));
    bookingsContainer.replaceChildren(fragment);
  }

  dateInput.value =

todayString();
  dateInput.min = todayString();
  bookings = loadBookings();
  updatePrices();
  renderSlots();
  renderBookings();

  dateInput.addEventListener("change", () => {
    selectedSlotIndex = null;
    selectedDuration = 0;
    selectedSlotDisplay.value = "";
    renderSlots();
  });

  durationSelect.addEventListener("change", () => {
    schedulePriceUpdate();
    if (selectedSlotIndex !== null) {
      const previousSelection = selectedSlotIndex;
      clearSelection();
      selectSlot(previousSelection);
    }
  });

  playersInput.addEventListener("input", schedulePriceUpdate);
  bookingsContainer.addEventListener("click", (event) => {
    const cancelButton = event.target.closest("[data-cancel-booking]");
    if (!cancelButton) return;
    const id = cancelButton.dataset.cancelBooking;
    if (!window.confirm("Haqiqatan ham ushbu o‘yin bandini bekor qilmoqchimisiz?")) return;
    const previousBookings = bookings;
    const canceledBooking = bookings.find((item) => item.id === id);
    bookings = bookings.filter((item) => item.id !== id);
    if (!saveBookings()) {
      bookings = previousBookings;
      return;
    }
    if (canceledBooking && canceledBooking.date === dateInput.value) {
      for (let index = canceledBooking.startSlotIndex; index < canceledBooking.startSlotIndex + canceledBooking.duration; index += 1) {
        updateSlotState(index);
      }
    }
    renderBookings();
    showToast("O‘yin bandi bekor qilindi.");
  });

  bookingForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!dateInput.value) {
      showToast("Iltimos, o‘yin kunini tanlang.", true);
      dateInput.focus();
      return;
    }
    if (selectedSlotIndex === null) {
      showToast("Iltimos, avval jadvaldan o‘yin vaqtini tanlang.", true);
      return;
    }
    const date = dateInput.value;
    const hours = duration();
    if (selectedSlotIndex + hours > TIME_SLOTS.length ||
        Array.from({ length: hours }, (_, offset) => isBooked(date, selectedSlotIndex + offset)).some(Boolean)) {
      clearSelection();
      showToast("Bu vaqt oralig‘i endi bo‘sh emas. Boshqa vaqt tanlang.", true);
      return;
    }

    const startTime = TIME_SLOTS[selectedSlotIndex].slice(0, 5);
    const endTime = TIME_SLOTS[selectedSlotIndex + hours - 1].slice(-5);
    const totalPrice = HOURLY_RATE * hours;
    const newBooking = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date,
      startSlotIndex: selectedSlotIndex,
      duration: hours,
      timeRange: `${startTime} - ${endTime} (${hours} soat)`,
      team1: team1Input.value.trim(),
      team2: team2Input.value.trim() || "Raqib qidirilmoqda",
      phone: phoneInput.value.trim(),
      totalPrice,
      splitPrice: totalPrice / 2
    };
    bookings.push(newBooking);
    if (!saveBookings()) {
      bookings.pop();
      return;
    }

    const bookedStart = selectedSlotIndex;
    const bookedDuration = selectedDuration;
    selectedSlotIndex = null;
    selectedDuration = 0;
    selectedSlotDisplay.value = "";
    team1Input.value = "";
    team2Input.value = "";
    phoneInput.value = "";
    for (let index = bookedStart; index < bookedStart + bookedDuration; index += 1) updateSlotState(index);
    renderBookings();
    showToast("Tabriklaymiz! O‘yin muvaffaqiyatli band qilindi ⚽");
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== BOOKINGS_KEY) return;
    bookings = loadBookings();
    if (selectedSlotIndex !== null && Array.from({ length: selectedDuration }, (_, offset) =>
      isBooked(dateInput.value, selectedSlotIndex + offset)).some(Boolean)) {
      selectedSlotIndex = null;
      selectedDuration = 0;
      selectedSlotDisplay.value = "";
    }
    renderSlots();
    renderBookings();
  });
})();