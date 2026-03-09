# QuickSlot ⚡

> Book smarter. Sync instantly.

A lightweight, client-side appointment booking app with live provider rosters, synced time slots, and conflict-free scheduling — no backend required.

🔗 **[Live Demo → smritirekha1999.github.io/quickslot](https://smritirekha1999.github.io/quickslot/)**

---

## Preview

<img width="1920" height="1420" alt="screencapture-127-0-0-1-5500-index-html-2026-03-09-21_26_19 (1)" src="https://github.com/user-attachments/assets/ce01278e-f0b3-424c-9886-6ae719076f95" />


---

## Features

- 📡 **Live provider roster** — fetches providers dynamically via API
- 🕐 **Real-time clock sync** — slots are validated against a live UTC clock (WorldTimeAPI)
- 🗓️ **Conflict-free booking** — already-booked and past slots are automatically blocked
- 🌅 **Time-of-day grouping** — slots organized into Morning and Afternoon
- 📋 **Persistent bookings** — bookings saved to `localStorage` across sessions
- 🔔 **Toast notifications** — instant feedback on book, cancel, and clear actions
- 🚫 **Weekend blocking** — weekends are unavailable with inline validation
- 📱 **Fully responsive** — works cleanly on mobile, tablet, and desktop

---

## Project Structure
```
quickslot/
├── index.html   # Markup & layout
├── script.js    # App logic, state, API calls
└── style.css    # Design tokens, components, animations
```

---

## How It Works

1. On load, providers are fetched from [JSONPlaceholder](https://jsonplaceholder.typicode.com/users) and the clock is synced via [WorldTimeAPI](https://worldtimeapi.org/)
2. Select a provider and a weekday date, then click **View Available Slots**
3. Slots run 09:00–17:00 in 30-minute intervals, grouped by Morning / Afternoon
4. Past and already-booked slots are automatically disabled
5. Confirming a booking saves it to `localStorage` and instantly updates the slot grid

---

## Tech Stack

| Layer | Technology |
|---|---|
| Markup | HTML5 |
| Styling | CSS3 + Bootstrap 5 |
| Logic | Vanilla JavaScript (ES2020+) |
| Fonts | DM Sans + DM Mono (Google Fonts) |
| Icons | Bootstrap Icons |
| Data | JSONPlaceholder · WorldTimeAPI |

---

## License

MIT — free to use and modify.
