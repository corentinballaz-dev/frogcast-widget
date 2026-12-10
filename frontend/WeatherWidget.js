// UI text and weather condition labels, in English and French. Selected once per widget
// instance based on the browser's language (this.locale), and read through this.t(key) /
// this.translateCondition(stateKey).
// Folder the script is served from: the logo is loaded next to it, so the widget works on any
// site that includes WeatherWidget.js from its hosted URL.
const WIDGET_BASE_URL = (() => {
  try {
    return new URL(".", document.currentScript?.src || location.href).href;
  } catch (e) {
    return "";
  }
})();

const TRANSLATIONS = {
  en: {
    forecast: "Forecast",
    hourlyDetails: "Hourly details",
    poweredBy: "Powered by",
    apparentTemperature: "Apparent temperature",
    feelsLike: "feels like",
    precipitation: "Precipitation:",
    wind: "Wind:",
    today: "Today",
    todayShort: "Today",
    precipitationShort: "Precip.",
    rainLabel: "Rain",
    snowWaterLabel: "Snow (water equivalent)",
    windShort: "Wind",
    cardinals: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
    metricTemp: "Temperature",
    metricHumidity: "Humidity",
    metricWindAvg: "Wind speed",
    metricGusts: "Gusts",
    weekdayLocale: "en-US",
    noData: "No data",
    conditions: {
      sunny: "Sunny",
      "partly-cloudy": "Partly Cloudy",
      "mostly-cloudy": "Mostly Cloudy",
      overcast: "Overcast",
      "clear-night": "Clear Night",
      "partly-cloudy-night": "Partly Cloudy Night",
      "mostly-cloudy-night": "Mostly Cloudy Night",
      rain: "Rain",
      "heavy-rain": "Heavy Rain",
      snow: "Snow",
      "snow-and-rain": "Snow And Rain",
      "light-thunderstorm": "Light Thunderstorm",
      "moderate-thunderstorm": "Moderate Thunderstorm",
      "severe-thunderstorm": "Severe Thunderstorm"
    }
  },
  fr: {
    forecast: "Prévisions",
    hourlyDetails: "Détails horaires",
    poweredBy: "Propulsé par",
    apparentTemperature: "Température ressentie",
    feelsLike: "ressenti",
    precipitation: "Précipitations :",
    wind: "Vent :",
    today: "Aujourd'hui",
    todayShort: "Auj.",
    precipitationShort: "Précip.",
    rainLabel: "Pluie",
    snowWaterLabel: "Neige (équivalent en eau)",
    windShort: "Vent",
    cardinals: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"],
    metricTemp: "Température",
    metricHumidity: "Humidité",
    metricWindAvg: "Vent moyen",
    metricGusts: "Rafales",
    weekdayLocale: "fr-FR",
    noData: "Aucune donnée",
    conditions: {
      sunny: "Ensoleillé",
      "partly-cloudy": "Partiellement nuageux",
      "mostly-cloudy": "Très nuageux",
      overcast: "Couvert",
      "clear-night": "Ciel dégagé",
      "partly-cloudy-night": "Partiellement nuageux",
      "mostly-cloudy-night": "Très nuageux",
      rain: "Pluie",
      "heavy-rain": "Fortes pluies",
      snow: "Neige",
      "snow-and-rain": "Pluie et neige",
      "light-thunderstorm": "Orage faible",
      "moderate-thunderstorm": "Orage modéré",
      "severe-thunderstorm": "Orage violent"
    }
  }
};

