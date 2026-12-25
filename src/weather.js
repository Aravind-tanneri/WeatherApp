import "vanilla-tilt";
import {
  buildForecastDays,
  formatTemperature,
  formatWindSpeed,
  getCityKey,
  getWeatherStatus,
  isCitySaved,
  toggleSavedCity,
} from "./weatherUtils.js";

const DEFAULT_CITY = {
  lat: 28.61,
  lon: 77.2,
  name: "New Delhi",
  countryCode: "IN",
};

const STORAGE_KEYS = {
  unit: "weatherapp_unit",
  savedCities: "weatherapp_saved_cities",
};

// --- DOM REFERENCES ---
const cityName = document.querySelector("#cityName");
const cityWeatherStatus = document.querySelector("#weatherState");
const cityTemp = document.querySelector("#temp");
const cityFeelsLike = document.querySelector("#feelsLike");
const cityHumidity = document.querySelector("#humidity");
const cityRain = document.querySelector("#rain");
const cityWind = document.querySelector("#wind");
const searchForm = document.querySelector("#searchForm");
const searchBar = document.querySelector("#searchBtn");
const flag = document.querySelector("#flag");
const optionsList = document.querySelector("#optionsList");
const loadingScreen = document.querySelector("#loadingScreen");
const notFoundScreen = document.querySelector("#notFoundScreen");
const weatherDetails = document.querySelector("#details");
const myLocBtn = document.querySelector("#myloc");
const unitToggleBtn = document.querySelector("#unitToggle");
const saveCityBtn = document.querySelector("#saveCityBtn");
const savedCitiesSection = document.querySelector("#savedCitiesSection");
const forecastSection = document.querySelector("#forecastSection");
const forecastList = document.querySelector("#forecastList");

// --- STATE ---
let currentUnit = loadStoredUnit();
let savedCities = loadSavedCities();
let currentCity = null;
let currentWeatherPayload = null;
let activeOptionIndex = -1;
let currentOptions = [];

let searchAbortController = null;
let weatherAbortController = null;
let backgroundAbortController = null;
let activeBgUrl = null;

// --- STORAGE HELPERS ---
function loadStoredUnit() {
  try {
    const value = localStorage.getItem(STORAGE_KEYS.unit);
    return value === "F" ? "F" : "C";
  } catch {
    return "C";
  }
}

function saveStoredUnit(unit) {
  try {
    localStorage.setItem(STORAGE_KEYS.unit, unit);
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}

function loadSavedCities() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.savedCities);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (c) =>
            c &&
            typeof c.name === "string" &&
            typeof c.lat === "number" &&
            typeof c.lon === "number"
        )
      : [];
  } catch {
    return [];
  }
}

function persistSavedCities(cities) {
  try {
    localStorage.setItem(STORAGE_KEYS.savedCities, JSON.stringify(cities));
  } catch {
    // Ignore storage errors
  }
}

// --- UTILITIES ---
function debounce(func, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}

function throttle(func, limit) {
  let inThrottle = false;
  return (...args) => {
    if (inThrottle) return;
    func(...args);
    inThrottle = true;
    setTimeout(() => {
      inThrottle = false;
    }, limit);
  };
}

