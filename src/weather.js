import 'vanilla-tilt';

const cityName = document.querySelector("#cityName");
const CityWeatherStatus = document.querySelector("#weatherState");
const cityTemp = document.querySelector("#temp");
const cityHumidity = document.querySelector("#humidity");
const cityRain = document.querySelector("#rain");
const cityWind = document.querySelector("#wind");
const searchBar = document.querySelector("#searchBtn");
const searchIcon = document.querySelector("#searchIcon");
const flag = document.querySelector("#flag");

// NEW: Select the options list we just added in HTML
const optionsList = document.querySelector("#optionsList");

// ... existing constants ...
const loadingScreen = document.querySelector("[alt='loading...']");
const notFoundScreen = document.querySelector("[alt='404 not found']");
const weatherDetails = document.querySelector("#details"); // The main weather info div

const myLocBtn=document.querySelector("#myloc");

// --- UTILITIES (Debounce & Toast Notification) ---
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
        toastContainer.className = "fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none";
        document.body.appendChild(toastContainer);
    }

    const toast = document.createElement("div");
    const bgColor = type === "error" ? "bg-red-500/90" : "bg-green-500/90";
    toast.className = `px-4 py-3 text-white text-sm font-medium rounded-lg shadow-xl backdrop-blur-md border border-white/20 transition-all duration-300 transform translate-y-5 opacity-0 pointer-events-auto flex items-center gap-2 ${bgColor}`;
    
    const iconEl = document.createElement("span");
    iconEl.textContent = type === "error" ? "⚠️" : "ℹ️";
    const msgEl = document.createElement("span");
    msgEl.textContent = message;
    toast.append(iconEl, msgEl);
    
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove("opacity-0", "translate-y-5");
        toast.classList.add("opacity-100", "translate-y-0");
    }, 10);

    setTimeout(() => {
        toast.classList.remove("opacity-100", "translate-y-0");
        toast.classList.add("opacity-0", "translate-y-5");
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3500);
}

let searchAbortController = null;

// --- 1. SEARCH FUNCTION (Finds list of cities) ---
async function searchCityOptions(query) {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;

    // Cancel any in-flight geocoding request to prevent stale results overwriting newer ones.
    if (searchAbortController) {
        searchAbortController.abort();
    }
    searchAbortController = new AbortController();

    try {
        // Fetch 15 results so user can choose
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmedQuery)}&count=15&language=en&format=json`;
        const response = await fetch(geoUrl, { signal: searchAbortController.signal });
        if (!response.ok) {
            throw new Error(`Geocoding request failed: ${response.status}`);
        }
        const data = await response.json();

        // Clear previous options & Hide list initially
        optionsList.innerHTML = "";
        optionsList.classList.add("hidden");

        if (!data.results) {
            console.log("City not found!");
            showToast("City not found. Try searching with another name.");
            updateUIState("error");
            return;
        }

        // Show the list
        optionsList.classList.remove("hidden");

        // Loop through results and create list items
        data.results.forEach(city => {
            const li = document.createElement("li");
            // Add styling for each option
            li.className = "p-3 hover:bg-white/20 cursor-pointer border-b border-white/10 last:border-0 text-sm transition-colors flex justify-between items-center";
            
            // Text: "Goa, Maharashtra (IN)"
            const region = city.admin1 ? `, ${city.admin1}` : "";
            const labelEl = document.createElement("span");
            labelEl.textContent = `${city.name}${region}`;
            const codeEl = document.createElement("span");
            codeEl.className = "text-xs opacity-50 font-mono";
            codeEl.textContent = city.country_code || "";
            li.append(labelEl, codeEl);
            
            // CLICK EVENT: When user clicks this option
            li.addEventListener("click", () => {
                // 1. Update Search Bar text
                searchBar.value = city.name;
                // 2. Hide the list
                optionsList.classList.add("hidden");
                // 3. Load the ACTUAL weather using exact Lat/Lon
                loadWeather(city.latitude, city.longitude, city.name, city.country_code);
            });

            optionsList.appendChild(li);
        });
    } catch (error) {
        if (error.name === "AbortError") return;
        console.log("Search error:", error);
        showToast("Search failed. Please check your network connection.");
    }
}

// --- 2. WEATHER FUNCTION (Gets data for specific city) ---
async function loadWeather(lat, lon, name, countryCode, isMyLoc=false) {
    try {
        updateUIState("loading");
        // Start background fetch concurrently since city name is already known.
        updateBackground(name);

        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_probability_max,weather_code&current=temperature_2m,relative_humidity_2m,wind_speed_10m`;
        const weatherResponse = await fetch(weatherUrl);
        if (!weatherResponse.ok) {
            throw new Error(`Weather request failed: ${weatherResponse.status}`);
        }
        const weatherData = await weatherResponse.json();

        // DOM Updates
        cityName.textContent = countryCode ? `${name}, ${countryCode}` : name;
        flag.src = countryCode ? `https://flagsapi.com/${countryCode}/shiny/64.png` : "";
        
        CityWeatherStatus.textContent = getWeatherStatus(weatherData.daily.weather_code[0]);
        cityTemp.textContent = weatherData.current.temperature_2m + "°C";
        cityHumidity.textContent = weatherData.current.relative_humidity_2m + "%";
        cityRain.textContent = weatherData.daily.precipitation_probability_max[0] + "%";
        cityWind.textContent = weatherData.current.wind_speed_10m + " kmph";
        updateUIState("success");

    } catch (error) {
        updateUIState("error");
        console.log("Weather fetch error:", error);
        showToast("Failed to fetch weather details. Please try again.");
    }finally{
        if(!isMyLoc){
            myLocBtn.classList.remove("hidden");
        }else{
            myLocBtn.classList.add("hidden");
        }
    }
    
}