class WeatherWidget extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.mainColor = "#033C40";
    this.latitude = null;
    // If set (via the "location" attribute), forecasts are geocoded for this address/city
    // instead of using the visitor's browser geolocation.
    this.locationOverride = null;
    this.longitude = null;
    this.baseApi = "https://api.frogcast.com/api/v1";
    this.weatherData = {
      t2m: null,
      rh2m: null,
      windSpeed: null,
      windDirection: null,
      tcc: null,
      mtpa: null,
      ghi: null,
      mtpr: null,
      mtsr: null,
      storm_idx: null,
      windGust: null
    };
    this.selectedDayIndex = 0;
    this.dayAmount = 5;
    this.widgetToken = null;
    this.forecastHorizon = false;
    this.useFahrenheit = false;
    this.useMph = false;
    this.use24h = false;
    this.useInches = false;
    this.widgetSize = "large";
    this.selectedMetric = "t2m";
    // Detect the visitor's browser language once, at construction time. Only French vs English
    // is supported for now - defaults to English for anything else.
    this.locale = (navigator.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
  }

  /**
   * 
   */
  connectedCallback() {
    // this.initSettings();    
    WeatherWidget.ensureFont();
    this.render();
    this.setupEvents();
    this.loadForecast();
  }

  /**
   * Loads Montserrat once per page, from the "fonts" folder next to WeatherWidget.js (no call
   * to Google Fonts: the visitors' IP addresses aren't sent to a third party). @font-face inside
   * a Shadow DOM is ignored by browsers, so it is declared in the host document's <head>, under
   * a family name of its own so it never changes the fonts of the host site.
   * Variable font files: one file covers every weight; latin-ext only loads if a city name needs it.
   */
  static ensureFont() {
    if (document.getElementById("frogcast-widget-font")) return;
    const face = (file, range) => `@font-face {
      font-family: "Frogcast Montserrat";
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url("${WIDGET_BASE_URL}fonts/${file}") format("woff2");
      unicode-range: ${range};
    }`;
    const style = document.createElement("style");
    style.id = "frogcast-widget-font";
    style.textContent = [
      face("montserrat-latin-ext.woff2", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF"),
      face("montserrat-latin.woff2", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"),
    ].join("\n");
    (document.head || document.documentElement).appendChild(style);
  }

  /**
   * Small localStorage cache shared by every widget on the site. Fail-safe: private mode,
   * blocked storage or a full quota simply mean "no cache".
   */
  /**
   * Runs fetcher() once per key at a time: several widgets of the same page asking for the
   * same place share one request instead of each calling the proxy / geocoder.
   */
  static shared(key, fetcher) {
    const inflight = WeatherWidget.inflight || (WeatherWidget.inflight = new Map());
    if (inflight.has(key)) return inflight.get(key);
    const promise = Promise.resolve().then(fetcher).finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }

  static cacheGet(key, maxAgeMs) {
    try {
      const raw = localStorage.getItem(`frogcast-widget:${key}`);
      if (!raw) return undefined;
      const { t, v } = JSON.parse(raw);
      if (Date.now() - t > maxAgeMs) return undefined;
      return v;
    } catch (e) {
      return undefined;
    }
  }

  static cacheSet(key, value) {
    if (key.startsWith("fc:")) WeatherWidget.cachePrune("frogcast-widget:fc:", 30 * 60e3);
    try {
      localStorage.setItem(`frogcast-widget:${key}`, JSON.stringify({ t: Date.now(), v: value }));
    } catch (e) {
      // storage full or unavailable: drop old forecast entries once, then give up silently
      try {
        Object.keys(localStorage)
          .filter(k => k.startsWith("frogcast-widget:fc:"))
          .forEach(k => localStorage.removeItem(k));
        localStorage.setItem(`frogcast-widget:${key}`, JSON.stringify({ t: Date.now(), v: value }));
      } catch (e2) { /* no cache */ }
    }
  }

  /** Looks up a UI string in the active language (this.locale), falling back to English. */
  t(key) {
    return (TRANSLATIONS[this.locale] && TRANSLATIONS[this.locale][key])
      ?? TRANSLATIONS.en[key]
      ?? key;
  }

  /**
   * Translates a weather condition state key (e.g. "partly-cloudy", "heavy-rain") into the
   * active language. Falls back to the generic "Partly Cloudy"-style capitalization for any
   * key not in the dictionary (e.g. a state added later and not yet translated).
   */
  translateCondition(stateKey) {
    if (!stateKey) return stateKey;
    const dict = TRANSLATIONS[this.locale]?.conditions || TRANSLATIONS.en.conditions;
    return dict[stateKey] || this.formatWeatherLabel(stateKey);
  }

  /**
   * Sets the names of the observed attributes in the widget's html
   */
  static get observedAttributes() {
    return ["main-color", "day-amount", "widget-token", "temp-unit", "wind-unit", "time-format", "precip-unit", "widget-size", "location"];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;

    switch (name) {
      case "main-color":
        this.mainColor = newValue || "#033C40";
        if (this.shadowRoot) this.applyTheme();
        break;
      case "widget-token" : 
        this.widgetToken = newValue;
        break;
      case "day-amount": {
        const parsedDays = parseInt(newValue, 10);
        this.dayAmount = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 5;
        break;
      }
      case "temp-unit":
        this.useFahrenheit = newValue === "f";
        break;
      case "wind-unit":
        this.useMph = newValue === "mph";
        break;
      case "time-format":
        this.use24h = newValue === "24h";
        break;
      case "precip-unit":
        this.useInches = newValue === "in";
        break;
      case "widget-size":
        this.widgetSize = ["small", "medium", "large", "banner", "ticker", "square", "large-courbe", "banner-courbe"].includes(newValue) ? newValue : "large";
        if (this.shadowRoot) {
          this.applySize();
          this.updateCompactViews();
        }
        break;
      case "location":
        // If set, the widget geocodes this address/city instead of using the visitor's
        // browser geolocation - lets integrators pin the widget to a fixed place.
        this.locationOverride = newValue || null;
        break;
    }
  }

  /**
   * Applies the widget size class without a full re-render (used when the attribute changes after first render)
   */
  applySize() {
    const widgetEl = this.shadowRoot.querySelector(".widget");
    if (!widgetEl) return;
    widgetEl.classList.remove("widget--small", "widget--medium", "widget--large", "widget--banner", "widget--ticker", "widget--square", "widget--large-courbe", "widget--banner-courbe");
    widgetEl.classList.add(`widget--${this.widgetSize}`);
  }

  /**
   * Applies the custom color
   */
  applyTheme() {
    this.style.setProperty("--main-color", this.mainColor);
    // white text by default; on a light background (white text would be hard to read) the
    // text, the borders and the small icons switch to near-black
    const dark = WeatherWidget.prefersDarkText(this.mainColor);
    this.style.setProperty("--fg-rgb", dark ? "17, 17, 17" : "255, 255, 255");
    this.style.setProperty("--icon-outline", dark
      ? "drop-shadow(0 0 0.6px rgba(0, 0, 0, 0.55)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.18))"
      : "none");
  }

  /**
   * True when dark text reads better than white text on this background colour (WCAG contrast).
   * Accepts any CSS colour (hex, rgb(), hsl(), names). Mostly transparent colours keep white text.
   */
  static prefersDarkText(color) {
    try {
      const ctx = WeatherWidget.colorCtx || (WeatherWidget.colorCtx = document.createElement("canvas").getContext("2d"));
      ctx.fillStyle = "#033C40";
      ctx.fillStyle = String(color || "");
      const value = ctx.fillStyle; // normalized: "#rrggbb" or "rgba(r, g, b, a)"
      let r, g, b, a = 1;
      if (value[0] === "#") {
        [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
      } else {
        [r, g, b, a = 1] = (value.match(/[\d.]+/g) || []).map(Number);
      }
      if (a < 0.5) return false;
      const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const withWhite = 1.05 / (L + 0.05);
      const withDark = (L + 0.05) / (0.0056 + 0.05); // #111
      return withDark > withWhite;
    } catch (e) {
      return false;
    }
  }

  /**
   * HTML CSS of the widget, hidden icons 
   */
  render() {

    this.shadowRoot.innerHTML = `
  <style>

    :host {
      display: block;
      font-family: 'Frogcast Montserrat', 'Montserrat', Arial, sans-serif;
      background: transparent;
      /* inherited text properties cross the Shadow DOM: reset them so the host site's theme
         (big body font-size, line-height, letter-spacing, uppercase...) can't break the layout */
      font-size: 16px;
      font-weight: 400;
      font-style: normal;
      line-height: normal;
      letter-spacing: normal;
      word-spacing: normal;
      text-transform: none;
      text-align: left;
      text-indent: 0;
      text-shadow: none;
      white-space: normal;
      direction: ltr;
    }

    .widget {
      width: 100%;
      max-width: 560px;
      padding: 16px;
      padding-top: 10px;
      border: 1px solid #ddd;
      border-radius: 14px;
      background: var(--main-color, #033C40);
      box-sizing: border-box;
      color: rgb(var(--fg-rgb, 255, 255, 255));
      overflow: hidden;
    }

    /* --- Size variants --- */

    .widget--large {
      max-width: 560px;
    }

    .widget--medium {
      max-width: 380px;
    }

    .widget--medium .hourly {
      display: none;
    }

    .widget--medium .brand-logo {
      width: 5.5em;
    }

    .widget--small {
      max-width: 240px;
      padding: 14px;
    }

    .widget--small .forecast,
    .widget--small .hourly,
    .widget--small #current-weather,
    .widget--small .branding {
      display: none;
    }

    .current-icon {
      display: none;
    }

    .widget--small .current-icon {
      display: flex;
      width: 4.5em;
      height: 4.5em;
      flex-shrink: 0;
      overflow: hidden;
    }

    .widget--small .current-icon .weather-icon {
      width: 100%;
      height: 100%;
    }

    .widget--small .top-row {
      gap: 0.6em;
      align-items: center;
    }

    .widget--small .brand-logo {
      align-self: flex-start;
    }

    .widget--small .additional-weather {
      flex-wrap: nowrap;
      gap: 6px;
    }

    .widget--small .current-precipitation,
    .widget--small .current-wind {
      flex-shrink: 1;
      min-width: 0;
    }

    .widget--small .weather-text {
      flex: 1;
      min-width: 0;
    }

    .widget--small #temperature {
      font-size: 40px;
    }

    .widget--small .brand-logo {
      width: 3em;
    }

    .widget--small #apparent-temperature {
      display: none;
    }

    /* --- Compact strip (ticker only) --- */

    .compact-strip {
      display: none;
    }

    .widget--ticker .compact-strip {
      display: block;
    }

    .widget--banner .hourly,
    .widget--banner-courbe .hourly,
    .widget--ticker .current,
    .widget--ticker .forecast,
    .widget--ticker .hourly,
    .widget--square .current,
    .widget--square .forecast,
    .widget--square .hourly {
      display: none;
    }

    .hourly-chart {
      display: none;
    }

    .widget--large-courbe .hourly-chart,
    .widget--banner-courbe .hourly-chart {
      display: block;
      margin-top: 20px;
    }

    .widget--large-courbe .hourly,
    .widget--banner-courbe .hourly {
      display: none;
    }


    .hourly-chart__title {
      margin: 0 0 12px;
      font-size: 14px;
      font-weight: 600;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.85);
    }

    .hourly-chart__metrics {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .hourly-chart__metric-btn {
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.7);
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.08);
      border: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.15);
      border-radius: 999px;
      padding: 6px 14px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .hourly-chart__metric-btn:hover {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.15);
    }

    .hourly-chart__metric-btn--active {
      background: rgb(var(--fg-rgb, 255, 255, 255));
      color: var(--main-color, #033C40);
      border-color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .hourly-chart__scroll {
      overflow-x: auto;
      scrollbar-width: thin;
      scrollbar-color: rgba(var(--fg-rgb, 255, 255, 255), 0.35) rgba(var(--fg-rgb, 255, 255, 255), 0.08);
    }

    .hourly-chart__wrap {
      position: relative;
    }

    .hourly-chart__scroll::-webkit-scrollbar {
      height: 6px;
    }

    .hourly-chart__scroll::-webkit-scrollbar-track {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.08);
      border-radius: 999px;
    }

    .hourly-chart__scroll::-webkit-scrollbar-thumb {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.35);
      border-radius: 999px;
    }

    .hourly-chart__scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.5);
    }

    .hourly-chart__tooltip {
      position: absolute;
      display: none;
      pointer-events: none;
      transform: translate(-50%, -100%);
      background: rgba(0, 0, 0, 0.85);
      color: rgb(var(--fg-rgb, 255, 255, 255));
      font-size: 12px;
      font-weight: 600;
      padding: 4px 9px;
      border-radius: 6px;
      white-space: nowrap;
      z-index: 5;
      top: 0;
      left: 0;
    }

    .hourly-chart__tooltip::after {
      content: "";
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 5px solid transparent;
      border-top-color: rgba(0, 0, 0, 0.85);
    }

    .hourly-chart-bar,
    .hourly-chart-arrow {
      cursor: pointer;
    }

    .hourly-chart__svg {
      display: block;
    }

    .hourly-chart__value-label {
      fill: rgb(var(--fg-rgb, 255, 255, 255));
      font-size: 11px;
      font-weight: 600;
    }

    .hourly-chart__time-label {
      fill: rgba(var(--fg-rgb, 255, 255, 255), 0.6);
      font-size: 11px;
    }

    .hourly-chart__baseline {
      stroke: rgba(var(--fg-rgb, 255, 255, 255), 0.2);
      stroke-width: 1;
    }

    /* Banner: same card look as large, just full-width and without hourly details */
    .widget--banner,
    .widget--banner-courbe {
      max-width: 100%;
    }

    .widget--banner .top-row,
    .widget--banner-courbe .top-row {
      justify-content: space-between;
    }

    .widget--ticker {
      max-width: 100%;
      padding: 10px 16px;
      border-radius: 999px;
    }

    .compact-strip__track {
      display: flex;
      align-items: center;
      gap: 0.6em;
      white-space: nowrap;
      font-size: 14px;
    }

    .widget--ticker .compact-strip {
      overflow: hidden;
      mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent);
    }

    .widget--ticker .compact-strip__track {
      width: max-content;
      animation: ticker-scroll 25s linear infinite;
    }

    .widget--ticker .compact-strip__track:hover {
      animation-play-state: paused;
    }

    @keyframes ticker-scroll {
      from { transform: translateX(0); }
      to { transform: translateX(-50%); }
    }

    .compact-strip__group {
      display: flex;
      align-items: center;
      gap: 0.6em;
      flex-shrink: 0;
    }

    .compact-strip__sep {
      opacity: 0.5;
    }

    .compact-strip__temp {
      font-weight: bold;
    }

    .compact-strip__inline-icon {
      width: 1.1em;
      height: 1.1em;
      vertical-align: middle;
      flex-shrink: 0;
    }

    .compact-strip__location {
      font-family: 'Frogcast Montserrat', 'Montserrat', Arial, sans-serif;
      font-size: 15px;
      font-weight: 700;
    }

    .compact-strip__group .compact-day__label {
      font-family: 'Frogcast Montserrat', 'Montserrat', Arial, sans-serif;
      font-size: 14px;
      font-weight: 700;
    }

    .compact-day {
      display: inline-flex;
      align-items: center;
      gap: 0.35em;
      flex-shrink: 0;
    }

    .compact-day__icon {
      width: 1.4em;
      height: 1.4em;
      display: inline-flex;
      overflow: hidden;
    }

    .compact-day__icon .weather-icon {
      width: 100%;
      height: 100%;
    }

    .compact-day__precip {
      opacity: 0.75;
    }

    .compact-day__min {
      opacity: 0.6;
    }

    /* --- Discreet square format --- */

    .square-card {
      display: none;
    }

    .widget--square .square-card {
      display: block;
    }

    .widget--square {
      max-width: 220px;
      padding-top: 16px;
      display: flex;
      flex-direction: column;
    }

    .square-card__header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
    }

    .square-card__location {
      font-size: 15px;
      font-weight: 600;
    }

    .square-card__icon {
      width: 2.2em;
      height: 2.2em;
      flex-shrink: 0;
      overflow: hidden;
    }

    .square-card__icon .weather-icon {
      width: 100%;
      height: 100%;
    }

    .square-card__temp {
      font-size: 48px;
      font-weight: 700;
      margin: 4px 0 0;
      line-height: 1;
    }

    .square-card__sub {
      margin: 6px 0 0;
      font-size: 13px;
      opacity: 0.85;
    }

    .square-card__pills {
      margin-top: 10px;
      display: flex;
      flex-wrap: nowrap;
      gap: 6px;
    }

    .square-card__pill {
      flex-shrink: 1;
      min-width: 0;
    }

    .square-card__pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.12);
    }

    .square-card__hr {
      border: none;
      border-top: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.15);
      margin: 12px 0;
    }

    .square-card__days {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 12px;
      max-height: 220px;
      overflow-y: auto;
      scrollbar-width: thin;
    }

    .square-card__days .compact-day {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 8px;
      width: 100%;
    }

    .square-card__days .compact-day__label {
      font-size: 12px;
      opacity: 0.8;
      width: 3em;
      flex-shrink: 0;
    }

    .square-card__days .compact-day__icon {
      width: 1.6em;
      height: 1.6em;
      flex-shrink: 0;
    }

    .square-card__days .compact-day__temps {
      display: flex;
      gap: 6px;
      margin-left: auto;
    }

    .square-card__days .compact-day__max {
      font-weight: 700;
    }

    .square-card__days .compact-day__min {
      opacity: 0.6;
    }

    .square-card__days .compact-day__precip {
      font-size: 11px;
      opacity: 0.7;
      width: 3.5em;
      text-align: right;
      flex-shrink: 0;
    }

    .brand-name {
      align-self: flex-end;
      display: inline-flex;
      width: fit-content;
    }

    .brand-name a {
      display: block;
    }

    .top-row {
      display: flex;
      align-items: top;
      gap: 2em;
      padding: 0;
    }

    .brand-logo {
      width: 10em;
      height: auto;
      display: block;
      object-fit: contain;
      flex-shrink: 0;
    }

    .weather-text {
      display: flex;
      flex-direction: column;
      padding-top: 1em;
      flex: 1;
      min-width: 0;
    }

    #location {
      margin: 0 0 6px 0;
      font-weight: bold;
      font-size: 1.2em; 
    }

    .current {
      display: flex;
      flex-direction: column;
      margin-top: 8px;
      text-align: left;
    }

    .temperature-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    #temperature {
      margin: 0;
      font-size: 64px;
      line-height: 0.9;
      font-weight: 700;
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .weather-details {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
    }

    #current-weather,
    #apparent-temperature {
      margin: 0;
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    #current-weather {
      font-size: 18px;
      font-weight: 600;
    }

    #apparent-temperature {
      font-size: 14px;
      opacity: 0.85;
    }
    .additional-weather {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 10px;
      margin-top: 10px;
      flex-wrap: wrap;
    }

    .current-precipitation,
    .current-wind {
      display: flex;
      align-items: center;
      justify-content: center;
      padding-right: 1em;
      border-radius: 999px;
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.08);
      border: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.2);
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.9);
      font-size: 14px;
      font-weight: 600;
      white-space: nowrap;
    }

    .current-precipitation p,
    .current-wind p {
      margin: 0;
    }
    .info h2 {
      margin: 0 0 6px;
      font-size: 20px;
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .info p {
      margin: 0 0 12px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.8);
    }

    .main-condition {
      display: flex;
      gap: 16px;
      margin: 18px 0;
      padding: 14px 0;
      border-top: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.15);
      border-bottom: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.15);
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .main-condition > div {
      flex: 1;
    }

    .main-condition p {
      margin: 0;
    }

    .main-condition [id^="label-"] {
      font-size: 13px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.75);
      margin-bottom: 6px;
    }

    .main-condition [id="humidity"],
    .main-condition [id="cloudCover"],
    .main-condition [id="windSpeed"] {
      font-size: 18px;
      font-weight: 600;
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .branding {
      margin: 14px 0;
      font-size: 12px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.7);
    }

    .widget--ticker .branding {
      display: none;
    }

    .compact-strip__branding {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      opacity: 0.7;
      font-size: 13px;
      margin-right: 3em;
    }

    .compact-strip__branding a {
      color: inherit;
      text-decoration: none;
    }

    .compact-strip__logo {
      height: 2.3em;
      width: auto;
      display: block;
      margin: -0.5em 0;
    }

    .compact-strip__day-sep {
      opacity: 0.35;
    }

    .forecast {
      margin-top: 18px;
    }

    .forecast__title {
      margin: 0 0 12px;
      font-size: 14px;
      font-weight: 600;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.85);
    }

    .forecast__days {
      display: flex;
      gap: 12px;
      padding-bottom: 6px;
    }

    .forecast__day {
      flex: 1 1 0;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px 12px; 
      border-radius: 12px;
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.06);
      text-align: center;
      transition: all 0.2s ease;
      cursor: pointer;
      border: 1px solid transparent;
    }

    .forecast__day:hover {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.1);
    }

    .forecast__day--selected {
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.16);
      border: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.5);
      box-shadow: 0 0 0 1px rgba(var(--fg-rgb, 255, 255, 255), 0.15) inset;
    }
    
    .forecast__icon {
      width: 100%;
      max-width: 6em;
      aspect-ratio: 1 / 1;
      height: auto;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding:0;
      overflow: hidden;
    }

    .forecast__temp-group {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .forecast__temp-group--horizontal {
      flex-direction: row;
      gap: 8px;
      margin-bottom: 12px;
    }

    .forecast__temp-group--vertical {
      flex-direction: column;
      gap: 2px;
    }

    .forecast__temp-max {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      color: rgb(var(--fg-rgb, 255, 255, 255));
    }

    .forecast__temp-min {
      margin: 0;
      font-size: 14px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.6);
    }

    .forecast__extra {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
      border-top: 1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.1);
      padding-top: 8px;
    }

    .forecast__extra-item {
      margin: 0;
      font-size: 13px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.8);
      display: flex;
      justify-content: space-between;
    }

    .forecast__extra-label {
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.4);
      font-weight: 500;
    }

    .forecast__day:not(.forecast__day--3day) .forecast__extra-item {
      flex-direction: column;
      align-items: center;
      gap: 0;
      font-size: 11px;
    }

    .forecast__day:not(.forecast__day--3day) .forecast__extra-label {
      font-size: 10px;
    }

    .hourly {
      margin-top: 18px;
    }

    .hourly__title {
      margin: 0 0 12px;
      font-size: 14px;
      font-weight: 600;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.85);
    }

    .hourly__list {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding-bottom: 6px;
      scrollbar-width: thin;
      scroll-snap-type: x proximity;
    }

    .hourly__item {
      flex: 0 0 75px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 12px 10px;
      border-radius: 12px;
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.06);
      scroll-snap-align: start;
    }

    .hourly__time {
      font-size: 13px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.75);
      margin: 0;
    }

    .hourly__icon {
      width: 70px;
      height: 70px;
      display: block;
      overflow: hidden;
    }

    .hourly__temp {
      font-size: 16px;
      font-weight: 700;
      color: rgb(var(--fg-rgb, 255, 255, 255));
      margin: 0;
    }

    .hourly__divider {
      width: 100%;
      height: 1px;
      background: rgba(var(--fg-rgb, 255, 255, 255), 0.4);
      margin: 8px 0 12px;
    }

    .hourly__details {
      display: flex;
      flex-direction: column;
      gap: 2px;
      width: 100%;
      margin-top: 4px;
      align-items: center;
    }

    .hourly__details_element {
      display: flex;
      flex-direction: row;
      align-items: center;
    }

    .hourly__details p {
      margin: 0;
      font-size: 12px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.85);
      text-align: center;
    }
    
    .branding {
      margin: 14px 0 0;
      font-size: 12px;
      color: rgba(var(--fg-rgb, 255, 255, 255), 0.7);
    }

    ::slotted(a[slot="branding"]) {
      color: inherit;
      text-decoration: none;
    }

    .branding a:hover {
      text-decoration: underline;
    }
    /* --- Layout fixes (narrow cards, long French labels, mobile) --- */
    .snow-ico{width:1em;height:1em;vertical-align:-0.15em;margin-right:0.15em;flex-shrink:0} .precip-split{display:inline-flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;column-gap:0.3em} .precip-plus{opacity:0.7}
    .square-card__header { align-items: center; }
    .square-card__location { min-width: 0; }
    .square-card__logo-link { flex-shrink: 0; margin: -0.6em -0.4em -0.6em 0; }
    .square-card__logo { width: 6.2em; height: auto; display: block; }
    .square-card__temp-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 4px; }
    .square-card__temp-row .square-card__temp { margin: 0; }
    .square-card__temp-row .square-card__icon { width: 3em; height: 3em; }
    .widget--small .top-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "loc logo" "temp icon"; align-items: center; column-gap: 0.6em; row-gap: 2px; }
    .widget--small .weather-text { display: contents; }
    .widget--small #location { grid-area: loc; min-width: 0; margin: 0; }
    .widget--small .temperature-row { grid-area: temp; }
    .widget--small .current-icon { grid-area: icon; }
    .widget--small .top-row > a { grid-area: logo; align-self: center; }
    .widget--small .brand-logo { width: 6.2em; margin: -0.6em -0.4em -0.6em 0; align-self: center; }
    .widget [stroke="currentColor"] { stroke: rgb(var(--fg-rgb, 255, 255, 255)); }
    .widget [fill="currentColor"] { fill: rgb(var(--fg-rgb, 255, 255, 255)); }
    /* light background: a thin outline keeps the white clouds of the weather icons visible */
    .weather-icon { filter: var(--icon-outline, none); }
    .lbl-short { display: none; }
    .nw, .forecast__label, .hourly__details p, .square-card__pill, .compact-day__precip { white-space: nowrap; }

    .forecast__days { overflow-x: auto; scrollbar-width: thin; gap: 8px; }
    .forecast__day { container-type: inline-size; min-width: 60px; padding-left: 8px; padding-right: 8px; box-sizing: border-box; }
    .forecast__extra-item { gap: 6px; flex-wrap: wrap; }
    .forecast__extra-label { white-space: nowrap; }
    .forecast__extra-value { text-align: right; margin-left: auto; }

    @container (max-width: 130px) {
      .forecast__label .lbl-long, .forecast__extra-label .lbl-long { display: none; }
      .forecast__label .lbl-short, .forecast__extra-label .lbl-short { display: inline; }
    }
    @container (max-width: 160px) {
      .forecast__extra-item { flex-direction: column; align-items: center; gap: 0; font-size: 11px; }
      .forecast__extra-label { font-size: 10px; }
      .forecast__extra-value { text-align: center; margin-left: 0; }
      .precip-split { justify-content: center; }
      .forecast__temp-group--horizontal { flex-direction: column; gap: 2px; }
    }

    .hourly__item { flex-basis: 84px; }
    .hourly__details_element { gap: 4px; }
    .hourly__arrow { flex-shrink: 0; }

    .square-card__pill { padding: 4px 8px; }
    .square-card__days .compact-day__label { width: 3.2em; white-space: nowrap; }
    .square-card__days .compact-day { gap: 6px; }
    .square-card__days .compact-day__precip { width: auto; min-width: 3.6em; }

    .widget--small #location { font-size: 16px; }
    .widget--small .current-icon { width: 3.6em; height: 3.6em; }
  </style>

  <div class="widget widget--${this.widgetSize}">
    <div class="current">
      <div class="top-row">
        <div class="weather-text">
          <p id="location">--</p>
          <div class="temperature-row">
            <p id="temperature">--</p>
            <div class="weather-details">
              <p id="current-weather">--</p>
              <p id="apparent-temperature">--</p>
            </div>
          </div>
        </div>
        <div class="current-icon" id="currentIcon"></div>
        <a href="https://frogcast.com" target="_blank" rel="noopener noreferrer">
          <img class="brand-logo" src="${WIDGET_BASE_URL}frogcast.webp" alt="Frogcast Home">
        </a>
      </div>

      <div class="additional-weather">
        <div class="current-precipitation">
          <svg xmlns="http://www.w3.org/2000/svg" width="2em" height="2em" viewBox="0 0 512 512"><title xmlns="">raindrop-measure</title><defs><linearGradient id="SVGdPJ1vbNB" x1="310.5" x2="425.5" y1="152.5" y2="351.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d4d7dd"/><stop offset=".5" stop-color="#d4d7dd"/><stop offset="1" stop-color="#bec1c6"/></linearGradient><clipPath id="SVGx2lRIdVh"><path fill="none"><animate attributeName="d" calcMode="spline" dur="3s" keySplines=".42, 0, .58, 1; .42, 0, .58, 1" repeatCount="indefinite" values="M168,252H344V380H168Z; M168,220H376V380H168Z; M168,252H344V380H168Z"/></path></clipPath><symbol id="SVG7o6ULbmV" viewBox="0 0 175 260.9"><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M87.5 13.4c-48.7 72-80 117-80 160.7s35.8 79.3 80 79.3s80-35.5 80-79.3s-31.3-88.8-80-160.7Z"/></symbol></defs><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M256 132c-48.7 72-80 117-80 160.8s35.8 79.2 80 79.2s80-35.5 80-79.3S304.7 204 256 132Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="6" d="M352 132h32v240h-32m8-120h24m-16 56h16m-16-120h16"/><g clip-path="url(#SVGx2lRIdVh)"><use width="175" height="260.9" href="#SVG7o6ULbmV" transform="translate(168.61 119.2)"/></g></svg>
          <p id="current-precipitation">--</p>
        </div>
        <div class="current-wind">
          <svg xmlns="http://www.w3.org/2000/svg" width="2em" height="2em" viewBox="0 0 512 512" role="img" style="">
            <title style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto">Wind</title>
            <desc style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto">Deux lignes courbes représentant le vent</desc>
            <defs>
              <symbol id="wind" viewBox="0 0 342 234">
                <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M264.2 21.3A40 40 0 1 1 293 89H9"/>
                <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M148.2 212.7A40 40 0 1 0 177 145H9"/>
              </symbol>
            </defs>
            <use width="342" height="234" href="#wind" transform="translate(85 139)" style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto"/>
          </svg>
          <p id="current-wind">--</p>
        </div>
      </div>
    </div>

    <section class="forecast">
      <p class="forecast__title">${this.t('forecast')}</p>
      <div class="forecast__days" id="forecastDays"></div>
    </section>

    <section class="hourly">
      <h3 class="hourly__title">${this.t('hourlyDetails')}</h3>
      <div class="hourly__list" id="hourlyList"></div>
    </section>

    <!-- Hourly curve chart (large-courbe format) -->
    <section class="hourly-chart">
      <h3 class="hourly-chart__title">${this.t('hourlyDetails')}</h3>
      <div class="hourly-chart__metrics">
        <button type="button" class="hourly-chart__metric-btn hourly-chart__metric-btn--active" data-metric="t2m">${this.t('metricTemp')}</button>
        <button type="button" class="hourly-chart__metric-btn" data-metric="rh2m">${this.t('metricHumidity')}</button>
        <button type="button" class="hourly-chart__metric-btn" data-metric="windSpeed">${this.t('metricWindAvg')}</button>
        <button type="button" class="hourly-chart__metric-btn" data-metric="windGust">${this.t('metricGusts')}</button>
      </div>
      <div class="hourly-chart__wrap">
        <div class="hourly-chart__scroll" id="hourlyChart"></div>
        <div class="hourly-chart__tooltip" id="hourlyChartTooltip"></div>
      </div>
    </section>

    <!-- Banner / Ticker format -->
    <div class="compact-strip">
      <div class="compact-strip__track" id="stripTrack"></div>
    </div>

    <!-- Discreet square format -->
    <div class="square-card">
      <div class="square-card__header">
        <span class="square-card__location" id="squareLocation">--</span>
        <a class="square-card__logo-link" href="https://frogcast.com" target="_blank" rel="noopener noreferrer">
          <img class="square-card__logo" src="${WIDGET_BASE_URL}frogcast.webp" alt="Frogcast">
        </a>
      </div>
      <div class="square-card__temp-row">
        <p class="square-card__temp" id="squareTemp">--</p>
        <div class="square-card__icon" id="squareIcon"></div>
      </div>
      <p class="square-card__sub"><span id="squareCondition">--</span> · ${this.t('feelsLike')} <span id="squareApparent">--</span></p>
      <div class="square-card__pills">
        <span class="square-card__pill">
          <svg xmlns="http://www.w3.org/2000/svg" width="1.4em" height="1.4em" viewBox="0 0 512 512"><title xmlns="">raindrop-measure</title><defs><linearGradient id="SVGdPJ1vbNB-square" x1="310.5" x2="425.5" y1="152.5" y2="351.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d4d7dd"/><stop offset=".5" stop-color="#d4d7dd"/><stop offset="1" stop-color="#bec1c6"/></linearGradient><clipPath id="SVGx2lRIdVh-square"><path fill="none"><animate attributeName="d" calcMode="spline" dur="3s" keySplines=".42, 0, .58, 1; .42, 0, .58, 1" repeatCount="indefinite" values="M168,252H344V380H168Z; M168,220H376V380H168Z; M168,252H344V380H168Z"/></path></clipPath><symbol id="SVG7o6ULbmV-square" viewBox="0 0 175 260.9"><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M87.5 13.4c-48.7 72-80 117-80 160.7s35.8 79.3 80 79.3s80-35.5 80-79.3s-31.3-88.8-80-160.7Z"/></symbol></defs><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M256 132c-48.7 72-80 117-80 160.8s35.8 79.2 80 79.2s80-35.5 80-79.3S304.7 204 256 132Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="6" d="M352 132h32v240h-32m8-120h24m-16 56h16m-16-120h16"/><g clip-path="url(#SVGx2lRIdVh-square)"><use width="175" height="260.9" href="#SVG7o6ULbmV-square" transform="translate(168.61 119.2)"/></g></svg>
          <span id="squarePrecip">--</span>
        </span>
        <span class="square-card__pill">
          <svg xmlns="http://www.w3.org/2000/svg" width="1.4em" height="1.4em" viewBox="0 0 512 512">
            <defs>
              <symbol id="wind-square" viewBox="0 0 342 234">
                <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M264.2 21.3A40 40 0 1 1 293 89H9"/>
                <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M148.2 212.7A40 40 0 1 0 177 145H9"/>
              </symbol>
            </defs>
            <use width="342" height="234" href="#wind-square" transform="translate(85 139)"/>
          </svg>
          <span id="squareWind">--</span>
        </span>
      </div>
      <hr class="square-card__hr" />
      <div class="square-card__days" id="squareDays"></div>
    </div>

    <div class="branding">
      <slot name="branding"></slot>
    </div>

    <div id="svg-library" hidden>
      <!-- STATES -->
      <svg id="icon-sunny" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 128 128">
        <g id="clear-day__clear-day">
          <g id="clear-day__Sun">
            <circle id="clear-day__Core" cx="64" cy="64" r="19.5" fill="url(#sunny__paint0)" stroke="#f8af18"/>
            <g id="clear-day__Rays">
              <path fill="#f8af18" d="M61 19a3 3 0 1 1 6 0v14a3 3 0 0 1-6 0zM93.699 30.059A3 3 0 1 1 97.94 34.3l-9.9 9.9a3 3 0 1 1-4.242-4.243zM109 61a3 3 0 1 1 0 6H95a3 3 0 1 1 0-6zM97.941 93.699a3 3 0 1 1-4.243 4.242l-9.899-9.9a3 3 0 1 1 4.243-4.242zM61 95a3 3 0 1 1 6 0v14a3 3 0 1 1-6 0zM39.958 83.799a3 3 0 1 1 4.243 4.243l-9.9 9.9a3 3 0 1 1-4.242-4.243zM33 61a3 3 0 1 1 0 6H19a3 3 0 0 1 0-6zM44.201 39.958a3 3 0 1 1-4.243 4.243l-9.9-9.9a3 3 0 1 1 4.243-4.242z"/>
            </g>
          </g>
        </g>
        <defs>
          <linearGradient id="sunny__paint0" x1="64" x2="64" y1="44" y2="84" gradientUnits="userSpaceOnUse">
            <stop stop-color="#fbbf24"/>
            <stop offset="1" stop-color="#f8af18"/>
          </linearGradient>
        </defs>
      </svg>

      <svg id="icon-partly-cloudy" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .pc-sun { fill: url(#partly-cloudy__sunGradient); stroke: #f8af18; }
            .pc-none { fill: none; }
            .pc-cloud { fill: url(#partly-cloudy__cloudGradient); stroke: #e6effc; stroke-miterlimit: 10; }
            .pc-clip { clip-path: url(#partly-cloudy__clip); }
            .pc-ray { fill: #f8af18; }
          </style>
          <clipPath id="partly-cloudy__clip">
            <rect class="pc-none" width="128" height="128"/>
          </clipPath>
          <linearGradient id="partly-cloudy__sunGradient" x1="50" y1="81" x2="50" y2="55" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#fbbf24"/>
            <stop offset="1" stop-color="#f8af18"/>
          </linearGradient>
          <linearGradient id="partly-cloudy__cloudGradient" x1="69.41" y1="66.12" x2="69.41" y2="42.38" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#f3f7fe"/>
            <stop offset="1" stop-color="#e6effc"/>
          </linearGradient>
        </defs>
        <g class="pc-clip">
          <g id="mostly-clear-day__mostly-clear-day">
            <g id="mostly-clear-day__Sky">
              <g id="mostly-clear-day__Sun">
                <circle id="mostly-clear-day__Core" class="pc-sun" cx="50" cy="62" r="12.5"/>
                <g id="mostly-clear-day__Rays">
                  <path class="pc-ray" d="M48,32c0-1.1.9-2,2-2s2,.9,2,2v9.33c0,1.1-.9,2-2,2s-2-.9-2-2v-9.33ZM69.8,39.37c.77-.79,2.03-.82,2.83-.05.79.77.82,2.03.05,2.83-.02.02-.03.03-.05.05l-6.6,6.6c-.78.78-2.05.78-2.83,0s-.78-2.05,0-2.83l6.6-6.6ZM80,60c1.1,0,2,.9,2,2s-.9,2-2,2h-9.33c-1.1,0-2-.9-2-2s.9-2,2-2h9.33ZM72.63,81.8c.79.77.82,2.03.05,2.83-.77.79-2.03.82-2.83.05-.02-.02-.03-.03-.05-.05l-6.6-6.6c-.78-.78-.78-2.05,0-2.83.78-.78,2.05-.78,2.83,0h0l6.6,6.6ZM48,82.67c0-1.1.9-2,2-2s2,.9,2,2v9.33c0,1.1-.9,2-2,2s-2-.9-2-2v-9.33ZM33.97,75.2c.78-.78,2.05-.78,2.83,0,.78.78.78,2.05,0,2.83l-6.6,6.6c-.78.78-2.05.78-2.83,0-.78-.78-.78-2.05,0-2.83h0l6.6-6.6ZM29.33,60c1.1,0,2,.9,2,2s-.9,2-2,2h-9.33c-1.1,0-2-.9-2-2s.9-2,2-2h9.33ZM36.8,45.97c.78.78.78,2.05,0,2.83s-2.05.78-2.83,0l-6.6-6.6c-.78-.78-.78-2.05,0-2.83.78-.78,2.05-.78,2.83,0h0l6.6,6.6Z"/>
                </g>
              </g>
              <g id="mostly-clear-day__Clouds">
                <g id="mostly-clear-day__Cloud">
                  <path id="mostly-clear-day__Cloud_2" class="pc-cloud" d="M65.06,68.42c2.42-3.65,7.53-5.23,11.85-3.54,4.35,1.7,6.7,6.2,5.58,10.36l-.11.43.48-.02c3.57-.15,6.55,2.59,6.55,5.82s-2.8,5.83-6.27,5.83c-9,0-18,0-26.99,0-3.48,0-6.39-2.55-6.71-5.68-.32-3.13,2.03-6.15,5.45-6.75l.35-.06-.06-.32c-.41-2.2.62-4.5,2.64-5.78,1.99-1.26,4.67-1.33,6.73-.17l.31.17.19-.29Z"/>
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
      <svg id="icon-mostly-cloudy" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 128 128"><g id="partly-cloudy-day__partly-cloudy-day" clip-path="url(#partly-cloudy-day__clip0_1858_8241)"><g id="partly-cloudy-day__Sky"><g id="partly-cloudy-day__Sun"><circle id="partly-cloudy-day__Core" cx="39" cy="51" r="8.5" fill="url(#partly-cloudy-day__paint0_linear_1858_8241)" stroke="#f8af18"/><g id="partly-cloudy-day__Rays"><path fill="#f8af18" d="M37.688 31.313a1.312 1.312 0 1 1 2.624 0v6.125a1.312 1.312 0 1 1-2.624 0zM51.993 36.15a1.312 1.312 0 1 1 1.856 1.857l-4.33 4.33a1.312 1.312 0 1 1-1.857-1.855zM58.688 49.688a1.312 1.312 0 1 1 0 2.624h-6.126a1.312 1.312 0 1 1 0-2.624zM53.85 63.993a1.312 1.312 0 1 1-1.857 1.856l-4.33-4.33a1.312 1.312 0 1 1 1.855-1.857zM37.688 64.563a1.312 1.312 0 1 1 2.624 0v6.124a1.312 1.312 0 1 1-2.624 0zM28.482 59.662a1.312 1.312 0 1 1 1.856 1.856l-4.331 4.331a1.312 1.312 0 1 1-1.856-1.856zM25.438 49.688a1.312 1.312 0 1 1 0 2.624h-6.125a1.312 1.312 0 1 1 0-2.624zM30.338 40.482a1.312 1.312 0 1 1-1.856 1.856l-4.331-4.331a1.312 1.312 0 1 1 1.856-1.856z"/></g></g><g id="partly-cloudy-day__Clouds"><g id="partly-cloudy-day__Cloud"><path id="partly-cloudy-day__Cloud_2" fill="url(#partly-cloudy-day__paint1_linear_1858_8241)" stroke="#e6effc" stroke-miterlimit="10" d="M55.262 48.475c4.86-7.864 15.035-11.095 23.553-7.532 8.506 3.56 13.323 13.06 11.088 22.022l-.161.65.669-.03c7.01-.306 13.089 5.407 13.089 12.443 0 6.811-5.728 12.472-12.523 12.472H37.954c-6.826.002-12.751-5.33-13.395-12.14-.643-6.808 4.178-13.148 10.884-14.415l.483-.092-.084-.484c-.816-4.745 1.284-9.652 5.263-12.356 3.99-2.712 9.34-2.86 13.475-.373l.423.255z"/></g></g></g></g><defs><linearGradient id="partly-cloudy-day__paint0_linear_1858_8241" x1="39" x2="39" y1="42" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#fbbf24"/><stop offset="1" stop-color="#f8af18"/></linearGradient><linearGradient id="partly-cloudy-day__paint1_linear_1858_8241" x1="64.001" x2="64.001" y1="39" y2="89" gradientUnits="userSpaceOnUse"><stop stop-color="#f3f7fe"/><stop offset="1" stop-color="#e6effc"/></linearGradient><clipPath id="partly-cloudy-day__clip0_1858_8241"><rect width="128" height="128" fill="#fff"/></clipPath></defs></svg>
      
      <svg id="icon-clear-night" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 128 128">
        <g id="clear-night__clear-night">
          <g id="clear-night__Moon">
            <path id="clear-night__Moon_2" fill="url(#clear-night__moonGradient)" stroke="#72b9d5" stroke-linecap="round" stroke-linejoin="round" d="M60.302 32.582C55.282 53.7 73.6 74.348 95.325 72.515 91.52 85.77 79.2 95.5 64.536 95.5 46.837 95.5 32.5 81.344 32.5 63.898c0-16.03 12.107-29.27 27.802-31.316"/>
          </g>
        </g>
        <defs>
          <linearGradient id="clear-night__moonGradient" x1="64" x2="64" y1="32" y2="96" gradientUnits="userSpaceOnUse">
            <stop stop-color="#86c3db"/>
            <stop offset="1" stop-color="#72b9d5"/>
          </linearGradient>
        </defs>
      </svg>

      <svg id="icon-partly-cloudy-night" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .pcn-none { fill: none; }
            .pcn-moon { fill: url(#partly-cloudy-night__moonGradient); stroke: #72b9d5; stroke-linecap: round; stroke-linejoin: round; }
            .pcn-cloud { fill: url(#partly-cloudy-night__cloudGradient); stroke: #e6effc; stroke-miterlimit: 10; }
            .pcn-clip { clip-path: url(#partly-cloudy-night__clip); }
          </style>
          <clipPath id="partly-cloudy-night__clip">
            <rect class="pcn-none" width="128" height="128"/>
          </clipPath>
          <linearGradient id="partly-cloudy-night__moonGradient" x1="54.91" y1="88" x2="54.91" y2="44" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#86c3db"/>
            <stop offset="1" stop-color="#72b9d5"/>
          </linearGradient>
          <linearGradient id="partly-cloudy-night__cloudGradient" x1="69" y1="68.09" x2="69" y2="41.91" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#f3f7fe"/>
            <stop offset="1" stop-color="#e6effc"/>
          </linearGradient>
        </defs>
        <g class="pcn-clip">
          <g id="mostly-clear-night__mostly-clear-night">
            <g id="mostly-clear-night__Sky">
              <g id="mostly-clear-night__Moon">
                <path id="mostly-clear-night__Moon_2" class="pcn-moon" d="M52.25,42.59c-3.31,14.61,9.42,28.52,24.07,27.44-2.67,8.94-11.02,15.47-20.95,15.47-12.08,0-21.87-9.67-21.87-21.57,0-10.86,8.15-19.85,18.75-21.34"/>
              </g>
              <g id="mostly-clear-night__Clouds">
                <g id="mostly-clear-night__Cloud">
                  <path id="mostly-clear-night__Cloud_2" class="pcn-cloud" d="M64.65,66.92c2.42-4.02,7.53-5.76,11.85-3.9,4.35,1.87,6.7,6.83,5.58,11.42l-.11.47.48-.02c3.57-.16,6.55,2.86,6.55,6.41s-2.8,6.43-6.27,6.43c-9,0-18,0-26.99,0-3.48,0-6.39-2.81-6.71-6.26-.32-3.46,2.03-6.78,5.45-7.44l.35-.07-.06-.35c-.41-2.43.62-4.96,2.64-6.37,1.99-1.39,4.67-1.47,6.73-.19l.31.19.19-.31Z"/>
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-mostly-cloudy-night" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 128 128">
        <g id="partly-cloudy-night__partly-cloudy-night" clip-path="url(#partly-cloudy-night__clip0)">
          <g id="partly-cloudy-night__Sky">
            <g id="partly-cloudy-night__Moon">
              <path id="partly-cloudy-night__Moon_2" fill="url(#partly-cloudy-night__moonGradient)" stroke="#72b9d5" stroke-linecap="round" stroke-linejoin="round" d="M35.115 34.595c-1.737 8.568 5.638 16.62 14.198 16.188-1.64 5.05-6.424 8.717-12.095 8.717-7.03 0-12.718-5.621-12.718-12.541 0-6.214 4.588-11.375 10.615-12.364"/>
            </g>
            <g id="partly-cloudy-night__Clouds">
              <g id="partly-cloudy-night__Cloud">
                <path id="partly-cloudy-night__Cloud_2" fill="url(#partly-cloudy-night__cloudGradient)" stroke="#e6effc" stroke-miterlimit="10" d="M55.262 48.475c4.86-7.864 15.035-11.095 23.553-7.532 8.506 3.56 13.323 13.06 11.088 22.022l-.161.65.669-.03c7.01-.306 13.089 5.407 13.089 12.443 0 6.811-5.728 12.472-12.523 12.472H37.954c-6.826.002-12.751-5.33-13.395-12.14-.643-6.808 4.178-13.148 10.884-14.415l.483-.092-.084-.484c-.816-4.745 1.284-9.652 5.263-12.356 3.99-2.712 9.34-2.86 13.475-.373l.423.255z"/>
              </g>
            </g>
          </g>
        </g>
        <defs>
          <linearGradient id="partly-cloudy-night__moonGradient" x1="37" x2="37" y1="34" y2="60" gradientUnits="userSpaceOnUse">
            <stop stop-color="#86c3db"/>
            <stop offset="1" stop-color="#72b9d5"/>
          </linearGradient>
          <linearGradient id="partly-cloudy-night__cloudGradient" x1="64.001" x2="64.001" y1="39" y2="89" gradientUnits="userSpaceOnUse">
            <stop stop-color="#f3f7fe"/>
            <stop offset="1" stop-color="#e6effc"/>
          </linearGradient>
          <clipPath id="partly-cloudy-night__clip0">
            <rect width="128" height="128" fill="#fff"/>
          </clipPath>
        </defs>
      </svg>

      <svg id="icon-overcast" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 128 128">
        <g id="overcast__overcast" clip-path="url(#overcast__clip0)">
          <g id="overcast__Sky">
            <g id="overcast__Clouds">
              <g id="overcast__Secondary Cloud">
                <path id="overcast__Cloud" fill="url(#overcast__cloudDarkGradient)" stroke="#94a3b8" stroke-miterlimit="10" d="M83.84 48.693c2.404-3.735 7.375-5.164 11.478-3.516 4.043 1.624 6.496 6.012 5.392 10.26l-.17.653.675-.029c3.281-.137 6.285 2.404 6.285 5.713 0 3.202-2.831 5.726-6.011 5.726H74.977c-3.21 0-6.132-2.382-6.448-5.593-.315-3.2 2.088-6.066 5.235-6.636l.491-.09-.088-.49c-.394-2.198.645-4.442 2.518-5.664 1.925-1.256 4.492-1.32 6.483-.17l.413.237z"/>
              </g>
              <g id="overcast__Cloud_2">
                <path id="overcast__Cloud_3" fill="url(#overcast__cloudLightGradient)" stroke="#e6effc" stroke-miterlimit="10" d="M55.262 48.475c4.86-7.864 15.035-11.095 23.553-7.532 8.506 3.56 13.323 13.06 11.088 22.022l-.161.65.669-.03c7.01-.306 13.089 5.407 13.089 12.443 0 6.811-5.728 12.472-12.523 12.472H37.954c-6.826.002-12.751-5.33-13.395-12.14-.643-6.808 4.178-13.148 10.884-14.415l.483-.092-.084-.484c-.816-4.745 1.284-9.652 5.263-12.356 3.99-2.712 9.34-2.86 13.475-.373l.423.255z"/>
              </g>
            </g>
          </g>
        </g>
        <defs>
          <linearGradient id="overcast__cloudDarkGradient" x1="88" x2="88" y1="44" y2="68" gradientUnits="userSpaceOnUse">
            <stop stop-color="#b0bccd"/>
            <stop offset="1" stop-color="#94a3b8"/>
          </linearGradient>
          <linearGradient id="overcast__cloudLightGradient" x1="64.001" x2="64.001" y1="39" y2="89" gradientUnits="userSpaceOnUse">
            <stop stop-color="#f3f7fe"/>
            <stop offset="1" stop-color="#e6effc"/>
          </linearGradient>
          <clipPath id="overcast__clip0">
            <rect width="128" height="128" fill="#fff"/>
          </clipPath>
        </defs>
      </svg>     

      <!-- PRECIPITATION -->
      <svg id="icon-snow-and-rain" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .sr-drop {
              stroke: #0a5ad4;
              stroke-linecap: round;
              stroke-width: 4px;
              fill: none;
            }

            .sr-snow {
              fill: #86c3db;
            }

            .sr-clip {
              clip-path: url(#snow-rain__clip);
            }

            .sr-none {
              fill: none;
            }
          </style>
          <clipPath id="snow-rain__clip">
            <rect class="sr-none" width="128" height="128"/>
          </clipPath>
        </defs>
        <g class="sr-clip">
          <g id="snow-rain__sleet">
            <g id="snow-rain__Precipitation">
              <g id="snow-rain__Snowflakes">
                <path id="snow-rain__Snowflake_1" class="sr-snow" d="M52.58,90.37l-1.21-.69c.11-.44.11-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.19.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.1.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M47.87,90.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
                <path id="snow-rain__Snowflake_2" class="sr-snow" d="M67.58,106.37l-1.2-.69c.11-.44.1-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.19.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.1.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M62.87,106.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
                <path id="snow-rain__Snowflake_3" class="sr-snow" d="M82.58,90.37l-1.2-.69c.11-.44.1-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.18.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.11.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M77.87,90.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
              </g>
              <g id="snow-rain__Raindrops">
                <path id="snow-rain__Raindrop_1" class="sr-drop" d="M52,104v3"/>
                <path id="snow-rain__Raindrop_2" class="sr-drop" d="M64,88v3"/>
                <path id="snow-rain__Raindrop_3" class="sr-drop" d="M76,104v3"/>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-snow" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .sn-none {
              fill: none;
            }

            .sn-snow {
              fill: #86c3db;
            }

            .sn-clip {
              clip-path: url(#snow__clip);
            }
          </style>
          <clipPath id="snow__clip">
            <rect class="sn-none" width="128" height="128"/>
          </clipPath>
        </defs>
        <g class="sn-clip">
          <g id="snow__snow">
            <g id="snow__Precipitation">
              <g id="snow__Snowflakes">
                <path id="snow__Snowflake_1" class="sn-snow" d="M52.58,98.37l-1.21-.69c.11-.44.11-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.19.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.1.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M47.87,98.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
                <path id="snow__Snowflake_2" class="sn-snow" d="M67.58,90.37l-1.2-.69c.11-.44.1-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.19.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.1.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M62.87,90.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
                <path id="snow__Snowflake_3" class="sn-snow" d="M82.58,98.37l-1.2-.69c.11-.44.1-.91,0-1.35l1.21-.69c.4-.23.54-.73.31-1.13,0,0,0,0,0-.01-.24-.4-.75-.54-1.15-.31l-1.21.69c-.34-.32-.74-.55-1.18-.68v-1.38c-.02-.46-.39-.82-.84-.82-.46,0-.83.36-.84.82v1.38c-.44.13-.85.36-1.18.67l-1.21-.69c-.41-.23-.92-.09-1.16.32-.05.09-.09.19-.1.3-.04.34.12.67.42.83l1.2.69c-.11.44-.11.91,0,1.35l-1.21.69c-.3.17-.46.5-.42.83.04.34.29.62.62.7.22.06.45.03.64-.08l1.21-.69c.33.32.74.55,1.18.68v1.38c.02.46.39.82.84.82.46,0,.83-.36.84-.82v-1.38c.44-.13.85-.36,1.18-.67l1.21.69c.41.23.92.09,1.16-.31.05-.09.09-.2.1-.3.04-.34-.12-.67-.42-.83M77.87,98.09c-.44-.25-.69-.75-.62-1.25.07-.51.43-.92.93-1.05.49-.13,1.02.04,1.33.44.31.4.35.95.09,1.39-.36.6-1.12.8-1.73.46"/>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-heavy-rain" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .hr-drop {
              stroke: #0a5ad4;
              stroke-linecap: round;
              stroke-width: 4px;
              fill: none;
            }

            .hr-none {
              fill: none;
            }

            .hr-clip {
              clip-path: url(#heavy-rain__clip);
            }
          </style>
          <clipPath id="heavy-rain__clip">
            <rect class="hr-none" width="128" height="128"/>
          </clipPath>
        </defs>
        <g class="hr-clip">
          <g id="rain__rain">
            <g id="rain__Precipitation">
              <g id="rain__Raindrops">
                <path id="rain__Raindrop_1" class="hr-drop" d="M52,91v12"/>
                <path id="rain__Raindrop_2" class="hr-drop" d="M64,83v12"/>
                <path id="rain__Raindrop_3" class="hr-drop" d="M76,91v12"/>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-rain" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .r-drop {
              stroke: #0a5ad4;
              stroke-linecap: round;
              stroke-width: 4px;
              fill: none;
            }

            .r-none {
              fill: none;
            }

            .r-clip {
              clip-path: url(#rain__clip);
            }
          </style>
          <clipPath id="rain__clip">
            <rect class="r-none" width="128" height="128"/>
          </clipPath>
        </defs>
        <g class="r-clip">
          <g id="drizzle__drizzle">
            <g id="drizzle__Precipitation">
              <g id="drizzle__Raindrops">
                <path id="drizzle__Raindrop_1" class="r-drop" d="M52,95v3"/>
                <path id="drizzle__Raindrop_2" class="r-drop" d="M64,87v3"/>
                <path id="drizzle__Raindrop_3" class="r-drop" d="M76,95v3"/>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <!-- STORM -->
      <svg id="icon-light-thunderstorm" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .lt-bolt {
              fill: url(#light-thunderstorm__boltGradient);
              stroke: #f6a823;
              stroke-miterlimit: 10;
            }

            .lt-none {
              fill: none;
            }

            .lt-clip {
              clip-path: url(#light-thunderstorm__clip);
            }
          </style>
          <clipPath id="light-thunderstorm__clip">
            <rect class="lt-none" width="128" height="128"/>
          </clipPath>
          <linearGradient id="light-thunderstorm__boltGradient" x1="59.81" y1="44.18" x2="68.73" y2="39.06" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#f7b23b"/>
            <stop offset="1" stop-color="#f6a823"/>
          </linearGradient>
        </defs>
        <g class="lt-clip">
          <g id="thunderstorms__thunderstorms">
            <g id="thunderstorms__Lightning">
              <path id="thunderstorms__Lightning_Bolt" class="lt-bolt" d="M67.14,79.36l-3.42,6.52-.17.33h5.3l-8.09,10.82,1.59-7.57.06-.27h-3.55l3.43-9.83h4.85Z"/>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-moderate-thunderstorm" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .mt-bolt {
              fill: url(#moderate-thunderstorm__boltGradient);
              stroke: #f6a823;
              stroke-miterlimit: 10;
            }

            .mt-none {
              fill: none;
            }

            .mt-clip {
              clip-path: url(#moderate-thunderstorm__clip);
            }
          </style>
          <clipPath id="moderate-thunderstorm__clip">
            <rect class="mt-none" width="128" height="128"/>
          </clipPath>
          <linearGradient id="moderate-thunderstorm__boltGradient" x1="54.84" y1="47.1" x2="74.73" y2="35.68" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#f7b23b"/>
            <stop offset="1" stop-color="#f6a823"/>
          </linearGradient>
        </defs>
        <g class="mt-clip">
          <g id="thunderstorms__thunderstorms">
            <g id="thunderstorms__Lightning">
              <path id="thunderstorms__Lightning_Bolt" class="mt-bolt" d="M71.17,68.5l-7.62,14.54-.38.73h11.83l-18.05,24.12,3.54-16.88.13-.6h-7.91l7.65-21.91h10.82Z"/>
            </g>
          </g>
        </g>
      </svg>

      <svg id="icon-severe-thunderstorm" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 128 128">
        <defs>
          <style>
            .st-bolt-main {
              fill: url(#severe-thunderstorm__boltGradientMain);
              stroke: #f6a823;
              stroke-miterlimit: 10;
            }

            .st-bolt-left {
              fill: url(#severe-thunderstorm__boltGradientLeft);
              stroke: #f6a823;
              stroke-miterlimit: 10;
            }

            .st-bolt-right {
              fill: url(#severe-thunderstorm__boltGradientRight);
              stroke: #f6a823;
              stroke-miterlimit: 10;
            }

            .st-none {
              fill: none;
            }

            .st-clip {
              clip-path: url(#severe-thunderstorm__clip);
            }
          </style>
          <clipPath id="severe-thunderstorm__clip">
            <rect class="st-none" width="128" height="128"/>
          </clipPath>
          <linearGradient id="severe-thunderstorm__boltGradientMain" x1="54.84" y1="47.1" x2="74.73" y2="35.68" gradientTransform="translate(0 130) scale(1 -1)" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#f7b23b"/>
            <stop offset="1" stop-color="#f6a823"/>
          </linearGradient>
          <linearGradient id="severe-thunderstorm__boltGradientLeft" x1="39.2" y1="43.87" x2="48.12" y2="38.75" xlink:href="#severe-thunderstorm__boltGradientMain"/>
          <linearGradient id="severe-thunderstorm__boltGradientRight" x1="80.31" y1="43.87" x2="89.23" y2="38.75" xlink:href="#severe-thunderstorm__boltGradientMain"/>
        </defs>
        <g class="st-clip">
          <g id="thunderstorms__thunderstorms">
            <g id="thunderstorms__Lightning">
              <path id="thunderstorms__Lightning_Bolt" class="st-bolt-main" d="M71.17,68.5l-7.62,14.54-.38.73h11.83l-18.05,24.12,3.54-16.88.13-.6h-7.91l7.65-21.91h10.82Z"/>
            </g>
          </g>
        </g>
        <g id="thunderstorms__Lightning1">
          <path id="thunderstorms__Lightning_Bolt1" class="st-bolt-right" d="M87.64,79.67l-3.42,6.52-.17.33h5.3l-8.09,10.82,1.59-7.57.06-.27h-3.55l3.43-9.83h4.85Z"/>
        </g>
        <g id="thunderstorms__Lightning2">
          <path id="thunderstorms__Lightning_Bolt2" class="st-bolt-left" d="M46.52,79.67l-3.42,6.52-.17.33h5.3l-8.09,10.82,1.59-7.57.06-.27h-3.55l3.43-9.83h4.85Z"/>
        </g>
      </svg>
    </div>
    
  </div>
`;
  }

  /**
   * Adds an event when clicking a day card that renders the forecast for that day and resets the display
   */
  setupEvents() {
    this.shadowRoot.addEventListener("click", (e) => {
      const metricBtn = e.target.closest(".hourly-chart__metric-btn");
      if (metricBtn) {
        this.selectedMetric = metricBtn.dataset.metric;
        this.shadowRoot.querySelectorAll(".hourly-chart__metric-btn").forEach(btn => {
          btn.classList.toggle("hourly-chart__metric-btn--active", btn === metricBtn);
        });
        this.renderHourlyChart(this.selectedDayIndex, this.selectedMetric);
        return;
      }

      const card = e.target.closest(".forecast__day");
      if (!card) return;

      this.selectedDayIndex = Number(card.dataset.dayIndex);

      this.renderForecast();
      this.renderHourlyDetails(this.selectedDayIndex);
      this.renderHourlyChart(this.selectedDayIndex, this.selectedMetric);

      const hourlyList = this.shadowRoot.getElementById("hourlyList");
      if (hourlyList) hourlyList.scrollLeft = 0;
    });

    const tooltip = this.shadowRoot.getElementById("hourlyChartTooltip");
    const chartScroll = this.shadowRoot.getElementById("hourlyChart");

    if (tooltip && chartScroll) {
      const showTooltip = (target) => {
        const text = target.getAttribute("data-tooltip");
        if (!text) return;
        const wrap = chartScroll.parentElement;
        const wrapRect = wrap.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        tooltip.textContent = text;
        tooltip.style.left = `${targetRect.left - wrapRect.left + targetRect.width / 2}px`;
        tooltip.style.top = `${targetRect.top - wrapRect.top}px`;
        tooltip.style.display = "block";
      };

      chartScroll.addEventListener("mouseover", (e) => {
        const target = e.target.closest(".hourly-chart-bar, .hourly-chart-arrow");
        if (target) showTooltip(target);
      });

      chartScroll.addEventListener("mousemove", (e) => {
        const target = e.target.closest(".hourly-chart-bar, .hourly-chart-arrow");
        if (target) showTooltip(target);
      });

      chartScroll.addEventListener("mouseout", (e) => {
        const leaving = e.target.closest(".hourly-chart-bar, .hourly-chart-arrow");
        if (!leaving) return;
        const entering = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".hourly-chart-bar, .hourly-chart-arrow");
        if (!entering) tooltip.style.display = "none";
      });

      chartScroll.addEventListener("scroll", () => {
        tooltip.style.display = "none";
      });
    }
  }

  /**
   * Gets the user's closest city name and stores the forecasted data for their coordinates, launches the forecast display functions
   * 
   */
  static cachePrune(prefix, maxAgeMs) {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith(prefix))
        .forEach(k => {
          try {
            if (Date.now() - JSON.parse(localStorage.getItem(k)).t > maxAgeMs) localStorage.removeItem(k);
          } catch (e) {
            localStorage.removeItem(k);
          }
        });
    } catch (e) { /* storage unavailable */ }
  }

  async loadForecast() {
    const location = this.shadowRoot.getElementById("location");

    try {
      let cityPromise;

      if (this.locationOverride) {
        // Fixed-location mode: geocode the configured address/city instead of asking the
        // browser for the visitor's position.
        const coords = await this.getCoordinatesFromAddress(this.locationOverride);
        if (!coords) {
          location.textContent = `Location not found: ${this.locationOverride}`;
          return;
        }
        this.latitude = coords.lat;
        this.longitude = coords.lon;
        cityPromise = Promise.resolve(coords.displayName);
      } else {
        // Default mode: geolocate the visitor's browser.
        if (!("geolocation" in navigator)) {
          location.textContent = "Geolocation is not supported by this browser.";
          return;
        }

        const position = await this.getPosition();
        this.latitude = position.coords.latitude;
        this.longitude = position.coords.longitude;

        // the city name only needs the coordinates: fetched in parallel with the forecast below
        cityPromise = this.getCityName(this.latitude, this.longitude).catch(() => null);
      }

      // ECC (effective cloud cover, computed from lcc/mcc/hcc - see effectiveCloudCover()) is
      // used instead of the raw TCC. Set USE_ECC to false to go back to "tcc".
      const USE_ECC = true;
      const baseFields = "t2m,rh2m,10m_wind_speed,10m_wind_direction,mtpa,ghi,mtpr,mtrr,mtsr,storm_idx,10m_gust";
      const [city, apiData] = await Promise.all([
        cityPromise,
        this.getField(`${baseFields},${USE_ECC ? "lcc,mcc,hcc" : "tcc"}`)
      ]);

      this.shadowRoot.getElementById("location").textContent = city || "Unknown location";

      const series = {};
      apiData.columns.forEach((col, colIndex) => {
        series[col] = apiData.index.map((timestamp, rowIndex) => ({
          timestamp,
          value: apiData.data[rowIndex][colIndex]
        }));
      });

      // Effective cloud cover (ECC), meant to replace the raw TCC field. Models compute TCC
      // assuming random overlap between cloud layers, so a sky that's e.g. 100% high-altitude
      // cirrus (common with thin mountain clouds) can report a high TCC even though it looks
      // mostly clear from the ground. ECC weighs low/medium clouds more heavily than high ones,
      // since they block more light/visibility, giving a result closer to what's actually
      // visible. Formula: ECC = 1 - (1-LCC) * (1-0.6*MCC) * (1-0.25*HCC)   (all fractions 0-1)
      let cloudSeries;
      if (USE_ECC) {
        const lccSeries = series["low_cloud_cover"] || [];
        const mccSeries = series["medium_cloud_cover"] || [];
        const hccSeries = series["high_cloud_cover"] || [];
        cloudSeries = lccSeries.map((entry, index) => {
          const lcc = entry.value ?? 0;
          const mcc = mccSeries[index]?.value ?? 0;
          const hcc = hccSeries[index]?.value ?? 0;
          return {
            timestamp: entry.timestamp,
            value: this.effectiveCloudCover(lcc, mcc, hcc)
          };
        });
      } else {
        cloudSeries = series["total_cloud_cover"];
      }

      this.weatherData = {
        t2m: series["2m_temperature"],
        mtsr: series["mean_total_snow_rate"],
        mtrr: series["mean_total_rain_rate"],
        mtpr: series["mean_total_precipitation_rate"],
        rh2m: series["2m_relative_humidity"],
        windDirection: series["10m_wind_direction"],
        storm_idx: series["storm_idx"],
        ghi: series["all_sky_global_horizontal_irradiance"],
        // Kept under the same "tcc" key on purpose: every existing call site (getWeatherState,
        // day/hour grouping, compact views...) already expects a 0-1 cloud-cover fraction here.
        // The value itself is now the computed ECC instead of the raw API TCC field.
        tcc: cloudSeries,
        windSpeed: series["10m_wind_speed"],
        mtpa: series["mean_total_precipitation_accumulation"],
        windGust: series["10m_wind_gust"]
      };

      this.getTemperature();
      this.setCurrentWeather();
      this.getPrecipitation();
      this.getHumidity();
      this.getWind();
      this.getCloudCover();
      this.renderForecast();
      this.renderHourlyDetails(0);
      this.renderHourlyChart(0, this.selectedMetric);
      this.updateCompactViews();
    } catch (error) {
      location.textContent = `Error: ${error.message}`;
    }
  }

  /**
   * Generates the html code for the forecast based on the amount of days to show 
   * @returns the html for the Forecast section
   */
  renderForecast() {
    const container = this.shadowRoot.getElementById("forecastDays");
    if (!container) return;

    const days = this.groupForecastByDay(this.weatherData, this.dayAmount);

    container.innerHTML = days.map((day, index) => {
      const is3Day = this.dayAmount == 3;
      const useHorizontalLayout = is3Day || this.widgetSize === "banner" || this.widgetSize === "banner-courbe";
      return `
        <article class="forecast__day ${index === this.selectedDayIndex ? 'forecast__day--selected' : ''} ${useHorizontalLayout ? 'forecast__day--3day' : ''}" data-day-index="${index}">
          <p class="forecast__label">${index === 0 ? this.dualLabel(this.t('today'), this.t('todayShort')) : day.label}</p>
          <div class="forecast__icon" id="forecast-icon-${index}"></div>

          ${useHorizontalLayout 
            ? `
              <div class="forecast__temp-group forecast__temp-group--horizontal">
                <span class="forecast__temp-max">${this.formatTemperature(day.max)}</span>
                <span class="forecast__temp-min">${this.formatTemperature(day.min)}</span>
              </div>
            `
            : `
              <div class="forecast__temp-group forecast__temp-group--vertical">
                <p class="forecast__temp-max">${this.formatTemperature(day.max)}</p>
                <p class="forecast__temp-min">${this.formatTemperature(day.min)}</p>
              </div>
            `
          }

          <div class="forecast__extra">
            <p class="forecast__extra-item forecast__mtpa">
              <span class="forecast__extra-label">${this.dualLabel(this.t('precipitation'), this.t('precipitationShort'))}</span>
              <span class="forecast__extra-value">${this.precipitationHtml(day.mtpa, day.mtpaRain, day.mtpaSnow)}</span>
            </p>
            <p class="forecast__extra-item forecast__wind">
              <span class="forecast__extra-label">${this.dualLabel(this.t('wind'), this.t('windShort'))}</span>
              <span class="forecast__extra-value"><span class="nw">${this.formatSpeed(this.getAverage(day.windSpeed))}</span> <span class="nw">${this.degreesToCardinal(this.getCircularMean(day.windDirection))}</span></span>
            </p>
          </div>
        </article>
      `;
    }).join("");    

    days.forEach((day, index) => {
      const holder = this.shadowRoot.getElementById(`forecast-icon-${index}`);
      if (!holder) return;
      const { weatherState, precipitationState, stormState } = this.getMiddayIconStates(index);

      const icon = this.getWeatherIcon(weatherState, precipitationState, stormState);
      holder.replaceChildren(icon);
    });
  }


  /**
   * Generates the html section for the hourly forecast of a selected day
   * @param {*} dayIndex the index of the day card 
   * @returns the html section for the hourly details
   */
  renderHourlyDetails(dayIndex = 0) {
    const container = this.shadowRoot.getElementById("hourlyList");
    if (!container || !this.weatherData?.t2m) return;

    const days = this.groupHourlyByDay(this.weatherData, this.dayAmount);
    const day = days[dayIndex];

    if (!day) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = day.hours.map((hour, index) => `
      <div class="hourly__item">
        <p class="hourly__time">${this.formatTime(hour.time)}</p>

        <div class="hourly__icon" id="hourly-icon-${index}"></div>

        <p class="hourly__temp">${this.formatTemperature(hour.t2m)}</p>

        <div class="hourly__divider"></div>

        <div class="hourly__details">
          <div class="hourly__details_element">
            <svg xmlns="http://www.w3.org/2000/svg" width="1.5em" height="1.5em" viewBox="0 0 512 512"><title xmlns="">raindrop-measure</title><defs><linearGradient id="SVGdPJ1vbNB" x1="310.5" x2="425.5" y1="152.5" y2="351.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d4d7dd"/><stop offset=".5" stop-color="#d4d7dd"/><stop offset="1" stop-color="#bec1c6"/></linearGradient><clipPath id="SVGx2lRIdVh"><path fill="none"><animate attributeName="d" calcMode="spline" dur="3s" keySplines=".42, 0, .58, 1; .42, 0, .58, 1" repeatCount="indefinite" values="M168,252H344V380H168Z; M168,220H376V380H168Z; M168,252H344V380H168Z"/></path></clipPath><symbol id="SVG7o6ULbmV" viewBox="0 0 175 260.9"><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M87.5 13.4c-48.7 72-80 117-80 160.7s35.8 79.3 80 79.3s80-35.5 80-79.3s-31.3-88.8-80-160.7Z"/></symbol></defs><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M256 132c-48.7 72-80 117-80 160.8s35.8 79.2 80 79.2s80-35.5 80-79.3S304.7 204 256 132Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="6" d="M352 132h32v240h-32m8-120h24m-16 56h16m-16-120h16"/><g clip-path="url(#SVGx2lRIdVh)"><use width="175" height="260.9" href="#SVG7o6ULbmV" transform="translate(168.61 119.2)"/></g></svg>
            <p class="hourly__precipitation">${hour.mtpr == null ? "--" : this.precipitationHtml(hour.mtpr, hour.mtrr, hour.mtsr, true)}</p>
          </div>
          <div class="hourly__details_element">
            <svg class="hourly__arrow" style="transform: rotate(${(Number(hour.windDirection) || 0) + 180}deg)" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 2048 2048"><title xmlns="">wind-direction</title><path fill="currentColor" d="m1024 0l683 2048l-683-683l-683 683z"/></svg>
            <p class="hourly__wind-direction">${this.degreesToCardinal(hour.windDirection)}</p>
          </div>
          <div class="hourly__details_element">
            <svg xmlns="http://www.w3.org/2000/svg" width="1.3em" height="1.3em" width="512" height="512" viewBox="0 0 512 512">
              <title>Windsock</title>
              <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="24" d="M148 376V136"/>
              <path fill="currentColor" d="m191.4 137l28.8 4.3a6.4 6.4 0 0 1 5.4 6.3v73.7a6.4 6.4 0 0 1-5.4 6.3l-28.8 4.2a6.4 6.4 0 0 1-7.3-6.4v-82a6.4 6.4 0 0 1 7.3-6.3Z"/>
              <path fill="currentColor" d="m260.6 146.1l28.8 4.2a6.4 6.4 0 0 1 5.4 6.3v55.6a6.4 6.4 0 0 1-5.5 6.3l-28.7 4.2a6.4 6.4 0 0 1-7.3-6.3v-64a6.4 6.4 0 0 1 7.3-6.3Z"/>
              <path fill="currentColor" d="m329.8 155.2l28.7 4.2a6.4 6.4 0 0 1 5.5 6.3v37.4a6.4 6.4 0 0 1-5.5 6.3l-28.7 4.2a6.4 6.4 0 0 1-7.3-6.3v-45.8a6.4 6.4 0 0 1 7.3-6.3Z"/>
            </svg>
            <p class="hourly__wind-gust">${this.formatSpeed(hour.windGust)  ?? "--"}</p>
          </div>
          <div class="hourly__details_element">
            <svg xmlns="http://www.w3.org/2000/svg" width="1.5em" height="1.5em" viewBox="0 0 512 512" role="img" style="">
              <title style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto">Wind</title>
              <desc style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto">Deux lignes courbes représentant le vent</desc>
              <defs>
                <symbol id="wind" viewBox="0 0 342 234">
                  <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M264.2 21.3A40 40 0 1 1 293 89H9"/>
                  <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M148.2 212.7A40 40 0 1 0 177 145H9"/>
                </symbol>
              </defs>
              <use width="342" height="234" href="#wind" transform="translate(85 139)" style="fill:rgb(0, 0, 0);stroke:none;color:rgb(var(--fg-rgb, 255, 255, 255));stroke-width:1px;stroke-linecap:butt;stroke-linejoin:miter;opacity:1;font-family:&quot;Anthropic Sans&quot;, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif;font-size:16px;font-weight:400;text-anchor:start;dominant-baseline:auto"/>
            </svg>
            <p class="hourly__wind-speed">${this.formatSpeed(hour.windSpeed)?? "--"}</p>
          </div>
          <div class="hourly__details_element">
            <svg xmlns="http://www.w3.org/2000/svg" width="1.5em" height="1.5em" viewBox="0 0 512 512"><title xmlns="">humidity</title><defs><symbol id="SVGsr3YqdGo" viewBox="0 0 175 260.9"><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M87.5 13.4c-48.7 72-80 117-80 160.7s35.8 79.3 80 79.3s80-35.5 80-79.3s-31.3-88.8-80-160.7Z"><animateTransform additive="sum" attributeName="transform" calcMode="spline" dur="6s" keySplines=".42, 0, .58, 1; .42, 0, .58, 1" repeatCount="indefinite" type="scale" values="1 1; 1 .9; 1 1"/></path></symbol></defs><use width="175" height="260.9" href="#SVGsr3YqdGo" transform="translate(168.4 123.18)"/><path fill="currentColor" d="M218.8 250.5q4.8-4.5 13.7-4.5t13.6 4.5q4.8 4.4 4.8 12.4v8q0 7.8-4.8 12.2t-13.6 4.4q-9 0-13.7-4.4t-4.8-12.2v-8q0-8 4.8-12.4Zm71.2-1.6a2.8 2.8 0 0 1-.6 2.6l-53 73.3a9.4 9.4 0 0 1-2.8 2.8a12.3 12.3 0 0 1-4.6.6h-4.4c-1.3 0-2.1-.4-2.5-1.1a2.8 2.8 0 0 1 .7-2.8l53-73.3a7 7 0 0 1 2.6-2.7a12.7 12.7 0 0 1 4.4-.5h4.9c1.2 0 2 .4 2.3 1.1Zm-57.5 7.6q-7.7 0-7.7 7v6.7q0 7 7.7 7t7.7-7v-6.8q0-6.9-7.7-6.9Zm33.4 36.4q4.7-4.5 13.7-4.5t13.6 4.5q4.8 4.5 4.8 12.4v8q0 7.8-4.8 12.2t-13.7 4.5q-8.9 0-13.6-4.4t-4.8-12.3v-8q0-8 4.8-12.4Zm13.6 6.1q-7.6 0-7.6 7v6.6q0 7 7.6 7t7.7-7v-6.7q0-6.9-7.7-6.9Z"/></svg>
            <p class="hourly__humidity">${Math.round(hour.rh2m )?? "--"}%</p>
          </div>
        </div>
      </div>
    `).join("");

    // loads the icons per hour
    day.hours.forEach((hour, index) => {
      const holder = this.shadowRoot.getElementById(`hourly-icon-${index}`);
      if (!holder) return;

      const weatherState = this.getWeatherState(hour.ghi, hour.tcc);
      const precipitationState = this.getWeatherPrecipitation(hour.mtrr, hour.mtsr);
      const stormState = this.getWeatherStorm(hour.storm_idx);

      const icon = this.getWeatherIcon(weatherState, precipitationState, stormState);
      holder.replaceChildren(icon);
    });
  }

  /**
   * Renders the "large-courbe" hourly chart: a line for the selected metric (temperature,
   * humidity, wind speed or gusts), precipitation bars underneath, and wind direction arrows
   * along the bottom axis, in the style of apps like Ventusky/Meteociel.
   */
  renderHourlyChart(dayIndex = 0, metric = "t2m") {
    const container = this.shadowRoot.getElementById("hourlyChart");
    if (!container || !this.weatherData?.t2m) return;

    const days = this.groupHourlyByDay(this.weatherData, this.dayAmount);
    const day = days[dayIndex];
    if (!day || !day.hours?.length) {
      container.innerHTML = "";
      return;
    }

    const hours = day.hours;

    const metricConfig = {
      t2m: { format: (v) => `${this.formatTemperature(v)}`, color: "#ff6b6b" },
      rh2m: { format: (v) => `${Math.round(v)}%`, color: "#4fc3f7" },
      windSpeed: { format: (v) => `${this.formatSpeed(v)}`, color: "#7ee787" },
      windGust: { format: (v) => `${this.formatSpeed(v)}`, color: "#f0a840" },
    };
    const config = metricConfig[metric] || metricConfig.t2m;

    const padX = 24;
    // Fixed, always-readable width per hour. Trying to dynamically shrink this to fit the
    // container (based on container.clientWidth) was fragile - that measurement isn't always
    // reliable right when the chart first renders, and when it under-reports the real width,
    // hours get squeezed on top of each other with no scrollbar to compensate. A fixed width
    // plus horizontal scroll (see .hourly-chart__scroll) is simpler and always readable.
    const hourWidth = 46;
    // Never go below this (readable) width - but DO stretch wider if the container has more
    // room (e.g. "banner-courbe", which is full-width unlike "large-courbe"'s ~560px cap), so
    // the chart actually fills the available space instead of staying stuck at its minimum.
    const minWidth = hourWidth * Math.max(hours.length - 1, 1) + padX * 2;
    const availableWidth = container.clientWidth || 0;
    const width = Math.max(minWidth, availableWidth, 300);
    const height = 260;
    const lineTop = 34;
    const lineBottom = 140;
    const barsTop = 152;
    const barsBottom = 196;
    const arrowsY = 214;
    const labelsY = 246;

    const values = hours.map(h => h[metric] ?? 0);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const valRange = maxVal - minVal || 1;

    const precipValues = hours.map(h => h.mtpr ?? 0);
    const maxPrecip = Math.max(...precipValues, 0.1);

    const stepX = (width - padX * 2) / Math.max(hours.length - 1, 1);

    const points = hours.map((hour, index) => {
      const x = padX + index * stepX;
      const v = hour[metric] ?? 0;
      const y = lineBottom - ((v - minVal) / valRange) * (lineBottom - lineTop);
      return { x, y, hour };
    });

    // Smooth the line with a Catmull-Rom spline converted to cubic Béziers: unlike a simple
    // midpoint interpolation, this looks at each point's neighbours on both sides, so the
    // curve flows naturally through every point instead of having slightly flat/kinked
    // sections around each one.
    const buildSmoothPath = (pts) => {
      if (pts.length === 0) return "";
      if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      if (pts.length === 2) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;

      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i === 0 ? 0 : i - 1];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      }
      return d;
    };

    const linePath = buildSmoothPath(points);

    // Every chart render gets its own gradient ids, in case several "large-courbe" widgets
    // are on the same page at once (same lesson as the weather icons: shared ids collide).
    this._chartInstanceCounter = (this._chartInstanceCounter || 0) + 1;
    const gid = this._chartInstanceCounter;

    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${lineBottom} L ${points[0].x.toFixed(1)} ${lineBottom} Z`;

    const dotsAndLabels = points.map(p => `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${this.mainColor || '#033C40'}" stroke="${config.color}" stroke-width="2" />
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="${config.color}" />
      <text x="${p.x.toFixed(1)}" y="${(p.y - 12).toFixed(1)}" class="hourly-chart__value-label" text-anchor="middle">${config.format(p.hour[metric] ?? 0)}</text>
    `).join("");

    const barWidth = Math.max(stepX * 0.45, 6);
    const bars = points.map(p => {
      const precip = p.hour.mtpr ?? 0;
      const barHeight = (precip / maxPrecip) * (barsBottom - barsTop);
      const y = barsBottom - barHeight;
      return `<rect class="hourly-chart-bar" data-tooltip="${this.formatPrecipitation(precip)}" x="${(p.x - barWidth / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(barHeight, 0).toFixed(1)}" rx="4" fill="url(#hourlyChartBarGradient-${gid})" />`;
    }).join("");

    const arrows = points.map(p => {
      const angle = p.hour.windDirection ?? 0;
      return `<g class="hourly-chart-arrow" data-tooltip="${this.degreesToCardinal(angle)} (${Math.round(angle)}°)" transform="translate(${p.x.toFixed(1)} ${arrowsY}) rotate(${angle + 180})"><path d="M0,-6 L4,5 L0,2 L-4,5 Z" fill="currentColor" fill-opacity="0.75" /><circle cx="0" cy="0" r="10" fill="transparent" /></g>`;
    }).join("");

    const timeLabels = points.map(p => `
      <text x="${p.x.toFixed(1)}" y="${labelsY}" class="hourly-chart__time-label" text-anchor="middle">${this.formatTime(p.hour.time)}</text>
    `).join("");

    const baseline = `<line x1="${padX}" y1="${barsBottom}" x2="${width - padX}" y2="${barsBottom}" class="hourly-chart__baseline" />`;

    container.innerHTML = `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="hourly-chart__svg">
        <defs>
          <linearGradient id="hourlyChartAreaGradient-${gid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="${config.color}" stop-opacity="0.35" />
            <stop offset="1" stop-color="${config.color}" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="hourlyChartBarGradient-${gid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4fc3f7" stop-opacity="0.75" />
            <stop offset="1" stop-color="#4fc3f7" stop-opacity="0.35" />
          </linearGradient>
        </defs>
        ${baseline}
        ${bars}
        <path d="${areaPath}" fill="url(#hourlyChartAreaGradient-${gid})" stroke="none" />
        <path d="${linePath}" fill="none" stroke="${config.color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
        ${dotsAndLabels}
        ${arrows}
        ${timeLabels}
      </svg>
    `;
  }

  /**
   * 
   * @returns coordinates calculated by the browser's geolocation
   */
  getPosition() {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject);
    });
  }

  /**
   * 
   * @param {*} lat 
   * @param {*} lon 
   * @returns the name of the closest city to the coordinates given
   */
  async getCityName(lat, lon) {
    // cached 30 days per ~1 km area and language
    const cacheKey = `city:${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}:${this.locale}`;
    const cached = WeatherWidget.cacheGet(cacheKey, 30 * 24 * 3600e3);
    if (cached) return cached;
    const name = await WeatherWidget.shared(cacheKey, () => this._fetchCityName(lat, lon));
    if (name) WeatherWidget.cacheSet(cacheKey, name);
    return name;
  }

  async _fetchCityName(lat, lon) {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${this.locale}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.city || data.locality || data.principalSubdivision;
  }

  /**
   * Forward geocoding: turns a free-form address/city string (e.g. "Chambéry", "Paris, France")
   * into coordinates, via OpenStreetMap's Nominatim (free, no API key required). Used when the
   * widget is configured with a fixed "location" attribute instead of browser geolocation.
   * Returns null if nothing matched.
   */
  async getCoordinatesFromAddress(address) {
    // a fixed location never moves: cached 30 days (also required by Nominatim's usage policy,
    // which forbids repeating the same request on every page view)
    const cacheKey = `geo:${String(address).trim().toLowerCase()}`;
    const cached = WeatherWidget.cacheGet(cacheKey, 30 * 24 * 3600e3);
    if (cached) return cached;
    const coords = await WeatherWidget.shared(cacheKey, () => this._fetchCoordinatesFromAddress(address));
    if (coords) WeatherWidget.cacheSet(cacheKey, coords);
    return coords;
  }

  async _fetchCoordinatesFromAddress(address) {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&addressdetails=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
    const results = await res.json();
    if (!results.length) return null;

    const best = results[0];
    // Prefer just the city/town name for display (e.g. "Chambéry" rather than the full
    // "Chambéry, Savoie, Auvergne-Rhône-Alpes, France métropolitaine, France" address string).
    const displayName =
      best.address?.city ||
      best.address?.town ||
      best.address?.village ||
      best.address?.municipality ||
      best.display_name?.split(",")[0] ||
      address;

    return {
      lat: parseFloat(best.lat),
      lon: parseFloat(best.lon),
      displayName
    };
  }

  /**
   * 
   * @param {*} celsius a temperature in celsius degrees   
   * @returns the temperature in fahrenheit degrees if useFahrenheit is true
   */
  formatTemperature(celsius) {
    if (celsius == null) return "--";
    return this.useFahrenheit
      ? `${Math.round(celsius * 9 / 5 + 32)}°F`
      : `${Math.round(celsius)}°C`;
  }

  /**
   * 
   * @param {*} ms a speed in meters per second
   * @returns the speed in miles per hour if useMph is true or kilometer per hour otherwise
   */
  formatSpeed(ms) {
    if (ms == null) return "--";
    const speed = this.useMph ? ms * 2.23694 : ms * 3.6;
    return `${this.formatNumber(Math.round(speed), 0)}${this.useMph ? " mph" : " km/h"}`;
  }

  /**
   * 
   * @param {*} timeText a time from a formatted US date 
   * @returns a string with the time in 24h format  if use24h is true, a 12h format hour otherwise
   */
  formatTime(timeText) {
    if (!timeText) return "--";

    const match = timeText.trim().match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
    if (!match) return timeText;

    let hour = Number(match[1]);
    const minute = match[2];
    const period = match[3].toUpperCase();

    if (this.use24h) {
      if (period === "AM") {
        if (hour === 12) hour = 0;
      } else {
        if (hour !== 12) hour += 12;
      }
      return `${String(hour).padStart(2, "0")}:${minute}`;
    }

    return `${hour}:${minute} ${period}`;
  }

  /**
   * Converts a "1:00 PM" style time string (as produced by groupHourlyByDay) to a 24h number
   * (e.g. 13), used to find the hour closest to noon.
   */
  parseHourTo24(timeText) {
    if (!timeText) return null;
    const match = timeText.trim().match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
    if (!match) return null;
    let hour = Number(match[1]);
    const period = match[3].toUpperCase();
    if (period === "AM") {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
    return hour;
  }

  /**
   * Returns the hour entry closest to noon (12:00) for a given hourly-grouped day, so upcoming
   * days show their midday icon instead of an icon derived from the whole day's average - a
   * single 3am reading (say, clear night) shouldn't determine the icon shown for a sunny day.
   */
  getMiddayHourEntry(hourlyDay) {
    if (!hourlyDay?.hours?.length) return null;
    let best = hourlyDay.hours[0];
    let bestDiff = Infinity;
    hourlyDay.hours.forEach(hour => {
      const parsedHour = this.parseHourTo24(hour.time);
      if (parsedHour === null) return;
      const diff = Math.abs(parsedHour - 12);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = hour;
      }
    });
    return best;
  }

  /**
   * Weather/precipitation/storm state for a given day index, based on that day's midday
   * (noon) reading rather than an average across the whole day.
   */
  getMiddayIconStates(dayIndex) {
    const hourlyDays = this.groupHourlyByDay(this.weatherData, this.dayAmount);
    const hour = this.getMiddayHourEntry(hourlyDays[dayIndex]);
    if (!hour) {
      return { weatherState: null, precipitationState: null, stormState: null };
    }
    return {
      weatherState: this.getWeatherState(hour.ghi, hour.tcc),
      precipitationState: this.getWeatherPrecipitation(hour.mtrr, hour.mtsr),
      stormState: this.getWeatherStorm(hour.storm_idx)
    };
  }

  /**
   * Splits a day's precipitation into rain and snow. The API has no rain/snow accumulation:
   * - snow = sum of the hourly mtsr of the day (time step 60 min, so mm/h x 1 h = mm, water equivalent)
   * - rain = the day's mtpa total (midnight to midnight, as before) minus that snow
   * The snow is capped to the total so rain is never negative and rain + snow = displayed total.
   */
  splitRainSnow(values) {
    const sum = (list) => list.reduce((acc, v) => acc + (Number(v) || 0), 0);
    const total = values.mtpa.length ? sum(values.mtpa) : null;
    if (total == null) return { mtpaRain: null, mtpaSnow: null };
    const snow = Math.round(Math.min(Math.max(total, 0), sum(values.snowRate)) * 100) / 100;
    return { mtpaSnow: snow, mtpaRain: Math.round(Math.max(0, total - snow) * 100) / 100 };
  }

  /**
   * Precipitation value as html, telling rain and snow apart.
   * No snow: "3,2 mm" (unchanged). Snow only: snowflake + total. Both: "1,2 mm + snowflake 4 mm",
   * or, when compact, snowflake + total with the breakdown in the tooltip.
   */
  precipitationHtml(total, rain, snow, compact = false) {
    const shown = (v) => v != null && this.formatPrecipitation(v) !== this.formatPrecipitation(0);
    if (!shown(snow)) return this.formatPrecipitation(total);
    const icon = '<svg class="snow-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2M4.2 10.6l1-3.5-3.2-1.6M22 18.5l-3.2-1.6 1-3.5M4.2 13.4l1 3.5-3.2 1.6M22 5.5l-3.2 1.6 1 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const rainText = `${this.t('rainLabel')} ${this.formatPrecipitation(rain)}`;
    const snowText = `${this.t('snowWaterLabel')} ${this.formatPrecipitation(snow)}`;
    if (!shown(rain)) {
      return `<span class="nw precip-snow" title="${snowText}">${icon}${this.formatPrecipitation(total)}</span>`;
    }
    if (compact) {
      return `<span class="nw precip-snow" title="${rainText} + ${snowText}">${icon}${this.formatPrecipitation(total)}</span>`;
    }
    return `<span class="precip-split"><span class="nw" title="${rainText}">${this.formatPrecipitation(rain)}</span>`
      + `<span class="precip-plus">+</span>`
      + `<span class="nw precip-snow" title="${snowText}">${icon}${this.formatPrecipitation(snow)}</span></span>`;
  }

  /**
   * @param {*} mm a precipitation amount in millimeters
   * @returns the precipitation in inches if useInches is true, a rounded precipitation in millimeters otherwise
   */
  formatPrecipitation(mm) {
    if (mm == null) return "--";
    if (this.useInches) {
      return `${this.formatNumber(Math.round((mm / 25.4) * 100) / 100, 2)} in`;
    }
    return `${this.formatNumber(Math.round(mm * 10) / 10, 1)} mm`;
  }

  /**
   * Requests the data to the proxy, limited to the period the widget actually shows:
   * from 1 hour before the visitor's local midnight (needed to compute the first hour's
   * precipitation from the mtpa accumulation) to local midnight + dayAmount days.
   * `start` / `end` are ISO 8601 UTC timestamps, `days` is the number of days shown.
   * A proxy that doesn't handle these parameters yet simply ignores them and keeps
   * returning the full forecast, so this is backward compatible.
   * @param {*} field the fields to get the API's data
   * @returns the API response ({ columns, index, data })
   */
  getRequestedPeriod() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + this.dayAmount);
    start.setHours(start.getHours() - 1);
    return { start: start.toISOString(), end: end.toISOString() };
  }

  async getField(field) {
    const { start, end } = this.getRequestedPeriod();
    // forecasts are refreshed every few hours: reuse a response for 30 minutes
    // (per ~1 km area, fields and period), so page changes and repeat visits are instant
    const cacheKey = `fc:${Number(this.latitude).toFixed(2)},${Number(this.longitude).toFixed(2)}:${field}:${start}:${end}`;
    const cached = WeatherWidget.cacheGet(cacheKey, 30 * 60e3);
    if (cached) return cached;
    const data = await WeatherWidget.shared(cacheKey, () => this._fetchField(field, start, end));
    WeatherWidget.cacheSet(cacheKey, data);
    return data;
  }

  async _fetchField(field, start, end) {
    const params = new URLSearchParams({
      latitude: this.latitude,
      longitude: this.longitude,
      fields: field,
      widgetToken: this.widgetToken,
      start,
      end,
      days: String(this.dayAmount)
    });
    const response = await fetch(`https://frogcast-widget.onrender.com/forecast?${params}`);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
    return await response.json();
  }

  
  /**
   * filters the data given to only get the data for the following dayAmount of days
   * @param {*} series list of data with timestamps
   * @param {*} days amount of days to filter by
   * @returns a list having only the data for the requested amount of days
   */
  filterByDayAmount(series, days = this.dayAmount) {
    if (!Array.isArray(series)) return [];

    const now = new Date();
    const startUTC = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    ));

    const endUTC = new Date(startUTC);
    endUTC.setUTCDate(startUTC.getUTCDate() + days);

    return series
      .filter(item => {
        const timestamp = new Date(item.timestamp);
        return timestamp >= startUTC && timestamp < endUTC;
      })
      .map(item => item.value);
  }
  
  /**
   * 
   * @param {*} weatherData group of series regrouping all forecasted data with timestamps
   * @param {*} days amount of days to group
   * @returns the weather data grouped by days
   */
  groupForecastByDay(weatherData, days = this.dayAmount) {
    if (
      this._forecastByDayCache &&
      this._forecastByDayCache.weatherData === weatherData &&
      this._forecastByDayCache.days === days
    ) {
      return this._forecastByDayCache.result;
    }
    const result = this._computeForecastByDay(weatherData, days);
    this._forecastByDayCache = { weatherData, days, result };
    return result;
  }

  _computeForecastByDay(weatherData, days = this.dayAmount) {
    const t2m = weatherData?.t2m || [];
    const tcc = weatherData?.tcc || [];
    const mtpr = weatherData?.mtpr || [];
    const mtsr = weatherData?.mtsr || [];
    const ghi = weatherData?.ghi || [];
    const stormIdx = weatherData?.storm_idx || [];
    const mtpa = weatherData?.mtpa || [];
    const windSpeed = weatherData?.windSpeed || [];
    const windDirection = weatherData?.windDirection || [];

    // Days are the visitor's LOCAL days (local midnight to local midnight), exactly like
    // groupHourlyByDay(), so a day card, the "today" pill and that day's hourly list always
    // cover the same hours. (Grouping by UTC day shifted every day by the visitor's UTC offset.)
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    const localKey = (date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

    const grouped = new Map();
    // pre-create the days in order so the cards stay ordered even if a series has gaps
    for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
      grouped.set(localKey(d), {
        t2m: [], ghi: [], tcc: [], precip: [], snowRate: [], isStorm: [],
        mtpa: [], windSpeed: [], windDirection: []
      });
    }

    const mergeSeries = (series, keyName) => {
      series.forEach(({ timestamp, value }) => {
        const date = new Date(timestamp);
        if (date < start || date >= end) return;
        const bucket = grouped.get(localKey(date));
        if (bucket) bucket[keyName].push(value);
      });
    };

    // mtpa is an accumulation (running total since the start of the series), so a day's
    // precipitation is the sum of the hour-to-hour increments that fall in that day - never the
    // raw running total (which also counts every earlier hour, e.g. yesterday's rain).
    // A negative step means the accumulation was reset: the new value is the increment.
    const sortedMtpa = [...mtpa]
      .filter(entry => entry.value != null)
      .sort((x, y) => new Date(x.timestamp) - new Date(y.timestamp));
    const mtprByTimestamp = new Map(mtpr.map(entry => [entry.timestamp, entry.value]));
    const mtpaIncrements = sortedMtpa.map((entry, index) => {
      if (index === 0) {
        // no previous value to diff against: fall back to the rate for that hour, if any
        return { timestamp: entry.timestamp, value: mtprByTimestamp.get(entry.timestamp) ?? 0 };
      }
      const step = entry.value - sortedMtpa[index - 1].value;
      return { timestamp: entry.timestamp, value: step >= 0 ? step : entry.value };
    });

    mergeSeries(t2m, "t2m");
    mergeSeries(ghi, "ghi");
    mergeSeries(tcc, "tcc");
    mergeSeries(mtpr, "precip");
    mergeSeries(mtsr, "snowRate");
    mergeSeries(stormIdx, "isStorm");
    mergeSeries(mtpaIncrements, "mtpa");
    mergeSeries(windSpeed, "windSpeed");
    mergeSeries(windDirection, "windDirection");

    return [...grouped.entries()]
      .filter(([, values]) => values.t2m.length || values.mtpa.length)
      .map(([date, values], i) => {
        const [y, m, d] = date.split("-").map(Number);
        return {
          date,
          // built from the local date parts: new Date("YYYY-MM-DD") is parsed as UTC midnight,
          // which shows the previous weekday for visitors west of UTC (the Americas)
          label: i === 0
            ? this.t('today')
            : new Date(y, m - 1, d).toLocaleDateString(this.t('weekdayLocale'), { weekday: "short" }),
          min: values.t2m.length ? Math.round(Math.min(...values.t2m)) : null,
          max: values.t2m.length ? Math.round(Math.max(...values.t2m)) : null,
          t2m: values.t2m,
          ghi: values.ghi,
          tcc: values.tcc,
          precip: values.precip,
          snowRate: values.snowRate,
          isStorm: values.isStorm,
          mtpa: values.mtpa.length ? Math.round(values.mtpa.reduce((sum, v) => sum + v, 0) * 100) / 100 : null,
          ...this.splitRainSnow(values),
          windSpeed: values.windSpeed,
          windDirection: values.windDirection,
        };
      });
  }

