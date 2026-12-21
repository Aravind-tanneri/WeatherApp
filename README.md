# 🌦️ Weather App

A modern, responsive weather application built with **Vanilla JavaScript** and styled with **Tailwind CSS**. This app provides real-time weather updates, dynamic background images based on the city, and location-based weather services.

It is bundled using **Vite** for a fast and optimized development experience.

https://github.com/user-attachments/assets/2970a21a-ed66-4f23-8c6d-1dbc8a9e042f

## ✨ Features

- **Real-Time Weather Data:** Fetches current temperature, humidity, wind speed, and rain probability.
- **City Search:** Includes an autocomplete feature to search for cities globally.
- **Geolocation Support:** "My Location" button to automatically fetch weather for your current position.
- **Dynamic Backgrounds:** The background image changes dynamically based on the searched city using the Unsplash API.
- **Glassmorphism UI:** A sleek, modern user interface with glass-effect cards.
- **Interactive 3D Cards:** Weather detail cards feature a 3D tilt effect using `vanilla-tilt.js`.
- **Responsive Design:** Fully optimized for desktop, tablet, and mobile devices.

## 🛠️ Tech Stack

- **Frontend:** HTML5, JavaScript (ES6+)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Bundler:** [Vite](https://vitejs.dev/)
- **Libraries:**
  - `vanilla-tilt` (for 3D card effects)

## 📡 APIs Used

This project aggregates data from several free APIs:

1. **[Open-Meteo](https://open-meteo.com/):**
   - *Geocoding API:* To convert city names into Latitude/Longitude.
   - *Weather API:* To get forecast and current weather data.
2. **[Unsplash API](https://unsplash.com/developers):**
   - Fetches high-quality landscape photos of the searched city for the background.
3. **[BigDataCloud](https://www.bigdatacloud.com/):**
   - *Reverse Geocoding:* Converts your GPS coordinates (Lat/Lon) into a readable City/Country name.
4. **[FlagsAPI](https://flagsapi.com/):**
   - Displays the country flag for the searched location.

## 🏗️ Architecture & State 

### Application & API State Diagram

```mermaid
stateDiagram-v2
    [*] --> LoadingLocation: Page load (window load)

    state LoadingLocation {
        [*] --> CheckGeolocation
        CheckGeolocation --> ReverseGeocoding: GPS granted (lat, lon)
        CheckGeolocation --> DefaultFallback: Permission denied / error
        CheckGeolocation --> NoGeoSupport: Unsupported browser (alert)
        ReverseGeocoding --> CoordinatesReady: BigDataCloud API (city, country)
        ReverseGeocoding --> CoordinatesReady: Error fallback ("My Location")
        DefaultFallback --> CoordinatesReady: New Delhi (28.61, 77.20)
    }

    LoadingLocation --> LoadingWeather: CoordinatesReady

    state LoadingWeather {
        [*] --> WeatherFetch
        WeatherFetch: Open-Meteo Forecast API (current + daily)
        WeatherFetch --> ApplyVisuals: Response OK
        ApplyVisuals: Update DOM, FlagsAPI PNG, Unsplash API (1.5s cross-fade)
    }

    LoadingWeather --> WeatherDisplayed: updateUIState("success")
    LoadingWeather --> ErrorState: Fetch error + Toast

    WeatherDisplayed --> CitySearching: Input (500ms debounce) / Enter / Search icon
    ErrorState --> CitySearching: Input (500ms debounce) / Enter / Search icon
    WeatherDisplayed --> LoadingLocation: Click "My Location"
    ErrorState --> LoadingLocation: Click "My Location"

    CitySearching --> AutocompleteOpen: Open-Meteo Geocoding API (up to 15 results)
    CitySearching --> ErrorState: No results + Toast
    note right of CitySearching: Network error keeps current UI state and shows Toast

    AutocompleteOpen --> LoadingWeather: User selects city
    AutocompleteOpen --> WeatherDisplayed: Click outside / empty input
```

### System Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser Client (Vite + Tailwind CSS v4)"]
        UI["index.html & src/index.css\n(Search, 3D Tilt Cards, Toast, Bg Layers)"]
        Logic["src/weather.js\n(Event Listeners, debounce, updateUIState)"]
        Geo["Browser Geolocation API\n(navigator.geolocation)"]
    end

    subgraph ExternalAPIs ["External APIs"]
        OMGeo["Open-Meteo Geocoding API\n(city -> lat/lon, count=15)"]
        OMWeather["Open-Meteo Forecast API\n(temp, humidity, wind, rain, WMO code)"]
        BDC["BigDataCloud Reverse Geocoding API\n(lat/lon -> city, countryCode)"]
        Unsplash["Unsplash Search Photos API\n(landscape city background)"]
        Flags["FlagsAPI\n(country flag PNG)"]
    end

    UI -->|user input / click| Logic
    Logic -->|request coords| Geo
    Geo -->|lat, lon| Logic
    Logic -->|reverse geocode| BDC
    Logic -->|autocomplete search| OMGeo
    Logic -->|fetch weather| OMWeather
    Logic -->|"fetch photo (VITE_UNSPLASH_KEY)"| Unsplash
    Logic -->|flag img src| Flags
    OMGeo -->|city options| Logic
    BDC -->|city & country| Logic
    OMWeather -->|weather data| Logic
    Unsplash -->|image URL| Logic
    Logic -->|DOM updates & cross-fade| UI
```

## 🚀 Getting Started

Follow these instructions to set up the project locally.

### Prerequisites

- **Node.js** (v18 or higher recommended)
- **npm** (Node Package Manager)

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
3. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open your browser and navigate to `http://localhost:5173`.

### Building for Production

To create an optimized build for deployment:

```bash
npm run build
```