function showToast(message, type = "error") {
  let toastContainer = document.querySelector("#toastContainer");
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "toastContainer";
    toastContainer.setAttribute("role", "status");
    toastContainer.setAttribute("aria-live", "polite");
    toastContainer.className =
      "fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none max-w-[90vw]";
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement("div");
  const bgColor = type === "error" ? "bg-red-600/95" : "bg-slate-800/95";
  toast.className = `px-4 py-3 text-white text-sm font-medium rounded-lg shadow-xl backdrop-blur-md border border-white/20 transition-all duration-300 transform translate-y-5 opacity-0 pointer-events-auto flex items-center gap-2 ${bgColor}`;

  const iconEl = document.createElement("span");
  iconEl.textContent = type === "error" ? "⚠️" : "ℹ️";
  const msgEl = document.createElement("span");
  msgEl.textContent = message;
  toast.append(iconEl, msgEl);

  toastContainer.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove("opacity-0", "translate-y-5");
    toast.classList.add("opacity-100", "translate-y-0");
  });

  setTimeout(() => {
    toast.classList.remove("opacity-100", "translate-y-0");
    toast.classList.add("opacity-0", "translate-y-5");
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function updateUIState(state) {
  loadingScreen.classList.add("opacity-0");
  notFoundScreen.classList.add("opacity-0");
  weatherDetails.classList.add("opacity-0");

  if (state === "loading") {
    loadingScreen.classList.remove("opacity-0");
  } else if (state === "error") {
    notFoundScreen.classList.remove("opacity-0");
  } else if (state === "success") {
    weatherDetails.classList.remove("opacity-0");
  }
}

function setOptionsOpen(isOpen) {
  optionsList.classList.toggle("hidden", !isOpen);
  searchBar.setAttribute("aria-expanded", String(isOpen));
  if (!isOpen) {
    activeOptionIndex = -1;
    searchBar.removeAttribute("aria-activedescendant");
  }
}

function highlightActiveOption() {
  const items = optionsList.querySelectorAll("li");
  items.forEach((item, index) => {
    const isActive = index === activeOptionIndex;
    item.setAttribute("aria-selected", String(isActive));
    item.classList.toggle("bg-white/25", isActive);
    if (isActive) {
      searchBar.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({ block: "nearest" });
    }
  });
}

// --- RENDERERS ---
function updateUnitToggleLabel() {
  unitToggleBtn.textContent = currentUnit === "C" ? "°C → °F" : "°F → °C";
  unitToggleBtn.setAttribute(
    "aria-label",
    `Current unit is ${currentUnit === "C" ? "Celsius" : "Fahrenheit"}. Click to switch.`
  );
}

function updateSaveButtonState() {
  if (!currentCity) {
    saveCityBtn.classList.add("hidden");
    return;
  }
  saveCityBtn.classList.remove("hidden");
  const saved = isCitySaved(savedCities, currentCity);
  saveCityBtn.textContent = saved ? "★ Saved" : "☆ Save City";
  saveCityBtn.setAttribute("aria-pressed", String(saved));
  saveCityBtn.setAttribute(
    "aria-label",
    saved ? `Remove ${currentCity.name} from saved cities` : `Save ${currentCity.name}`
  );
}

function renderSavedCities() {
  savedCitiesSection.innerHTML = "";
  if (savedCities.length === 0) {
    savedCitiesSection.classList.add("hidden");
    return;
  }

  savedCitiesSection.classList.remove("hidden");
  savedCities.forEach((city) => {
    const chip = document.createElement("div");
    chip.className =
      "flex items-center gap-1 bg-white/10 hover:bg-white/20 border border-white/20 rounded-full pl-3 pr-1.5 py-1 text-xs transition";

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className =
      "cursor-pointer focus-visible:outline-none focus-visible:underline";
    selectBtn.textContent = city.countryCode
      ? `${city.name}, ${city.countryCode}`
      : city.name;
    selectBtn.addEventListener("click", () => {
      loadWeather(city.lat, city.lon, city.name, city.countryCode);
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", `Remove ${city.name}`);
    removeBtn.className =
      "ml-0.5 w-4 h-4 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      savedCities = savedCities.filter(
        (item) => getCityKey(item) !== getCityKey(city)
      );
      persistSavedCities(savedCities);
      renderSavedCities();
      updateSaveButtonState();
    });

    chip.append(selectBtn, removeBtn);
    savedCitiesSection.appendChild(chip);
  });
}

function renderWeather() {
  if (!currentCity || !currentWeatherPayload) return;

  const { current, daily } = currentWeatherPayload;

  cityName.textContent = currentCity.countryCode
    ? `${currentCity.name}, ${currentCity.countryCode}`
    : currentCity.name;

  if (currentCity.countryCode) {
    flag.src = `https://flagsapi.com/${currentCity.countryCode}/shiny/64.png`;
    flag.alt = `${currentCity.countryCode} flag`;
    flag.classList.remove("hidden");
  } else {
    flag.src = "";
    flag.alt = "";
    flag.classList.add("hidden");
  }

  const todayCode = daily?.weather_code?.[0];
  cityWeatherStatus.textContent = getWeatherStatus(todayCode);
  cityTemp.textContent = formatTemperature(current?.temperature_2m, currentUnit);
  cityFeelsLike.textContent = `Feels like ${formatTemperature(
    current?.apparent_temperature,
    currentUnit
  )}`;
  cityHumidity.textContent =
    typeof current?.relative_humidity_2m === "number"
      ? `${current.relative_humidity_2m}%`
      : "~";
  cityRain.textContent =
    typeof daily?.precipitation_probability_max?.[0] === "number"
      ? `${daily.precipitation_probability_max[0]}%`
      : "~";
  cityWind.textContent = formatWindSpeed(current?.wind_speed_10m, currentUnit);

  renderForecast(daily);
  updateSaveButtonState();
}

function renderForecast(daily) {
  const days = buildForecastDays(daily);
  forecastList.innerHTML = "";

  if (days.length === 0) {
    forecastSection.classList.add("hidden");
    return;
  }

  days.forEach((day) => {
    const card = document.createElement("article");
    card.className =
      "bg-white/10 border border-white/15 rounded-lg p-2.5 flex flex-col items-center text-center gap-1";

    const dayLabel = document.createElement("p");
    dayLabel.className = "text-xs font-semibold uppercase tracking-wide";
    dayLabel.textContent = day.label;

    const status = document.createElement("p");
    status.className = "text-[11px] text-white/80 leading-tight min-h-[2rem] flex items-center";
    status.textContent = day.status;

    const temps = document.createElement("p");
    temps.className = "text-xs font-medium";
    const high = formatTemperature(day.maxC, currentUnit);
    const low = formatTemperature(day.minC, currentUnit);
    temps.textContent = `${high} / ${low}`;

    const rain = document.createElement("p");
    rain.className = "text-[11px] text-sky-200/90";
    rain.textContent =
      typeof day.rainProb === "number" ? `Rain ${day.rainProb}%` : "Rain ~";

    card.append(dayLabel, status, temps, rain);
    forecastList.appendChild(card);
  });

  forecastSection.classList.remove("hidden");
}

// --- 1. SEARCH FUNCTION ---
async function searchCityOptions(query) {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) return;

  if (searchAbortController) {
    searchAbortController.abort();
  }
  searchAbortController = new AbortController();

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmedQuery
    )}&count=15&language=en&format=json`;
    const response = await fetch(geoUrl, { signal: searchAbortController.signal });
    if (!response.ok) {
      throw new Error(`Geocoding request failed: ${response.status}`);
    }
    const data = await response.json();

    optionsList.innerHTML = "";
    currentOptions = [];
    setOptionsOpen(false);

    if (!data.results || data.results.length === 0) {
      showToast("City not found. Try searching with another name.");
      updateUIState("error");
      return;
    }

    currentOptions = data.results;
    currentOptions.forEach((city, index) => {
      const li = document.createElement("li");
      li.id = `city-option-${index}`;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.className =
        "p-3 hover:bg-white/20 cursor-pointer border-b border-white/10 last:border-0 text-sm transition-colors flex justify-between items-center gap-2";

      const region = city.admin1 ? `, ${city.admin1}` : "";
      const labelEl = document.createElement("span");
      labelEl.textContent = `${city.name}${region}`;
      const codeEl = document.createElement("span");
      codeEl.className = "text-xs opacity-60 font-mono shrink-0";
      codeEl.textContent = city.country_code || "";
      li.append(labelEl, codeEl);

      li.addEventListener("click", () => selectCityOption(city));
      optionsList.appendChild(li);
    });

    setOptionsOpen(true);
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Search error:", error);
    showToast("Search failed. Please check your network connection.");
  }
}

function selectCityOption(city) {
  searchBar.value = city.name;
  setOptionsOpen(false);
  loadWeather(city.latitude, city.longitude, city.name, city.country_code);
}

// --- 2. WEATHER FUNCTION ---
async function loadWeather(lat, lon, name, countryCode, isMyLoc = false) {
  if (weatherAbortController) {
    weatherAbortController.abort();
  }
  weatherAbortController = new AbortController();
  const signal = weatherAbortController.signal;

  try {
    updateUIState("loading");
    updateBackground(name);

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m&timezone=auto`;
    const weatherResponse = await fetch(weatherUrl, { signal });
    if (!weatherResponse.ok) {
      throw new Error(`Weather request failed: ${weatherResponse.status}`);
    }
    const weatherData = await weatherResponse.json();
    if (signal.aborted) return;

    currentCity = { lat, lon, name, countryCode: countryCode || "" };
    currentWeatherPayload = weatherData;
    renderWeather();
    updateUIState("success");
  } catch (error) {
    if (error.name === "AbortError") return;
    updateUIState("error");
    console.error("Weather fetch error:", error);
    showToast("Failed to fetch weather details. Please try again.");
  } finally {
    if (!signal.aborted) {
      myLocBtn.classList.toggle("hidden", isMyLoc);
    }
  }
}

