import { z } from "zod";

const devicesSchema = z.array(
  z.object({
    lastData: z.object({
      dateutc: z.number(),
      tempf: z.number(),
      feelsLike: z.number().optional(),
      humidity: z.number().optional(),
      windspeedmph: z.number().optional(),
      windgustmph: z.number().optional(),
      hourlyrainin: z.number().optional(),
      dailyrainin: z.number().optional(),
      uv: z.number().optional(),
      tz: z.string().optional(),
    }),
  }),
);

const MAX_AGE_MS = 2 * 60 * 60 * 1000;
const toCelsius = (fahrenheit: number) =>
  Math.round(((fahrenheit - 32) * 5) / 9);
const toKmh = (mph: number) => Math.round(mph * 1.609);
const toMm = (inches: number) => Math.round(inches * 25.4 * 10) / 10;

/** Outdoor readings from the station's own weather station, or null. */
export async function getWeather() {
  const apiKey = process.env.AMBIENT_WEATHER_API_KEY;
  const applicationKey = process.env.AMBIENT_WEATHER_APPLICATION_KEY;
  if (!apiKey || !applicationKey) return null;
  try {
    const query = new URLSearchParams({ apiKey, applicationKey });
    const response = await fetch(
      `https://rt.ambientweather.net/v1/devices?${query}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const data = devicesSchema.parse(await response.json())[0]?.lastData;
    if (!data || Date.now() - data.dateutc > MAX_AGE_MS) return null;

    const convert = <T>(
      value: number | undefined,
      change: (value: number) => T,
    ) => (value === undefined ? undefined : change(value));
    return {
      timeZone: data.tz,
      temperatureC: toCelsius(data.tempf),
      feelsLikeC: convert(data.feelsLike, toCelsius),
      humidityPercent: data.humidity,
      windKmh: convert(data.windspeedmph, toKmh),
      gustKmh: convert(data.windgustmph, toKmh),
      rainLastHourMm: convert(data.hourlyrainin, toMm),
      rainTodayMm: convert(data.dailyrainin, toMm),
      uvIndex: data.uv,
    };
  } catch (error) {
    console.error("Could not read the weather station:", error);
    return null;
  }
}