// Helper function
function getWeatherStatus(code) {
    const weatherMap = {
        0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
        45: "Fog", 48: "Depositing Rime Fog", 51: "Light Drizzle", 53: "Moderate Drizzle",
        55: "Dense Drizzle", 61: "Slight Rain", 63: "Moderate Rain", 65: "Heavy Rain",
        80: "Rain Showers", 95: "Thunderstorm"
    };
    return weatherMap[code] || "Unknown";
}

// --- EVENT LISTENERS ---

const throttledSearchCity = throttle((query) => {
    searchCityOptions(query);
}, 1000);

const throttledGetUserLocation = throttle(() => {
    getUserLocation();
}, 2000);

// Search when clicking icon
searchIcon.addEventListener("click", () => {
    throttledSearchCity(searchBar.value);
});

// Search when pressing Enter
searchBar.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        throttledSearchCity(searchBar.value);
    }
});

// Close list if clicking outside (UX Polish)
document.addEventListener("click", (e) => {
    if (!searchBar.contains(e.target) && !optionsList.contains(e.target) && !searchIcon.contains(e.target)) {
        optionsList.classList.add("hidden");
    }
});

// --- AUTOCOMPLETE LOGIC ---

const debouncedSearchCity = debounce((query) => {
    searchCityOptions(query);
}, 500);

searchBar.addEventListener("input", (e) => {
    const query = e.target.value.trim();

    // If input is empty, hide the list immediately
    if (query.length === 0) {
        optionsList.classList.add("hidden");
        return;
    }

    debouncedSearchCity(query);
});

function updateUIState(state) {
    // 1. First, hide EVERYTHING (Reset)
    loadingScreen.classList.add("opacity-0");
    notFoundScreen.classList.add("opacity-0");
    weatherDetails.classList.add("opacity-0");
    
    // 2. Now, only show what is requested
    if (state === "loading") {
        loadingScreen.classList.remove("opacity-0");
    } 
    else if (state === "error") {
        notFoundScreen.classList.remove("opacity-0");
    } 
    else if (state === "success") {
        weatherDetails.classList.remove("opacity-0");
    }
}

