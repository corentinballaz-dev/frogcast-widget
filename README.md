# Weather Widget for Frogcast
Quos Group's weather widget using data from the Frogcast API for its forecasts.

## Overview
A widget displaying the weather for the 3 to 5 days to come.
This widget is meant to be free to use for anyone wanting to integrate it into their website.

It is a single, dependency-free JavaScript file that registers a `<weather-widget>` custom element. The widget renders inside a Shadow DOM, so the host page's CSS rules don't leak into it (and the widget's styles don't leak out).

## Features
- **8 formats**: `large`, `large-courbe`, `medium`, `small`, `square`, `banner`, `banner-courbe`, `ticker`
- **Current conditions**: temperature, apparent temperature, condition label and animated icon, daily precipitation and wind
- **Daily forecast**: min / max temperature, precipitation total, mean wind speed and direction
- **Hourly details**: cards (temperature, precipitation, wind direction, gusts, mean wind, humidity) or an interactive chart (temperature, humidity, mean wind, gusts) depending on the format
- **Automatic geolocation** of the visitor (with the browser's permission prompt), or a **fixed location** (any city or address)
- **Automatic language**: French or English, from the visitor's browser language
- **Units**: °C / °F, km/h / mph, mm / in, 24h / 12h
- **Custom main color** to match your brand
- **Lightweight on repeat visits**: forecasts are cached in the browser for 30 minutes, geocoding results for 30 days

## Demo
<!-- TODO: add the URL of the public demo / configurator page -->

## Installation
### Adding the widget to a project :
To add the widget to a web page its html needs to hold 2 components : a script element referencing the hosted WeatherWidget.js and a weather-widget element with the chosen settings. Removing the branding slot doesn't affect the widget's performance but shouldn't be done as it is part of the branding.

```html
<script src="WeatherWidget.js?v2" defer></script>

<weather-widget
  widget-token="YOUR_WIDGET_TOKEN"
  main-color="#033C40"
  day-amount="5"
  widget-size="large"
  temp-unit="c"
  wind-unit="kmh"
  time-format="24h"
  precip-unit="mm">
  <a slot="branding" href="https://frogcast.com" target="_blank" rel="noopener noreferrer">
    Powered by FROGCAST API
  </a>
</weather-widget>
```

Replace `WeatherWidget.js?v2` with the full URL of the hosted file, and `YOUR_WIDGET_TOKEN` with your widget token. The logo (`frogcast.webp`) and the font (`fonts/`) are loaded from the same folder as the script: host the whole `frontend` folder content together.

When you publish a new version of `WeatherWidget.js`, change the `?v2` suffix so browsers don't keep the old file in their cache.

The script only needs to be included once per page, even with several widgets.

## Usage
### Location
- **Without `location`**: the widget asks the browser for the visitor's position (the visitor sees the browser's permission prompt) and displays the nearest city.
- **With `location`**: the widget shows the forecast for that place, without asking for the visitor's position. Any city or address works, e.g. `location="Chambéry"` or `location="Paris, France"`.

Geolocation only works on pages served over HTTPS (or on `localhost`).

### Language
The language follows the visitor's browser: French if it starts with `fr`, English otherwise. It is not configurable, and the `lang` attribute of the page has no effect.

### Several widgets on one page
Each `<weather-widget>` is independent and can have its own settings. They share requests and the browser cache, so several widgets for the same place only call the proxy and the geocoder once, even when they load at the same time.

### Changing settings at runtime
Changing `widget-size` or `main-color` with `setAttribute()` updates the widget immediately. The other attributes are read when the widget loads: to apply a change, replace the `<weather-widget>` element.

### Font
The widget uses Montserrat, hosted with the widget in `fonts/` (no call to Google Fonts, so the visitors' IP addresses aren't sent to a third party). It declares the font once in the page's `<head>` (fonts declared inside a Shadow DOM are ignored by browsers) under its own family name, `Frogcast Montserrat`, so it never changes the fonts of the host site.

