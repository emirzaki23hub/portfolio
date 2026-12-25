/**
 * Jakarta's weather now: when it rains there, it rains on the ride, and the
 * header says so next to the Jakarta clock (with the traffic, traffic.ts). From Open-Meteo (free, no key),
 * asked once per half hour per tab, after the page has loaded, so it never
 * holds anything up. Without an answer the sky stays clear.
 *
 * ?weather=rain (or drizzle, storm, clear) shows a sky on demand.
 */
import { flowAt, jakartaHour } from "./traffic";

type Sky = "clear" | "drizzle" | "rain" | "storm";
interface Now {
  sky: Sky;
  temp?: number;
  at: number;
}

const API =
  "https://api.open-meteo.com/v1/forecast?latitude=-6.2088&longitude=106.8456&current=temperature_2m,precipitation,weather_code&timezone=Asia%2FJakarta";
const KEY = "ez-weather";
const TTL = 30 * 60 * 1000;
const SKIES: Sky[] = ["clear", "drizzle", "rain", "storm"];
const WORDS: Record<Sky, string> = { clear: "", drizzle: "drizzle", rain: "rain", storm: "thunderstorm" };

/** WMO weather codes: 51–57 drizzle, 61–67 and 80–82 rain, 95–99 thunderstorm */
function skyOf(code: number, mm: number): Sky {
  if (code >= 95) return "storm";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 51 && code <= 57) || mm > 0) return "drizzle";
  return "clear";
}

const forced = (() => {
  const v = new URLSearchParams(location.search).get("weather") as Sky | null;
  return v && SKIES.includes(v) ? v : null;
})();

let now: Now | null = (() => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Now | null;
    return v && SKIES.includes(v.sky) ? v : null;
  } catch {
    return null;
  }
})();

/** onto the page: html[data-weather] for the ride, the words for the header */
function apply() {
  const sky = forced ?? now?.sky ?? "clear";
  document.documentElement.dataset.weather = sky;
  const box = document.querySelector<HTMLElement>("[data-weather-box]");
  const text = box?.querySelector<HTMLElement>("[data-weather-text]");
  if (!box || !text) return;
  const temp = now?.temp != null ? `${Math.round(now.temp)}°C` : "";
  const words = [[temp, WORDS[sky]].filter(Boolean).join(", "), flowAt(jakartaHour()).words].filter(Boolean).join(" · ");
  text.textContent = words;
  box.hidden = !words;
}

let asking: Promise<void> | null = null;
function ask() {
  if (now && Date.now() - now.at < TTL) return;
  asking ??= fetch(API, { signal: AbortSignal.timeout(6000) })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j) => {
      const c = j?.current;
      if (!c || typeof c.weather_code !== "number") return;
      now = { sky: skyOf(c.weather_code, Number(c.precipitation) || 0), temp: Number(c.temperature_2m), at: Date.now() };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(now));
      } catch {}
      apply();
    })
    .catch(() => {})
    .finally(() => (asking = null));
}

/** on every page: the swap clears html attributes, so set them again; ask when it is quiet */
export function initWeather(): () => void {
  apply();
  const idle = (window as any).requestIdleCallback as ((cb: () => void, o?: object) => number) | undefined;
  const id = idle ? idle(ask, { timeout: 4000 }) : window.setTimeout(ask, 2000);
  return () => ((window as any).cancelIdleCallback && idle ? (window as any).cancelIdleCallback(id) : clearTimeout(id));
}

// put the sky back as soon as a navigation swaps the page, before it paints
document.addEventListener("astro:after-swap", apply);
