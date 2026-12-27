import { env } from '../config/env.js';

/**
 * Open-Meteo weather adapter with clean mock fallback.
 * NOTE: Verify Open-Meteo usage terms before commercial/production deployment.
 */
export async function fetchCurrentWeather(lat = env.cityCenter.lat, lng = env.cityCenter.lng) {
  if (!env.enableExternalWeather) {
    return {
      source: 'mock',
      temperatureC: 29,
      windSpeedKmh: 12,
      precipitationMm: 0,
      weatherCode: 1,
      condition: 'Clear sky',
      advisory: null,
    };
  }

  try {
    const url = `${env.weatherApiUrl}?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = await res.json();
    const current = data.current || {};
    const wind = Number(current.wind_speed_10m || 0);
    const rain = Number(current.precipitation || 0);
    const code = Number(current.weather_code || 0);

    let advisory = null;
    if (rain >= 15 || code >= 95) {
      advisory = {
        severity: 'warning',
        title: 'Severe Weather / Heavy Rain Advisory',
        body: `Heavy precipitation (${rain} mm/h) or thunderstorm activity detected in ${env.cityCenter.name}. Avoid waterlogged underpasses and drive cautiously.`,
      };
    } else if (wind >= 45) {
      advisory = {
        severity: 'warning',
        title: 'High Wind Speed Advisory',
        body: `Strong winds (${wind} km/h) reported near ${env.cityCenter.name}. Secure loose outdoor items.`,
      };
    }

    return {
      source: 'open-meteo',
      temperatureC: Number(current.temperature_2m ?? 26),
      windSpeedKmh: wind,
      precipitationMm: rain,
      weatherCode: code,
      condition: code >= 95 ? 'Thunderstorm' : rain > 0 ? 'Rain' : code >= 3 ? 'Cloudy' : 'Clear',
      advisory,
    };
  } catch (err) {
    console.warn(`[WEATHER ADAPTER] Open-Meteo unavailable (${err.message}); using mock data.`);
    return {
      source: 'mock-fallback',
      temperatureC: 27,
      windSpeedKmh: 10,
      precipitationMm: 0,
      weatherCode: 2,
      condition: 'Partly cloudy',
      advisory: null,
    };
  }
}