## Configuration
| Attribute | Values | Default | Description |
|---|---|---|---|
| `widget-token` | string | — | **Required.** Your widget token. |
| `widget-size` | `large`, `large-courbe`, `medium`, `small`, `square`, `banner`, `banner-courbe`, `ticker` | `large` | Widget format (see below). |
| `day-amount` | integer ≥ 1 | `5` | Number of forecast days, today included (3 or 5 recommended). |
| `location` | city or address | — | Fixed location. If absent, the visitor is geolocated. |
| `main-color` | CSS color | `#033C40` | Background color of the widget. On a light color the text and icons automatically switch from white to near-black, so the widget stays readable. |
| `temp-unit` | `c`, `f` | `c` | Temperature in °C or °F. |
| `wind-unit` | `kmh`, `mph` | `kmh` | Wind speed in km/h or mph. |
| `precip-unit` | `mm`, `in` | `mm` | Precipitation in millimeters or inches. |
| `time-format` | `24h`, `12h` | `12h` | Hour display. |

Any other value falls back to the default (e.g. `wind-unit="ms"` displays km/h).

### Formats
| Format | Content |
|---|---|
| `large` | Full widget: current conditions, daily forecast and hourly detail cards. Max width 560px. |
| `large-courbe` | Same as `large`, with an interactive hourly chart instead of the hourly cards. |
| `medium` | Current conditions and daily forecast, no hourly details. Max width 380px. |
| `small` | Compact card: location, temperature, icon, precipitation and wind. Max width 240px. |
| `square` | Discreet card: current conditions and one line per forecast day. Max width 220px. |
| `banner` | Full-width strip with current conditions and the daily forecast cards. |
| `banner-courbe` | Same as `banner`, with the interactive hourly chart below. |
| `ticker` | Full-width auto-scrolling strip with current conditions and each day's forecast. |

## Data Source
Forecasts come from the **FROGCAST API**, through the proxy `https://frogcast-widget.onrender.com/forecast`.

Each request sends the coordinates, the widget token, the requested fields and the period actually displayed (`start` and `end` in ISO 8601 UTC, plus `days`): from 1 hour before the visitor's local midnight to the end of the last displayed day. The proxy turns `end` into the API's `horizon` (in minutes, 6 days at most).

Fields used (hourly):

| Field | Used for |
|---|---|
| `t2m` | Temperature (current, min / max, hourly) |
| `rh2m` | Humidity, apparent temperature |
| `10m_wind_speed`, `10m_wind_direction`, `10m_gust` | Wind, gusts, wind arrows |
| `mtpa` | Precipitation accumulation (daily totals) |
| `mtpr`, `mtsr` | Precipitation and snow rates (hourly values, icons) |
| `ghi` | Day / night detection for icons |
| `lcc`, `mcc`, `hcc` | Effective cloud cover (icons and condition label) |
| `storm_idx` | Thunderstorm icons |

How values are derived:
- **Days** are the visitor's local days (local midnight to local midnight), for both the daily and the hourly views.
- **Daily precipitation** is the sum of the hour-to-hour increments of `mtpa` within that day.
- **Effective cloud cover**: `ECC = 1 - (1 - LCC) × (1 - 0.6 × MCC) × (1 - 0.25 × HCC)`. It weighs low and medium clouds more than high ones, so thin high cirrus doesn't show as "mostly cloudy". Set `USE_ECC` to `false` in `loadForecast()` to use the raw `tcc` instead.
- **Condition**: sunny < 10 % cloud cover, partly cloudy ≤ 30 %, mostly cloudy ≤ 80 %, overcast above. Rain above 0.2 mm/h, heavy rain above 5 mm/h, snow above 0.2 mm/h. Thunderstorm levels 1 to 3 from `storm_idx`.
- **Day icons** use the hour closest to noon.
- **Apparent temperature** is computed from temperature, humidity and wind speed.
- **Mean wind direction** is a circular mean (350° and 10° average to N).

