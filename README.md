# 🌦️ Weather App

A responsive weather application built with **Vanilla JavaScript**, **Tailwind CSS v4**, and **Vite**. It shows current conditions, feels-like temperature, a 7-day forecast, saved cities, °C/°F unit switching, and dynamic city background photos fetched through a cached Vercel serverless proxy.

https://github.com/user-attachments/assets/2970a21a-ed66-4f23-8c6d-1dbc8a9e042f

## ✨ Features

- **Current Weather & Feels-Like:** Live temperature, apparent temperature, humidity, wind speed, and precipitation probability via Open-Meteo.
- **7-Day Forecast:** Daily weather status, high/low temperatures, and rain probability in a responsive grid.
- **°C / °F Unit Toggle:** Persists unit preference in `localStorage` and updates current readings, wind speed (`km/h` ↔ `mph`), and forecast highs/lows without re-fetching.
- **Saved Cities:** Pin up to 6 cities in `localStorage` for one-click switching; the most recently saved city loads automatically on return visits.
- **Accessible City Search:** Debounced global autocomplete with keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) and `AbortController` cancellation for stale requests.
- **On-Demand Geolocation:** Click **My Location** to resolve your coordinates with BigDataCloud reverse geocoding (no surprise permission popup on page load).
- **Dynamic City Backgrounds:** Cross-faded landmark photography via `/api/background` (`api/background.js`), keeping `UNSPLASH_KEY` server-side with `urls.regular` sizing and 24-hour Vercel edge caching.
- **Interactive 3D Cards:** Current metric cards use `vanilla-tilt` for subtle tilt and glare effects.
- **Resilient Error Handling:** Toast notifications for network, search, and geolocation failures instead of blocking alerts.

## 🛠️ Tech Stack

- **Frontend:** HTML5, JavaScript (ES6+ modules)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Bundler:** [Vite](https://vitejs.dev/)
- **Serverless Proxy:** [Vercel Functions](https://vercel.com/docs/functions) (`api/background.js`)
- **Testing:** Node.js built-in test runner (`node --test`)
- **Linting:** ESLint (flat config for browser, Node, and test files)
- **Libraries:** `vanilla-tilt`

## 📡 APIs Used

1. **[Open-Meteo](https://open-meteo.com/):**
   - *Geocoding API:* City autocomplete (up to 15 results).
   - *Forecast API:* Current conditions (`temperature_2m`, `apparent_temperature`, `relative_humidity_2m`, `wind_speed_10m`) and 7-day daily forecast.
2. **[Unsplash API](https://unsplash.com/developers):**
   - Fetches landscape city photos via `/api/background` (`api/background.js`), preferring `urls.regular` over `urls.full` and caching responses at the edge for 24h.
3. **[BigDataCloud](https://www.bigdatacloud.com/):**
   - *Reverse Geocoding:* Converts GPS coordinates into a city and country code when **My Location** is clicked.
4. **[FlagsAPI](https://flagsapi.com/):**
   - Displays the country flag for the active location.

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser Client (Vite + Tailwind CSS v4)"]
        UI["index.html & src/index.css\n(Accessible Form, Forecast Grid, Saved Cities, Bg Layers)"]
        Logic["src/weather.js\n(State, AbortController, Keyboard Nav, localStorage)"]
        Utils["src/weatherUtils.js\n(WMO Codes, Unit Formatting, Forecast & Saved City Helpers)"]
        Geo["Browser Geolocation API\n(On-Demand)"]
    end

    subgraph Serverless ["Vercel Serverless Function"]
        Proxy["/api/background (api/background.js)\n(Server-side UNSPLASH_KEY, urls.regular, 24h Edge Cache)"]
    end

    subgraph ExternalAPIs ["External APIs"]
        OMGeo["Open-Meteo Geocoding API"]
        OMWeather["Open-Meteo Forecast API"]
        BDC["BigDataCloud Reverse Geocoding API"]
        Unsplash["Unsplash Search Photos API"]
        Flags["FlagsAPI"]
    end

    UI -->|events| Logic
    Logic --> Utils
    Logic -->|on click| Geo
    Geo -->|lat, lon| Logic
    Logic -->|reverse geocode| BDC
    Logic -->|autocomplete| OMGeo
    Logic -->|current + 7-day forecast| OMWeather
    Logic -->|GET /api/background?query=...| Proxy
    Proxy -->|"Authorization: Client-ID ..."| Unsplash
    Logic -->|flag PNG| Flags
```

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+
- **npm**

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/Aravind-tanneri/WeatherApp.git
   cd WeatherApp
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**

   Copy `.env.example` to `.env` and add your Unsplash Access Key (do **not** use the `VITE_` prefix):

   ```env
   UNSPLASH_KEY=your_unsplash_access_key
   ```

   On Vercel, add `UNSPLASH_KEY` under **Project Settings → Environment Variables**.

4. **Run locally:**

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173`. The Vite dev middleware in `vite.config.js` serves `/api/background` locally.

## 🧪 Testing, Linting & Building

```bash
npm test      # Runs unit tests in tests/ using Node's built-in test runner
npm run lint  # Runs ESLint across src/, api/, vite.config.js, and tests/
npm run build # Builds production bundle into dist/
npm run preview
```

## 📦 Deployment (Vercel)

```bash
vercel --prod
```

Configure `UNSPLASH_KEY` in **Project Settings → Environment Variables** before deploying.

## ⚠️ Known Limitations

- Background photos rely on Unsplash search relevance and may occasionally return an unrelated photo for smaller towns.
- Saved cities and unit preferences are stored locally in `localStorage` (not synced across devices).
- No automated E2E browser tests or hourly forecast chart yet.

## 📄 License

This project is licensed under the [MIT License](./LICENSE).