updateUIState("loading");

// --- GET USER LOCATION (Reverse Geocoding) ---
function getUserLocation() {
    if (navigator.geolocation) {
        // Show loading screen while we wait for permission/data
        updateUIState("loading");

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                
                try {
                    // 1. REVERSE GEOCODING: Turn Lat/Lon into "City, Country"
                    // We use BigDataCloud's free API for this (no key needed)
                    const reverseGeoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
                    
                    const response = await fetch(reverseGeoUrl);
                    if (!response.ok) {
                        throw new Error(`Reverse geocoding failed: ${response.status}`);
                    }
                    const data = await response.json();

                    // Extract city and country
                    // 'locality' is usually the city, 'countryCode' is "IN", etc.
                    const city = data.locality || data.city || "Current Location";
                    const country = data.countryCode || "";

                    // 2. Load the weather using your existing function
                    loadWeather(latitude, longitude, city, country,true);

                } catch (error) {
                    console.error("Error finding city name:", error);
                    showToast("Could not find location name. Loading coordinates...", "info");
                    // Fallback: Load weather anyway, just call it "My Location"
                    loadWeather(latitude, longitude, "My Location", "",true);
                }
            },
            (error) => {
                console.error("Location permission denied or error:", error);
                showToast("Location access denied. Loading default location (New Delhi)...", "info");
                // Fallback: load default city weather
                loadWeather(28.61, 77.20, "New Delhi", "IN");
            }
        );
    } else {
        alert("Geolocation is not supported by this browser.");
    }
}


async function updateBackground(query) {
    try {
        const response = await fetch(`/api/background?query=${encodeURIComponent(query)}`);
        if (!response.ok) return;

        const { imageUrl } = await response.json();

        // Check if we found an image
        if (imageUrl) {
            // Call the animation function
            crossFadeBackground(imageUrl);
        }
    } catch (error) {
        console.log("Failed to load background:", error);
    }
}

// --- CROSS-FADE ANIMATION FUNCTION ---
function crossFadeBackground(imageUrl) {
    // 1. Create a new div for the incoming image
    const newBg = document.createElement("div");
    
    // 2. Style it to be a fixed background
    newBg.style.position = "fixed";
    newBg.style.top = "0";
    newBg.style.left = "0";
    newBg.style.width = "100%";
    newBg.style.height = "100%";
    newBg.style.zIndex = "-10"; // Behind everything
    newBg.style.backgroundImage = `url('${imageUrl}')`;
    newBg.style.backgroundSize = "cover";
    newBg.style.backgroundPosition = "center";
    
    // Dark overlay logic (CSS gradient) to make text readable
    // This adds a black tint over the image
    newBg.style.backgroundBlendMode = "overlay";
    newBg.style.backgroundColor = "rgba(0, 0, 0, 0.4)"; 

    // Start completely transparent
    newBg.style.opacity = "0";
    newBg.style.transition = "opacity 1.5s ease-in-out"; // The magic fade duration

    // 3. Add it to the body
    document.body.appendChild(newBg);

    // 4. Trigger the fade-in (Small delay ensures browser registers the 0 opacity first)
    setTimeout(() => {
        newBg.style.opacity = "1";
    }, 900);

    // 5. Cleanup: Find the OLD background and remove it after fade finishes
    // We select all bg divs EXCEPT the one we just made
    const oldBgs = document.querySelectorAll("div[style*='position: fixed'][style*='z-index: -10']");
    
    if (oldBgs.length > 1) { // If there is an old one...
        setTimeout(() => {
            // Remove the oldest one (index 0)
            oldBgs[0].remove(); 
        }, 1500); // Wait 3s (same as transition time)
    }
}

myLocBtn.addEventListener("click", throttledGetUserLocation)

// Run this when the page loads
window.addEventListener("load", getUserLocation);