Geocoding:
- Fixed location → coordinates: [OpenStreetMap Nominatim](https://nominatim.org/)
- Visitor coordinates → city name: [BigDataCloud](https://www.bigdatacloud.com/) reverse geocoding

Browser cache (`localStorage`, keys prefixed with `frogcast-widget:`):

| Data | Duration |
|---|---|
| Forecasts (per ~1 km area, fields and period) | 30 minutes |
| Fixed location coordinates | 30 days |
| City names (per ~1 km area and language) | 30 days |

The cache is shared by every widget on the same site. If storage is blocked (private browsing, full quota), the widget works without it.

## Proxy (`backend/`)
The widget never calls the Frogcast API directly: `backend/server.js` adds the secret header and forwards the request.

```bash
cd backend
npm install
npm start          # http://localhost:3000/forecast, health check on /health
```

| Environment variable | Description |
|---|---|
| `STEADYWEB_SECRET` | **Required.** Secret of the Frogcast widget API (the old name `X-SteadyWeb-Secret` still works). Put it in `backend/.env` locally, never in Git. |
| `PORT` | Port to listen on (default `3000`). |

What the proxy does:
- checks the parameters (coordinates, token, fields) and answers `400` if they are invalid;
- rounds the coordinates to ~1 km: the visitor's exact position is never forwarded;
- keeps each answer for 10 minutes and merges identical requests that arrive at the same time;
- never logs the widget token; upstream errors are returned as `502`, timeouts (15 s) as `504`.

## Development
There is no build step and no dependency: edit `WeatherWidget.js` and reload the page.

To test locally, serve the folder over HTTP (geolocation and the API calls don't work from `file://`):

```bash
python3 -m http.server 8000
# then open http://localhost:8000/your-test-page.html
```

Code structure (`WeatherWidget.js`):
- `TRANSLATIONS` — UI strings and condition labels in English and French
- `render()` — the widget's HTML, CSS and icon definitions (all formats)
- `loadForecast()` — geolocation / geocoding, API call, then rendering
- `groupForecastByDay()` / `groupHourlyByDay()` — data grouping by local day
- `renderForecast()`, `renderHourlyDetails()`, `renderHourlyChart()`, `updateCompactViews()` — rendering of each part
- `getWeatherState()`, `getWeatherPrecipitation()`, `getWeatherStorm()`, `getWeatherIcon()` — condition and icon logic

To clear the cache while testing, run this in the browser console:

```js
Object.keys(localStorage).filter(k => k.startsWith("frogcast-widget:")).forEach(k => localStorage.removeItem(k));
```

## Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Widget stays empty or very slow on the first visit | The proxy on Render may be waking up after inactivity. Reload after a few seconds. |
| `Error: HTTP error: …` | The proxy refused the request: check `widget-token`. |
| `Location not found: …` | The `location` value couldn't be geocoded. Use a more precise name, e.g. `"Chambéry, France"`. |
| `Error: User denied Geolocation` or `Geolocation is not supported by this browser.` | The visitor refused the location prompt, or the page isn't served over HTTPS. Set a fixed `location` to avoid the prompt. |
| Logo not displayed, or text in Arial | The logo (`frogcast.webp`) and the font (`fonts/`) are loaded from the folder of `WeatherWidget.js`: keep them together on your server. |
| Forecast doesn't update after a change on the API side | The browser keeps forecasts for 30 minutes. Clear the cache (see Development). |
| Wrong units | Check the attribute values: only the values listed in Configuration are recognized. |

## Contributing
<!-- TODO: branch / pull request workflow -->

## License
Free to use, host, integrate and modify, including on commercial websites, under the [FROGCAST Weather Widget License](LICENSE): the forecast data is governed by the [FROGCAST Terms of Service](https://frogcast.com), a valid widget token is required, and the "Powered by FROGCAST API" mention must stay visible.

The Montserrat font is distributed under the SIL Open Font License 1.1 (`frontend/fonts/OFL.txt`).

## Credits
- Forecast data: [FROGCAST](https://frogcast.com), Quos Group
- Geocoding: [OpenStreetMap Nominatim](https://nominatim.org/) — data © OpenStreetMap contributors, ODbL
- Reverse geocoding: [BigDataCloud](https://www.bigdatacloud.com/)
- Font: [Montserrat](https://github.com/JulietaUla/Montserrat), SIL Open Font License 1.1, hosted with the widget