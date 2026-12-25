export const WMO_WEATHER_CODES = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing Rime Fog",
  51: "Light Drizzle",
  53: "Moderate Drizzle",
  55: "Dense Drizzle",
  56: "Light Freezing Drizzle",
  57: "Dense Freezing Drizzle",
  61: "Slight Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  66: "Light Freezing Rain",
  67: "Heavy Freezing Rain",
  71: "Slight Snow Fall",
  73: "Moderate Snow Fall",
  75: "Heavy Snow Fall",
  77: "Snow Grains",
  80: "Slight Rain Showers",
  81: "Moderate Rain Showers",
  82: "Violent Rain Showers",
  85: "Slight Snow Showers",
  86: "Heavy Snow Showers",
  95: "Thunderstorm",
  96: "Thunderstorm with Slight Hail",
  99: "Thunderstorm with Heavy Hail",
};

export function getWeatherStatus(code) {
  return WMO_WEATHER_CODES[code] ?? "Unknown";
}

export function celsiusToFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

export function formatTemperature(celsius, unit = "C") {
  if (typeof celsius !== "number" || Number.isNaN(celsius)) return "~";
  const value = unit === "F" ? celsiusToFahrenheit(celsius) : celsius;
  return `${Math.round(value)}°${unit}`;
}

export function formatWindSpeed(kmh, unit = "C") {
  if (typeof kmh !== "number" || Number.isNaN(kmh)) return "~";
  if (unit === "F") {
    const mph = kmh * 0.621371;
    return `${Math.round(mph)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatDayLabel(isoDate, index = 0) {
  if (index === 0) return "Today";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", { weekday: "short" });
}

export const MAX_SAVED_CITIES = 6;

export function getCityKey(city) {
  const lat = Number(city.lat).toFixed(2);
  const lon = Number(city.lon).toFixed(2);
  return `${city.name.toLowerCase()}|${(city.countryCode || "").toUpperCase()}|${lat},${lon}`;
}

export function toggleSavedCity(savedCities, city) {
  const key = getCityKey(city);
  const exists = savedCities.some((item) => getCityKey(item) === key);
  if (exists) {
    return savedCities.filter((item) => getCityKey(item) !== key);
  }
  const normalized = {
    name: city.name,
    countryCode: city.countryCode || "",
    lat: Number(city.lat),
    lon: Number(city.lon),
  };
  return [normalized, ...savedCities].slice(0, MAX_SAVED_CITIES);
}

export function isCitySaved(savedCities, city) {
  if (!city) return false;
  const key = getCityKey(city);
  return savedCities.some((item) => getCityKey(item) === key);
}

export function buildForecastDays(daily) {
  if (!daily || !Array.isArray(daily.time)) return [];
  return daily.time.slice(0, 7).map((date, idx) => ({
    date,
    label: formatDayLabel(date, idx),
    code: daily.weather_code?.[idx],
    status: getWeatherStatus(daily.weather_code?.[idx]),
    maxC: daily.temperature_2m_max?.[idx],
    minC: daily.temperature_2m_min?.[idx],
    rainProb: daily.precipitation_probability_max?.[idx],
  }));
}
