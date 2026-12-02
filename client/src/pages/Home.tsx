import { trpc } from "@/lib/trpc";
import {
  ArrowRight, ArrowUp, Bookmark, Check, Cloud, CloudDrizzle,
  CloudFog, CloudLightning, CloudRain, CloudSnow, Compass, Droplets, LocateFixed, MapPin,
  RefreshCw, Search, Sun, Thermometer, Umbrella, Wind, X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Place = { id: number; name: string; latitude: number; longitude: number; country?: string; admin1?: string };
type SavedPlace = { id: number; placeId: number; name: string; region: string | null; country: string | null; latitude: number; longitude: number };
type Unit = "celsius" | "fahrenheit";

function visitorIdentity() {
  try {
    const existing = localStorage.getItem("ww-visitor-key");
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const fresh = crypto.randomUUID();
    localStorage.setItem("ww-visitor-key", fresh);
    return fresh;
  } catch {
    return "";
  }
}

function iconFor(code: number, size = 26) {
  const props = { size, strokeWidth: 1.65, "aria-hidden": true as const };
  if (code === 0 || code === 1) return <Sun {...props} />;
  if (code === 2) return <Cloud {...props} />;
  if (code === 45 || code === 48) return <CloudFog {...props} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle {...props} />;
  if (code >= 61 && code <= 67) return <CloudRain {...props} />;
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return <CloudSnow {...props} />;
  if (code >= 95) return <CloudLightning {...props} />;
  if (code >= 80 && code <= 82) return <CloudRain {...props} />;
  return <Cloud {...props} />;
}

function toDisplay(value: number, unit: Unit) {
  return Math.round(unit === "fahrenheit" ? value * 9 / 5 + 32 : value);
}

function dateLabel(date: string, first = false) {
  if (first) return "Today";
  return new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}

function localClockLabel(value?: string) {
  if (!value) return "";
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`;
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(normalized));
}

function getAdvice(weather: { temperature: number; feelsLike: number; precipitation: number; wind: number; code: number; daily: { precipitationProbability: number | null; high: number; low: number }[] }) {
  const t = weather.feelsLike;
  const rainy = weather.precipitation >= 0.2 || (weather.daily[0]?.precipitationProbability ?? 0) >= 45 || (weather.code >= 51 && weather.code <= 99);
  const veryHot = t >= 31;
  const cold = t < 11;
  const thunder = weather.code >= 95;
  const clothing = veryHot
    ? { title: "Keep it light", detail: "Breathable layers, sun protection, and a water bottle will feel best." }
    : cold
      ? { title: "Layer up", detail: "A warm mid-layer and a wind-resistant outer layer will keep you comfortable." }
      : { title: "A light layer", detail: "Comfortable everyday layers should work well; bring an extra layer for later." };
  const rainNote = rainy ? " Bring a compact umbrella or a waterproof layer." : " No rain gear needed right now.";
  const meal = veryHot
    ? { title: "Fresh & cooling", detail: "A crisp salad, chilled fruit, or a yogurt bowl makes an easy warm-weather pick." }
    : cold
      ? { title: "Something warming", detail: "A hearty soup, stew, or warm grain bowl suits a cooler day." }
      : rainy
        ? { title: "Comfort in a bowl", detail: "A warm soup or spiced tea is a cozy choice if showers roll through." }
        : { title: "A balanced plate", detail: "Seasonal produce with a filling grain or protein is a good all-weather choice." };
  const activity = thunder
    ? { title: "Stay weather-aware", detail: "Thunderstorms are in the forecast—choose an indoor plan and check local alerts." }
    : rainy
      ? { title: "Plan a flexible day", detail: "Keep an indoor option handy; a short walk between showers may still work." }
      : veryHot
        ? { title: "Choose cooler hours", detail: "A shaded walk earlier or later in the day can be more comfortable." }
        : { title: "Make room to get out", detail: "A walk or easy outdoor break looks like a pleasant fit for the weather." };
  return [
    { icon: "clothes", eyebrow: "WHAT TO WEAR", ...clothing, detail: `${clothing.detail}${rainNote}` },
    { icon: "food", eyebrow: "SOMETHING GOOD", ...meal },
    { icon: "outside", eyebrow: "YOUR DAY", ...activity },
  ];
}

export default function Home() {
  const [visitorKey] = useState(visitorIdentity);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [unit, setUnit] = useState<Unit>("celsius");
  const [geoMessage, setGeoMessage] = useState("");
  const [notice, setNotice] = useState("");
  const utils = trpc.useUtils();

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);

  const placesQuery = trpc.weather.search.useQuery({ query }, {
    enabled: query.length >= 2,
    retry: false,
    staleTime: 60_000,
  });
  const weatherQuery = trpc.weather.forecast.useQuery(
    { latitude: place?.latitude ?? 0, longitude: place?.longitude ?? 0 },
    { enabled: !!place, retry: false, staleTime: 10 * 60_000, refetchInterval: 15 * 60_000 },
  );
  const savedQuery = trpc.weather.saved.useQuery({ visitorKey }, { enabled: !!visitorKey, retry: false });
  const preferenceQuery = trpc.weather.getPreferences.useQuery({ visitorKey }, { enabled: !!visitorKey, retry: false });
  const saveMutation = trpc.weather.save.useMutation({
    onSuccess: async () => { setNotice("Place saved to your list."); await utils.weather.saved.invalidate(); },
    onError: error => setNotice(error.message || "Could not save this place."),
  });
  const removeMutation = trpc.weather.remove.useMutation({
    onSuccess: async () => { setNotice("Place removed."); await utils.weather.saved.invalidate(); },
    onError: error => setNotice(error.message || "Could not remove this place."),
  });
  const preferenceMutation = trpc.weather.setPreferences.useMutation({
    onError: () => setNotice("Your display preference could not be saved just now."),
  });

  useEffect(() => {
    if (preferenceQuery.data) setUnit(preferenceQuery.data);
  }, [preferenceQuery.data]);
  useEffect(() => {
    if (notice) {
      const timer = window.setTimeout(() => setNotice(""), 3200);
      return () => window.clearTimeout(timer);
    }
  }, [notice]);

  const forecast = weatherQuery.data;
  const advice = useMemo(() => forecast ? getAdvice({ ...forecast.current, daily: forecast.daily }) : [], [forecast]);
  const displayPlace = place ? [place.name, place.admin1, place.country].filter(Boolean).join(", ") : "Your place, your forecast";
  const isSaved = !!place && (savedQuery.data ?? []).some((item: SavedPlace) => item.placeId === place.id);

  function choosePlace(result: Place) {
    setPlace(result);
    setInput("");
    setQuery("");
    setGeoMessage("");
  }

  function useMyLocation() {
    setGeoMessage("");
    if (!navigator.geolocation) {
      setGeoMessage("Location sharing is not available in this browser. Search for a place instead.");
      return;
    }
    setGeoMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const placeId = Math.round((coords.latitude + 90) * 100) * 36_001 + Math.round((coords.longitude + 180) * 100) + 1;
        choosePlace({ id: placeId, name: "Nearby", latitude: coords.latitude, longitude: coords.longitude });
      },
      error => setGeoMessage(error.code === error.PERMISSION_DENIED
        ? "Location permission was declined. You can still search for any city."
        : "We couldn't determine your location. Please try again or search for a place."),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  }

  function saveCurrentPlace() {
    if (!place || !visitorKey) {
      setNotice("Saved places need browser storage enabled on this device.");
      return;
    }
    saveMutation.mutate({
      visitorKey,
      place: {
        placeId: place.id,
        name: place.name,
        region: place.admin1,
        country: place.country,
        latitude: place.latitude,
        longitude: place.longitude,
      },
    });
  }

  function changeUnit(next: Unit) {
    setUnit(next);
    if (visitorKey) preferenceMutation.mutate({ visitorKey, temperatureUnit: next });
  }

  const today = forecast?.daily[0];
  const timestamp = localClockLabel(forecast?.current.time);

  return (
    <div className="weather-app">
      <header className="topbar">
        <a className="brand" href="/" aria-label="WeatherWise home">
          <span className="brand-mark"><Compass size={20} strokeWidth={2.1} /></span>
          <span>weather<span className="brand-light">wise</span></span>
        </a>
        <div className="topbar-right">
          <span className="live-label"><span className="live-dot" /> LIVE CONDITIONS</span>
          <div className="unit-switch" role="group" aria-label="Temperature units">
            <button type="button" className={unit === "celsius" ? "unit-active" : ""} onClick={() => changeUnit("celsius")} aria-pressed={unit === "celsius"}>°C</button>
            <button type="button" className={unit === "fahrenheit" ? "unit-active" : ""} onClick={() => changeUnit("fahrenheit")} aria-pressed={unit === "fahrenheit"}>°F</button>
          </div>
        </div>
      </header>

      <main className="page-wrap">
        <section className="intro-row">
          <div>
            <p className="eyebrow">YOUR EVERYDAY WEATHER DESK</p>
            <h1>A little more ready<br className="desktop-break" /> for <em>whatever’s outside.</em></h1>
          </div>
          <p className="intro-note">The forecast is just the start.<br />Let’s make a plan for your day.</p>
        </section>

        <section className="workspace" aria-label="Weather dashboard">
          <aside className="place-rail">
            <div className="rail-title"><span>YOUR PLACE</span><MapPin size={15} /></div>
            <label className="search-box">
              <Search size={18} aria-hidden="true" />
              <input value={input} onChange={event => setInput(event.target.value)} placeholder="Search city or town" aria-label="Search city or town" autoComplete="off" />
              {input && <button className="clear-search" type="button" onClick={() => setInput("")} aria-label="Clear search"><X size={15} /></button>}
            </label>
            {query.length >= 2 && (
              <div className="search-results" role="listbox" aria-label="Matching places">
                {placesQuery.isLoading && <p className="result-muted">Finding places…</p>}
                {placesQuery.error && <p className="result-muted">Places are unavailable. Try again in a moment.</p>}
                {!placesQuery.isLoading && !placesQuery.error && placesQuery.data?.length === 0 && <p className="result-muted">No matches yet. Try a nearby city.</p>}
                {placesQuery.data?.map(item => (
                  <button key={`${item.id}-${item.latitude}`} type="button" className="result-option" role="option" onClick={() => choosePlace(item)}>
                    <MapPin size={15} /><span><strong>{item.name}</strong><small>{[item.admin1, item.country].filter(Boolean).join(", ")}</small></span><ArrowRight size={15} />
                  </button>
                ))}
              </div>
            )}
            <button type="button" className="location-button" onClick={useMyLocation}><LocateFixed size={16} /> Use my location</button>
            {geoMessage && <p className="inline-message" role="status">{geoMessage}</p>}

            <div className="rail-divider" />
            <div className="saved-heading"><span>YOUR PLACES</span><span>{savedQuery.data?.length ?? 0}/8</span></div>
            <div className="saved-list">
              {savedQuery.isLoading && <p className="saved-empty">Loading saved places…</p>}
              {savedQuery.error && <p className="saved-empty">Saved places are temporarily unavailable.</p>}
              {!savedQuery.isLoading && !savedQuery.error && savedQuery.data?.length === 0 && <p className="saved-empty">Your go-to places will live here.</p>}
              {(savedQuery.data ?? []).map((item: SavedPlace) => (
                <div className="saved-row" key={item.id}>
                  <button type="button" className="saved-place" onClick={() => choosePlace({ id: item.placeId, name: item.name, latitude: item.latitude, longitude: item.longitude, admin1: item.region ?? undefined, country: item.country ?? undefined })}>
                    <span className="saved-pin"><MapPin size={14} /></span><span>{item.name}<small>{item.country || item.region || "Saved place"}</small></span>
                  </button>
                  <button type="button" className="remove-place" onClick={() => removeMutation.mutate({ visitorKey, id: item.id })} aria-label={`Remove ${item.name}`}><X size={14} /></button>
                </div>
              ))}
            </div>
            <div className="privacy-note"><span className="privacy-icon"><Check size={14} /></span><p>Your location is only used when you ask. We don’t keep a location history.</p></div>
          </aside>

          <div className="weather-content">
            {!place ? (
              <section className="welcome-panel">
                <div className="welcome-orbit orbit-one" /><div className="welcome-orbit orbit-two" />
                <div className="welcome-icon"><Sun size={38} strokeWidth={1.3} /></div>
                <p className="eyebrow">A CLEARER KIND OF FORECAST</p>
                <h2>Where are you<br /><em>heading today?</em></h2>
                <p className="welcome-copy">Search for a place or share your location to see the weather, what to wear, and a few thoughtful ideas for the day.</p>
                <button type="button" className="welcome-button" onClick={useMyLocation}><LocateFixed size={17} /> Find my weather <ArrowRight size={16} /></button>
                <span className="welcome-foot">No sign-up needed · Your location stays yours</span>
              </section>
            ) : weatherQuery.isLoading ? (
              <section className="loading-panel" role="status"><span className="loading-sun"><Sun size={34} /></span><h2>Checking the sky…</h2><p>Getting the latest conditions for {displayPlace}.</p><div className="loading-track"><span /></div></section>
            ) : weatherQuery.error ? (
              <section className="error-panel" role="alert"><span className="error-icon"><Cloud size={30} /></span><p className="eyebrow">WEATHER UPDATE</p><h2>We couldn’t reach the forecast.</h2><p>Check your connection and try again. Your saved places are still safe.</p><button type="button" className="outline-button" onClick={() => void weatherQuery.refetch()}><RefreshCw size={16} /> Try again</button></section>
            ) : forecast && today ? (
              <>
                <section className="current-panel">
                  <div className="current-topline"><div><p className="eyebrow">RIGHT NOW <span className="topline-dot">·</span> {timestamp || "LOCAL TIME"}</p><h2>{displayPlace}</h2></div>
                    <div className="current-actions"><button type="button" className={`icon-action ${isSaved ? "saved-active" : ""}`} onClick={saveCurrentPlace} disabled={isSaved || saveMutation.isPending} aria-label={isSaved ? "Place saved" : "Save this place"} title={isSaved ? "Saved" : "Save place"}>{isSaved ? <Check size={17} /> : <Bookmark size={17} />}</button><button type="button" className="icon-action" onClick={() => void weatherQuery.refetch()} aria-label="Refresh forecast" title="Refresh forecast"><RefreshCw size={16} /></button></div>
                  </div>
                  <div className="current-main">
                    <div className="temperature-block"><div className="temperature-line"><span className="temperature">{toDisplay(forecast.current.temperature, unit)}°</span><span className="temperature-unit">{unit === "celsius" ? "C" : "F"}</span></div><p className="condition-text">{forecast.current.description}</p><p className="feels-line">Feels like {toDisplay(forecast.current.feelsLike, unit)}°</p></div>
                    <div className={`weather-illustration ${forecast.current.code >= 51 ? "weather-rain" : ""}`}>{iconFor(forecast.current.code, 88)}<span className="illustration-orbit" /></div>
                  </div>
                  <div className="metrics-row">
                    <div className="metric"><span className="metric-icon"><Droplets size={16} /></span><span><small>HUMIDITY</small><strong>{forecast.current.humidity}%</strong></span></div>
                    <div className="metric"><span className="metric-icon"><Wind size={16} /></span><span><small>WIND</small><strong>{Math.round(forecast.current.wind)} <i>km/h</i></strong></span></div>
                    <div className="metric"><span className="metric-icon"><Umbrella size={16} /></span><span><small>RAIN NOW</small><strong>{forecast.current.precipitation} <i>mm</i></strong></span></div>
                    <div className="metric"><span className="metric-icon"><Thermometer size={16} /></span><span><small>UV PEAK</small><strong>{today.uvIndex == null ? "—" : Math.round(today.uvIndex)}</strong></span></div>
                  </div>
                </section>

                <section className="forecast-section">
                  <div className="section-heading"><div><p className="eyebrow">AHEAD OF THE DAY</p><h3>The week, at a glance</h3></div><span className="forecast-local"><span className="live-dot" /> 7-DAY FORECAST</span></div>
                  <div className="forecast-list">
                    {forecast.daily.slice(0, 7).map((day, index) => (
                      <div className={`forecast-day ${index === 0 ? "forecast-today" : ""}`} key={day.date}>
                        <div className="forecast-name"><strong>{dateLabel(day.date, index === 0)}</strong><small>{new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`))}</small></div>
                        <span className={`forecast-icon ${day.code >= 51 ? "forecast-wet" : ""}`} role="img" aria-label={day.description} title={day.description}>{iconFor(day.code, 21)}</span>
                        <div className="rain-prob" title="Chance of precipitation"><Droplets size={12} />{day.precipitationProbability ?? 0}%</div>
                        <div className="forecast-range"><span>{toDisplay(day.high, unit)}°</span><div className="range-line"><i style={{ left: `${Math.max(0, Math.min(100, (day.low + 5) * 2))}%`, right: `${Math.max(0, 100 - Math.min(100, (day.high + 5) * 2))}%` }} /></div><small>{toDisplay(day.low, unit)}°</small></div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="advice-section">
                  <div className="section-heading advice-heading"><div><p className="eyebrow">A FEW IDEAS FOR TODAY</p><h3>Make the most of it.</h3></div><span className="advice-spark">✳</span></div>
                  <div className="advice-grid">
                    {advice.map(item => <article className="advice-card" key={item.eyebrow}><span className="advice-mark">{item.icon === "clothes" ? <Thermometer size={18} /> : item.icon === "food" ? <Sun size={18} /> : <ArrowUp size={18} />}</span><p className="eyebrow">{item.eyebrow}</p><h4>{item.title}</h4><p className="advice-detail">{item.detail}</p></article>)}
                  </div>
                  <p className="advice-disclaimer">Ideas are general guidance based on the forecast—not a substitute for local weather alerts or personal needs.</p>
                </section>
                <footer className="data-footer"><span>Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></span><span>Updated at {timestamp || "local time"} · {forecast.timezone || "Local time"}</span></footer>
              </>
            ) : null}
          </div>
        </section>
      </main>
      {notice && <div className="toast-note" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14} /></button></div>}
      <button className="scroll-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top"><ArrowUp size={17} /></button>
    </div>
  );
}