/**
 * Groups the data by hour by day
 * @param {*} weatherData group of series regrouping all forecasted data with timestamps
 * @param {*} days the amount of days to group by
 * @returns 
 */
  groupHourlyByDay(weatherData, days = this.dayAmount) {
    if (
      this._hourlyByDayCache &&
      this._hourlyByDayCache.weatherData === weatherData &&
      this._hourlyByDayCache.days === days
    ) {
      return this._hourlyByDayCache.result;
    }
    const result = this._computeHourlyByDay(weatherData, days);
    this._hourlyByDayCache = { weatherData, days, result };
    return result;
  }

  _computeHourlyByDay(weatherData, days = this.dayAmount) {
    const t2m = weatherData?.t2m || [];
    const rh2m = weatherData?.rh2m || [];
    const windSpeed = weatherData?.windSpeed || [];
    const windDirection = weatherData?.windDirection || [];
    const tcc = weatherData?.tcc || [];
    const mtpa = weatherData?.mtpa || [];
    const ghi = weatherData?.ghi || [];
    const mtpr = weatherData?.mtpr || [];
    const mtsr = weatherData?.mtsr || [];
    const stormIdx = weatherData?.storm_idx || [];
    const windGust = weatherData?.windGust || [];

    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + days);

    const grouped = new Map();
    // PERF: every series shares the same timestamps, so the day key / hour label / entry for a
    // timestamp are computed once and reused across the 11 series (was: toLocaleTimeString +
    // a linear find() for every single value, ~4,000 Intl calls per load).
    const hourFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
    const entryByTimestamp = new Map();

    const pushSeries = (series, field) => {
      series.forEach(({ timestamp, value }) => {
        let entry = entryByTimestamp.get(timestamp);
        if (entry === undefined) {
          const date = new Date(timestamp);
          if (date < start || date >= end) {
            entryByTimestamp.set(timestamp, null);
            return;
          }
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
          if (!grouped.has(key)) grouped.set(key, new Map());
          const hours = grouped.get(key);
          const hour = hourFormatter.format(date);
          entry = hours.get(hour);
          if (!entry) {
            entry = { time: hour, timestamp: date.toISOString() };
            hours.set(hour, entry);
          }
          entryByTimestamp.set(timestamp, entry);
        }
        if (entry === null) return;
        entry[field] = value;
      });
    };

    pushSeries(t2m, "t2m");
    pushSeries(rh2m, "rh2m");
    pushSeries(windSpeed, "windSpeed");
    pushSeries(windDirection, "windDirection");
    pushSeries(tcc, "tcc");
    pushSeries(mtpa, "mtpa");
    pushSeries(ghi, "ghi");
    pushSeries(mtpr, "mtpr");
    pushSeries(mtsr, "mtsr");
    pushSeries(weatherData?.mtrr || [], "mtrr");
    pushSeries(stormIdx, "storm_idx");
    pushSeries(windGust, "windGust");

    return [...grouped.entries()].map(([dateKey, hoursMap], i) => {
      const hours = [...hoursMap.values()];
      hours.sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));

      return {
        date: dateKey,
        label: i === 0 ? this.t('today') : new Date(...dateKey.split("-").map((n, k) => k === 1 ? Number(n) - 1 : Number(n))).toLocaleDateString(this.t('weekdayLocale'), { weekday: "short" }),
        hours
      };
    });
  }

  // gets data for the current hour
  filterByCurrentHour(series) {
    if (!Array.isArray(series)) return [];

    const currentHour = new Date().getHours();

    return series
      .filter(item => new Date(item.timestamp).getHours() === currentHour)
      .map(item => item.value);
  }

  getAverage(list) {
    if (!list.length) return null;
    return list.reduce((acc, value) => acc + value, 0) / list.length;
  }

  /**
   * Mean of angles in degrees (wind directions). A plain average is wrong across north:
   * 350° and 10° would give 180° (S) instead of 0° (N). Returns 0-360, or null if empty.
   */
  getCircularMean(degrees) {
    const values = (degrees || []).filter(v => v != null && !Number.isNaN(v));
    if (!values.length) return null;
    let x = 0, y = 0;
    values.forEach(deg => {
      const rad = deg * Math.PI / 180;
      x += Math.cos(rad);
      y += Math.sin(rad);
    });
    const mean = Math.atan2(y, x) * 180 / Math.PI;
    return (mean + 360) % 360;
  }

  getDailyAverage(series, days = 1) {
    const values = this.filterByDayAmount(series, days);
    return this.getAverage(values);
  }
  


  // returns min and max for a given list of numbers
  getMinMaxFromList(values) {
    if (!values || !values.length) return [null, null];

    let min = values[0];
    let max = values[0];

    for (let i = 1; i < values.length; i++) {
      if (values[i] < min) min = values[i];
      if (values[i] > max) max = values[i];
    }

    return [min, max];
  }

  msToKmh(value) {
    return value * 3.6;
  }

  getForecastMinMax(series, days = this.dayAmount) {
    const values = this.filterByDayAmount(series, days);
    return this.getMinMaxFromList(values);
  }

  degreesToCardinal(deg) {
    if (deg == null || Number.isNaN(Number(deg))) return "--";
    const directions = this.t('cardinals');
    const index = Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8;
    return directions[index];
  }

  /** Number in the visitor's language (decimal comma in French). */
  formatNumber(value, maxDecimals) {
    return new Intl.NumberFormat(this.t('weekdayLocale'), { maximumFractionDigits: maxDecimals }).format(value);
  }

  /** Long label, plus a short one that CSS shows instead when the card is narrow. */
  dualLabel(long, short) {
    return `<span class="lbl-long">${long}</span><span class="lbl-short">${short}</span>`;
  }

  setCurrentWeather() {
    const storm = this.filterByCurrentHour(this.weatherData.storm_idx)[0];
    const mtsr = this.filterByCurrentHour(this.weatherData.mtsr)[0];
    const mtrr = this.filterByCurrentHour(this.weatherData.mtrr)[0];
    const ghi = this.filterByCurrentHour(this.weatherData.ghi)[0];
    const tcc = this.filterByCurrentHour(this.weatherData.tcc)[0];

    const label =
      this.getWeatherStorm(storm) ||
      this.getWeatherPrecipitation(mtrr, mtsr) ||
      this.getWeatherState(ghi, tcc);

    this.shadowRoot.getElementById("current-weather").textContent =
      this.translateCondition(label);
  }

  formatWeatherLabel(label) {
    return label
      .split("-")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }

  getTemperature() {
    const data = this.weatherData?.t2m;
    const currentHourTemp = this.filterByCurrentHour(data);
    const currentHourHumidity = this.filterByCurrentHour(this.weatherData?.rh2m);
    const currentHourWindSpeed = this.filterByCurrentHour(this.weatherData?.windSpeed);

    if (!currentHourTemp.length) {
      this.shadowRoot.getElementById("temperature").textContent = this.t('noData');
      return null;
    }

    const temp = currentHourTemp[0];
    this.shadowRoot.getElementById("temperature").textContent = `${this.formatTemperature(temp)}`;
    const apparentTemp = this.apparentTemperature(currentHourTemp[0], currentHourHumidity[0], currentHourWindSpeed[0]);
    this.shadowRoot.getElementById("apparent-temperature").textContent = `${this.t('apparentTemperature')} ${this.formatTemperature(apparentTemp)}`;

    return temp;
  }

  getPrecipitation() {
    // Reuses the exact same calculation as the "Today" forecast card (mtpa diff between local
    // midnights) instead of its own separate logic, so the pill at the top and the card below
    // always show the same number.
    const days = this.groupForecastByDay(this.weatherData, 1);
    const today = days[0];

    if (!today || today.mtpa == null) {
      this.shadowRoot.getElementById("current-precipitation").textContent = this.t('noData');
      return null;
    }

    this.shadowRoot.getElementById("current-precipitation").innerHTML =
      this.precipitationHtml(today.mtpa, today.mtpaRain, today.mtpaSnow, true);

    return today.mtpa;
  }

  getHumidity() {
    const data = this.weatherData?.rh2m;
    const currentHourData = this.filterByCurrentHour(data);

    if (!currentHourData.length) {
      this.shadowRoot.getElementById("humidity").textContent = this.t('noData');
      return null;
    }

  }

  getWind() {
    const windSpeedData = this.weatherData?.windSpeed;
    const windDirectionData = this.weatherData?.windDirection;

    const dailyAverageSpeed = this.getDailyAverage(windSpeedData);
    const dailyAverageDirection = this.getCircularMean(this.filterByDayAmount(windDirectionData, 1));
    
    if (!dailyAverageSpeed) {
      this.shadowRoot.getElementById("windSpeed").textContent = this.t('noData');
      return null;
    }

    const windSpeed = this.msToKmh(dailyAverageSpeed);
    const windDirection = this.degreesToCardinal(dailyAverageDirection);

    this.shadowRoot.getElementById("current-wind").textContent =
      `${this.formatSpeed(dailyAverageSpeed)} ${windDirection}`;
    return {
      speed: windSpeed,
      direction: windDirection
    };
  }

  getCloudCover() {
    const data = this.weatherData?.tcc;
    const currentHourData = this.filterByCurrentHour(data);

    if (!currentHourData.length) {
      this.shadowRoot.getElementById("cloudCover").textContent = this.t('noData');
      return null;
    }

    const cloud = currentHourData[0];
    return cloud;
  }

  /**
   * Effective cloud cover: weighted overlap of low/medium/high cloud layers, weighing low and
   * medium clouds more heavily than high ones since they have a bigger visual/light-blocking
   * impact. Inputs are fractions 0-1, returns a fraction 0-1.
   */
  effectiveCloudCover(lcc, mcc, hcc) {
    return 1 - (1 - lcc) * (1 - 0.6 * mcc) * (1 - 0.25 * hcc);
  }

  getWeatherState(ghi, tcc) {
    const cloud = tcc * 100;

    if (ghi > 0) {
      if (cloud < 10) return "sunny";
      if (cloud <= 30) return "partly-cloudy";
      if (cloud <= 80) return "mostly-cloudy";
      return "overcast";
    } else {
      if (cloud < 10) return "clear-night";
      if (cloud <= 30) return "partly-cloudy-night";
      if (cloud <= 80) return "mostly-cloudy-night";
      return "overcast";
    }
  }
    
  getWeatherPrecipitation(mtrr, mtsr) {
    // rain rate (mtrr) and snow rate (mtsr) are separate fields: the total mtpr would count the
    // snow as rain too and show "snow and rain" whenever it only snowed.
    const snow = Number(mtsr) || 0;
    const rain = Number(mtrr) || 0;
    const hasRain = rain > 0.2;
    const hasHeavyRain = rain > 5;
    const hasSnow = snow > 0.2;

    if (hasRain && hasSnow) return "snow-and-rain";
    if (hasSnow) return "snow";
    if (hasHeavyRain) return "heavy-rain";
    if (hasRain) return "rain";
    return null;
  }

  getWeatherStorm(storm_idx) {
    const storms = {
      1: "light-thunderstorm",
      2: "moderate-thunderstorm",
      3: "severe-thunderstorm"
    };

    return storms[storm_idx] ?? null;
  }

  getWeatherIcon(weatherState, precipitationState, stormState) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 128 128");
    svg.setAttribute("class", "weather-icon");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

    const layers = [];

    if (weatherState) {
      const sky = this.shadowRoot.getElementById(`icon-${weatherState}`);
      if (sky) layers.push(sky.cloneNode(true));
    }

    if (precipitationState) {
      const precip = this.shadowRoot.getElementById(`icon-${precipitationState}`);
      if (precip) layers.push(precip.cloneNode(true));
    }

    if (stormState) {
      const storm = this.shadowRoot.getElementById(`icon-${stormState}`);
      if (storm) layers.push(storm.cloneNode(true));
    }

    // Every icon instance gets its own namespace suffix so that ids (gradients, clip-paths...)
    // never collide with the many other icon copies rendered elsewhere (forecast, hourly,
    // banner/ticker/square). Without this, duplicate ids across the shadow DOM make the
    // browser resolve url(#id) references to the wrong element, causing icons to render
    // doubled/glitched once several formats are on the page at once.
    this._iconInstanceCounter = (this._iconInstanceCounter || 0) + 1;

    layers.forEach((layer, layerIndex) => {
      this.namespaceIconIds(layer, `ic${this._iconInstanceCounter}-${layerIndex}`);
      // Keep each layer as its own nested <svg> (rather than flattening its children into
      // the outer one): each source icon relies on its own viewBox to clip its artwork to
      // its intended bounds. Flattening removes that per-layer clipping and lets rays/paths
      // spill outside the icon box, which is what caused the overflow bug.
      layer.setAttribute("width", "100%");
      layer.setAttribute("height", "100%");
      layer.style.overflow = "hidden";
      svg.appendChild(layer);
    });

    return svg;
  }

  /**
   * Rewrites every id in the given fragment (and any url(#id)/href="#id" references to it)
   * by appending a unique suffix, so cloned icon fragments never share ids with one another.
   */
  namespaceIconIds(root, suffix) {
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const idMap = new Map();
    const idElements = root.hasAttribute("id") ? [root, ...root.querySelectorAll("[id]")] : [...root.querySelectorAll("[id]")];
    idElements.forEach(el => {
      const oldId = el.getAttribute("id");
      const newId = `${oldId}-${suffix}`;
      idMap.set(oldId, newId);
      el.setAttribute("id", newId);
    });

    // Some icons (e.g. "partly-cloudy") are exported with CSS classes + an inline <style>
    // tag instead of plain attributes. A <style> tag isn't scoped to its own icon: it applies
    // to the whole shadow root, so if several instances of that icon are on the page at once
    // (very common for rain/storm/partly-cloudy days), their class rules collide and the last
    // one rendered silently wins for *all* of them - wrong gradient, wrong (or no) clip-path.
    // We namespace class names the same way as ids to keep every icon instance independent.
    const classMap = new Map();
    const classElements = root.hasAttribute("class") ? [root, ...root.querySelectorAll("[class]")] : [...root.querySelectorAll("[class]")];
    classElements.forEach(el => {
      const newClassList = el.getAttribute("class").split(/\s+/).filter(Boolean).map(oldClass => {
        if (!classMap.has(oldClass)) classMap.set(oldClass, `${oldClass}-${suffix}`);
        return classMap.get(oldClass);
      });
      el.setAttribute("class", newClassList.join(" "));
    });

    if (idMap.size > 0) {
      root.querySelectorAll("*").forEach(el => {
        ["href", "xlink:href"].forEach(attr => {
          const value = el.getAttribute(attr);
          if (value && value.startsWith("#") && idMap.has(value.slice(1))) {
            el.setAttribute(attr, `#${idMap.get(value.slice(1))}`);
          }
        });

        ["fill", "stroke", "clip-path", "mask", "filter"].forEach(attr => {
          const value = el.getAttribute(attr);
          if (!value) return;
          const match = value.match(/^url\(#(.+)\)$/);
          if (match && idMap.has(match[1])) {
            el.setAttribute(attr, `url(#${idMap.get(match[1])})`);
          }
        });
      });
    }

    if (idMap.size === 0 && classMap.size === 0) return;

    // Rewrite the <style> tag itself: url(#id) references and .className selectors.
    root.querySelectorAll("style").forEach(styleEl => {
      let css = styleEl.textContent;
      idMap.forEach((newId, oldId) => {
        css = css.split(`url(#${oldId})`).join(`url(#${newId})`);
      });
      classMap.forEach((newClass, oldClass) => {
        css = css.replace(new RegExp(`\\.${escapeRegex(oldClass)}(?![\\w-])`, "g"), `.${newClass}`);
      });
      styleEl.textContent = css;
    });
  }

  renderAll() {
    this.getTemperature();
    this.setCurrentWeather();
    this.getPrecipitation();
    this.getHumidity();
    this.getWind();
    this.getCloudCover();
    this.renderForecast();
    this.renderHourlyDetails(this.selectedDayIndex);
    this.renderHourlyChart(this.selectedDayIndex, this.selectedMetric);
    this.updateCompactViews();
  }

  /**
   * Populates the banner/ticker strip and the discreet square card
   * using the same underlying data as the large format, but with
   * a lighter set of fields (current conditions + max temp/precip per day).
   */
  updateCompactViews() {
    if (!this.weatherData) return;

    const location = this.shadowRoot.getElementById("location")?.textContent || "--";
    const temp = this.shadowRoot.getElementById("temperature")?.textContent || "--";
    const condition = this.shadowRoot.getElementById("current-weather")?.textContent || "--";
    const apparentFull = this.shadowRoot.getElementById("apparent-temperature")?.textContent || "";
    const apparentPrefix = this.t('apparentTemperature');
    const apparentValue = apparentFull.replace(new RegExp(`^${apparentPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "") || "--";
    const precip = this.shadowRoot.getElementById("current-precipitation")?.innerHTML || "--";
    const wind = this.shadowRoot.getElementById("current-wind")?.textContent || "--";

    const storm = this.filterByCurrentHour(this.weatherData.storm_idx)[0];
    const mtsr = this.filterByCurrentHour(this.weatherData.mtsr)[0];
    const mtrr = this.filterByCurrentHour(this.weatherData.mtrr)[0];
    const ghi = this.filterByCurrentHour(this.weatherData.ghi)[0];
    const tcc = this.filterByCurrentHour(this.weatherData.tcc)[0];
    const currentWeatherState = this.getWeatherState(ghi, tcc);
    const currentPrecipState = this.getWeatherPrecipitation(mtrr, mtsr);
    const currentStormState = this.getWeatherStorm(storm);

    const days = this.groupForecastByDay(this.weatherData, this.dayAmount);

    // Square discreet card
    const squareLocation = this.shadowRoot.getElementById("squareLocation");
    const squareTemp = this.shadowRoot.getElementById("squareTemp");
    const squareCondition = this.shadowRoot.getElementById("squareCondition");
    const squareApparent = this.shadowRoot.getElementById("squareApparent");
    const squarePrecip = this.shadowRoot.getElementById("squarePrecip");
    const squareWind = this.shadowRoot.getElementById("squareWind");
    const squareIcon = this.shadowRoot.getElementById("squareIcon");
    const squareDays = this.shadowRoot.getElementById("squareDays");

    if (squareLocation) squareLocation.textContent = location;
    if (squareTemp) squareTemp.textContent = temp;
    if (squareCondition) squareCondition.textContent = condition;
    if (squareApparent) squareApparent.textContent = apparentValue;
    if (squarePrecip) squarePrecip.innerHTML = precip;
    if (squareWind) squareWind.textContent = wind;
    if (squareIcon) squareIcon.replaceChildren(this.getWeatherIcon(currentWeatherState, currentPrecipState, currentStormState));

    const currentIcon = this.shadowRoot.getElementById("currentIcon");
    if (currentIcon) currentIcon.replaceChildren(this.getWeatherIcon(currentWeatherState, currentPrecipState, currentStormState));
    if (squareDays) {
      squareDays.innerHTML = days.map((day, index) => `
        <span class="compact-day">
          <span class="compact-day__label">${index === 0 ? this.t('todayShort') : day.label}</span>
          <span class="compact-day__icon" id="square-day-icon-${index}"></span>
          <span class="compact-day__temps">
            <span class="compact-day__max">${this.formatTemperature(day.max)}</span>
            <span class="compact-day__min">${this.formatTemperature(day.min)}</span>
          </span>
          <span class="compact-day__precip">${this.precipitationHtml(day.mtpa, day.mtpaRain, day.mtpaSnow, true)}</span>
        </span>
      `).join("");
      days.forEach((day, index) => {
        const holder = this.shadowRoot.getElementById(`square-day-icon-${index}`);
        if (!holder) return;
        const { weatherState, precipitationState, stormState } = this.getMiddayIconStates(index);
        holder.replaceChildren(this.getWeatherIcon(weatherState, precipitationState, stormState));
      });
    }

    // Banner / ticker strip
    const track = this.shadowRoot.getElementById("stripTrack");
    if (track) {
      const buildGroup = (groupIndex) => `
        <div class="compact-strip__group">
          <span class="compact-day__icon" id="strip-current-icon-${groupIndex}"></span>
          <span class="compact-strip__location">${location}</span>
          <span class="compact-strip__sep">·</span>
          <span class="compact-strip__temp">${temp}</span>
          <span>${condition}</span>
          <span class="compact-strip__sep">·</span>
          <svg class="compact-strip__inline-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="stripPrecipClip-${groupIndex}"><path fill="none"><animate attributeName="d" calcMode="spline" dur="3s" keySplines=".42, 0, .58, 1; .42, 0, .58, 1" repeatCount="indefinite" values="M168,252H344V380H168Z; M168,220H376V380H168Z; M168,252H344V380H168Z"/></path></clipPath><symbol id="stripPrecipDrop-${groupIndex}" viewBox="0 0 175 260.9"><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M87.5 13.4c-48.7 72-80 117-80 160.7s35.8 79.3 80 79.3s80-35.5 80-79.3s-31.3-88.8-80-160.7Z"/></symbol></defs><path fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="15" d="M256 132c-48.7 72-80 117-80 160.8s35.8 79.2 80 79.2s80-35.5 80-79.3S304.7 204 256 132Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="6" d="M352 132h32v240h-32m8-120h24m-16 56h16m-16-120h16"/><g clip-path="url(#stripPrecipClip-${groupIndex})"><use width="175" height="260.9" href="#stripPrecipDrop-${groupIndex}" transform="translate(168.61 119.2)"/></g></svg>
          <span>${precip}</span>
          <span class="compact-strip__sep">·</span>
          <svg class="compact-strip__inline-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 342 234"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M264.2 21.3A40 40 0 1 1 293 89H9"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="18" d="M148.2 212.7A40 40 0 1 0 177 145H9"/></svg>
          <span>${wind}</span>
          <span class="compact-strip__sep">·</span>
          ${days.map((day, index) => `
            <span class="compact-strip__day-sep">|</span>
            <span class="compact-day">
              <span class="compact-day__icon" id="strip-day-icon-${groupIndex}-${index}"></span>
              <span class="compact-day__label">${day.label}</span>
              <span class="compact-day__max">${this.formatTemperature(day.max)}</span>
              <span class="compact-day__min">${this.formatTemperature(day.min)}</span>
              <span class="compact-day__precip">${this.precipitationHtml(day.mtpa, day.mtpaRain, day.mtpaSnow, true)}</span>
            </span>
          `).join("")}
          <span class="compact-strip__sep">·</span>
          <span class="compact-strip__branding">
            ${this.t('poweredBy')}
            <img class="compact-strip__logo" src="${WIDGET_BASE_URL}frogcast.webp" alt="Frogcast">
          </span>
        </div>
      `;

      const groupCount = this.widgetSize === "ticker" ? 2 : 1;
      track.innerHTML = Array.from({ length: groupCount }, (_, g) => buildGroup(g)).join("");

      for (let g = 0; g < groupCount; g++) {
        const currentHolder = this.shadowRoot.getElementById(`strip-current-icon-${g}`);
        if (currentHolder) {
          currentHolder.replaceChildren(this.getWeatherIcon(currentWeatherState, currentPrecipState, currentStormState));
        }

        days.forEach((day, index) => {
          const holder = this.shadowRoot.getElementById(`strip-day-icon-${g}-${index}`);
          if (!holder) return;
          const { weatherState, precipitationState, stormState } = this.getMiddayIconStates(index);
          holder.replaceChildren(this.getWeatherIcon(weatherState, precipitationState, stormState));
        });
      }
    }
  }

  apparentTemperature(airTemperatureC, relativeHumidityPercent, windSpeedMps) {
    const vaporPressureHpa =
      (relativeHumidityPercent / 100) *
      6.105 *
      Math.exp((17.27 * airTemperatureC) / (237.7 + airTemperatureC));

    return airTemperatureC + 0.33 * vaporPressureHpa - 0.7 * windSpeedMps - 4.0;
  }
}

customElements.define("weather-widget", WeatherWidget);