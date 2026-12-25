import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVED_CITIES,
  buildForecastDays,
  celsiusToFahrenheit,
  formatTemperature,
  formatWindSpeed,
  getWeatherStatus,
  isCitySaved,
  toggleSavedCity,
} from "../src/weatherUtils.js";

test("getWeatherStatus maps common, snow, and hail WMO codes", () => {
  assert.equal(getWeatherStatus(0), "Clear Sky");
  assert.equal(getWeatherStatus(63), "Moderate Rain");
  assert.equal(getWeatherStatus(71), "Slight Snow Fall");
  assert.equal(getWeatherStatus(82), "Violent Rain Showers");
  assert.equal(getWeatherStatus(99), "Thunderstorm with Heavy Hail");
  assert.equal(getWeatherStatus(999), "Unknown");
});

test("temperature and wind helpers convert and format values", () => {
  assert.equal(celsiusToFahrenheit(0), 32);
  assert.equal(celsiusToFahrenheit(100), 212);
  assert.equal(formatTemperature(25.4, "C"), "25°C");
  assert.equal(formatTemperature(0, "F"), "32°F");
  assert.equal(formatTemperature(undefined, "C"), "~");
  assert.equal(formatWindSpeed(10, "C"), "10 km/h");
  assert.equal(formatWindSpeed(16.0934, "F"), "10 mph");
  assert.equal(formatWindSpeed(NaN, "F"), "~");
});

test("toggleSavedCity adds, deduplicates, removes, and caps at MAX_SAVED_CITIES", () => {
  const delhi = { name: "New Delhi", countryCode: "IN", lat: 28.61, lon: 77.2 };
  let saved = toggleSavedCity([], delhi);
  assert.equal(saved.length, 1);
  assert.equal(isCitySaved(saved, delhi), true);

  // Toggling again removes the saved city.
  saved = toggleSavedCity(saved, delhi);
  assert.equal(saved.length, 0);
  assert.equal(isCitySaved(saved, delhi), false);

  for (let i = 0; i < MAX_SAVED_CITIES + 3; i += 1) {
    saved = toggleSavedCity(saved, {
      name: `City ${i}`,
      countryCode: "US",
      lat: i,
      lon: i,
    });
  }
  assert.equal(saved.length, MAX_SAVED_CITIES);
  assert.equal(saved[0].name, `City ${MAX_SAVED_CITIES + 2}`);
});

test("buildForecastDays shapes up to 7 forecast entries", () => {
  const daily = {
    time: Array.from({ length: 8 }, (_, i) => `2026-12-2${i}`),
    weather_code: [0, 1, 2, 3, 61, 71, 95, 0],
    temperature_2m_max: [20, 21, 22, 19, 18, 2, 24, 25],
    temperature_2m_min: [10, 11, 12, 9, 8, -3, 14, 15],
    precipitation_probability_max: [0, 10, 20, 30, 80, 60, 90, 0],
  };

  const days = buildForecastDays(daily);
  assert.equal(days.length, 7);
  assert.equal(days[0].label, "Today");
  assert.equal(days[5].status, "Slight Snow Fall");
  assert.equal(days[4].rainProb, 80);
  assert.deepEqual(buildForecastDays(null), []);
});