// --- 3. GEOLOCATION ---
function getUserLocation() {
  if (!navigator.geolocation) {
    showToast("Geolocation is not supported by this browser.", "info");
    return;
  }

  updateUIState("loading");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;

      try {
        const reverseGeoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
        const response = await fetch(reverseGeoUrl);
        if (!response.ok) {
          throw new Error(`Reverse geocoding failed: ${response.status}`);
        }
        const data = await response.json();
        const city = data.locality || data.city || "Current Location";
        const country = data.countryCode || "";
        loadWeather(latitude, longitude, city, country, true);
      } catch (error) {
        console.error("Error finding city name:", error);
        showToast("Could not resolve city name. Loading coordinates...", "info");
        loadWeather(latitude, longitude, "My Location", "", true);
      }
    },
    (error) => {
      console.error("Location permission denied or error:", error);
      showToast(
        "Location access denied. Showing default city (New Delhi).",
        "info"
      );
      loadWeather(
        DEFAULT_CITY.lat,
        DEFAULT_CITY.lon,
        DEFAULT_CITY.name,
        DEFAULT_CITY.countryCode
      );
    }
  );
}

// --- 4. BACKGROUND PROXY + CROSS-FADE ---
async function updateBackground(query) {
  if (backgroundAbortController) {
    backgroundAbortController.abort();
  }
  backgroundAbortController = new AbortController();
  const signal = backgroundAbortController.signal;

  try {
    const response = await fetch(
      `/api/background?query=${encodeURIComponent(query)}`,
      { signal }
    );
    if (!response.ok) return;

    const { imageUrl } = await response.json();
    if (!signal.aborted && imageUrl && imageUrl !== activeBgUrl) {
      activeBgUrl = imageUrl;
      crossFadeBackground(imageUrl);
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Failed to load background:", error);
  }
}

function crossFadeBackground(imageUrl) {
  const previousLayers = Array.from(document.querySelectorAll(".bg-layer"));
  const newBg = document.createElement("div");
  newBg.className = "bg-layer";
  newBg.style.backgroundImage = `url("${encodeURI(imageUrl)}")`;
  document.body.appendChild(newBg);

  const cleanupOldLayers = () => {
    previousLayers.forEach((layer) => layer.remove());
  };

  let cleaned = false;
  const finish = () => {
    if (cleaned) return;
    cleaned = true;
    cleanupOldLayers();
  };

  newBg.addEventListener("transitionend", finish, { once: true });
  // Fallback cleanup slightly after the 1.5s transition in case transitionend doesn't fire.
  setTimeout(finish, 1800);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      newBg.style.opacity = "1";
    });
  });
}

