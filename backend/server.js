require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

// Secret shared with the Frogcast widget API. The old variable name still works.
const SECRET = process.env.STEADYWEB_SECRET || process.env["X-SteadyWeb-Secret"];
const API_URL = "https://api.frogcast.com/api/v1/widget_forecast/";

const DEFAULT_HORIZON = 7200;      // minutes (5 days)
const MAX_HORIZON = 8640;          // minutes (6 days)
const CACHE_TTL_MS = 10 * 60e3;    // forecasts are refreshed every few hours
const CACHE_MAX_ENTRIES = 1000;
const UPSTREAM_TIMEOUT_MS = 15e3;

const cache = new Map();           // key -> { t, status, body }
const inflight = new Map();        // key -> Promise<{ status, body }>

app.use(cors());

app.get("/health", (req, res) => res.json({ ok: true }));

/** Minutes from now to `end` (ISO date sent by the widget), rounded up to the hour. */
function horizonFrom(end) {
  const ms = Date.parse(end);
  if (!Number.isFinite(ms)) return DEFAULT_HORIZON;
  const minutes = Math.ceil((ms - Date.now()) / 3600e3) * 60;
  return Math.min(MAX_HORIZON, Math.max(60, minutes));
}

async function fetchForecast({ lat, lon, fields, horizon, token }) {
  const url =
    `${API_URL}?latitude=${lat}&longitude=${lon}` +
    `&fields=${encodeURIComponent(fields)}&time_step=60&horizon=${horizon}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, "X-SteadyWeb-Secret": `${SECRET}` },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  return { status: response.status, body: await response.text() };
}

app.get("/forecast", async (req, res) => {
  const { latitude, longitude, fields, widgetToken, end } = req.query;
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (!widgetToken || typeof widgetToken !== "string") {
    return res.status(400).json({ error: "widgetToken is required" });
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return res.status(400).json({ error: "latitude and longitude must be valid numbers" });
  }
  if (!fields || typeof fields !== "string" || !/^[a-z0-9_,]+$/i.test(fields)) {
    return res.status(400).json({ error: "fields is required" });
  }

  // ~1 km precision: enough for a forecast, shares the cache between neighbours and
  // doesn't forward the visitor's exact position
  const params = {
    lat: lat.toFixed(2),
    lon: lon.toFixed(2),
    fields,
    horizon: horizonFrom(end),
    token: widgetToken,
  };
  const key = `${widgetToken}|${params.lat}|${params.lon}|${fields}|${params.horizon}`;

  try {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < CACHE_TTL_MS) {
      return res.status(hit.status).type("application/json").send(hit.body);
    }

    let pending = inflight.get(key);
    if (!pending) {
      pending = fetchForecast(params).finally(() => inflight.delete(key));
      inflight.set(key, pending);
    }
    const { status, body } = await pending;

    if (status === 200) {
      if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
      cache.set(key, { t: Date.now(), status, body });
    } else {
      console.warn(`Upstream ${status} for ${params.lat},${params.lon}`);
    }
    // upstream server errors are reported as 502 so they can't be mistaken for proxy bugs
    return res.status(status >= 500 ? 502 : status).type("application/json").send(body);
  } catch (error) {
    const timeout = error.name === "TimeoutError" || error.name === "AbortError";
    console.error("Proxy error:", error.message);
    return res.status(timeout ? 504 : 502).json({ error: timeout ? "Upstream timeout" : "Upstream unavailable" });
  }
});

app.listen(PORT, () => {
  console.log(`Proxy running on http://localhost:${PORT}`);
});