// --- EVENT LISTENERS ---
const throttledSearchCity = throttle((query) => searchCityOptions(query), 800);
const debouncedSearchCity = debounce((query) => searchCityOptions(query), 450);
const throttledGetUserLocation = throttle(() => getUserLocation(), 2000);

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (
    !optionsList.classList.contains("hidden") &&
    activeOptionIndex >= 0 &&
    currentOptions[activeOptionIndex]
  ) {
    selectCityOption(currentOptions[activeOptionIndex]);
    return;
  }
  throttledSearchCity(searchBar.value);
});

searchBar.addEventListener("keydown", (event) => {
  if (optionsList.classList.contains("hidden") || currentOptions.length === 0) {
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeOptionIndex = (activeOptionIndex + 1) % currentOptions.length;
    highlightActiveOption();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeOptionIndex =
      (activeOptionIndex - 1 + currentOptions.length) % currentOptions.length;
    highlightActiveOption();
  } else if (event.key === "Escape") {
    setOptionsOpen(false);
  }
});

searchBar.addEventListener("input", (event) => {
  const query = event.target.value.trim();
  if (query.length === 0) {
    setOptionsOpen(false);
    return;
  }
  debouncedSearchCity(query);
});

document.addEventListener("click", (event) => {
  if (!searchForm.contains(event.target)) {
    setOptionsOpen(false);
  }
});

myLocBtn.addEventListener("click", throttledGetUserLocation);

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  saveStoredUnit(currentUnit);
  updateUnitToggleLabel();
  renderWeather();
});

saveCityBtn.addEventListener("click", () => {
  if (!currentCity) return;
  const wasSaved = isCitySaved(savedCities, currentCity);
  savedCities = toggleSavedCity(savedCities, currentCity);
  persistSavedCities(savedCities);
  renderSavedCities();
  updateSaveButtonState();
  showToast(
    wasSaved
      ? `Removed ${currentCity.name} from saved cities.`
      : `Saved ${currentCity.name} for quick access.`,
    "info"
  );
});

// --- INITIALIZATION ---
updateUnitToggleLabel();
renderSavedCities();

const initialCity = savedCities[0] || DEFAULT_CITY;
loadWeather(
  initialCity.lat,
  initialCity.lon,
  initialCity.name,
  initialCity.countryCode
);
