var state = {
  unit: "fahrenheit",
  location: { name: "New York", country: "United States", latitude: 40.7128, longitude: -74.006, timezone: "auto" },
  weather: null
};

var weatherCodes = {
  0: ["Clear sky", "sunny", "SUN"], 1: ["Mainly clear", "sunny", "SUN"], 2: ["Partly cloudy", "cloudy", "CLD"], 3: ["Overcast", "cloudy", "CLD"],
  45: ["Fog", "foggy", "FOG"], 48: ["Rime fog", "foggy", "FOG"], 51: ["Light drizzle", "rainy", "DRZ"], 53: ["Drizzle", "rainy", "DRZ"], 55: ["Heavy drizzle", "rainy", "DRZ"],
  61: ["Light rain", "rainy", "RAN"], 63: ["Rain", "rainy", "RAN"], 65: ["Heavy rain", "rainy", "RAN"], 71: ["Light snow", "snowy", "SNW"], 73: ["Snow", "snowy", "SNW"], 75: ["Heavy snow", "snowy", "SNW"],
  80: ["Rain showers", "rainy", "SHW"], 81: ["Rain showers", "rainy", "SHW"], 82: ["Heavy showers", "rainy", "SHW"], 95: ["Thunderstorm", "stormy", "STR"], 96: ["Thunderstorm hail", "stormy", "STR"], 99: ["Thunderstorm hail", "stormy", "STR"]
};

var demoWeather = {
  current: { temperature_2m: 72, apparent_temperature: 72, relative_humidity_2m: 56, weather_code: 0, wind_speed_10m: 7, surface_pressure: 1014, visibility: 9656, uv_index: 4 },
  hourly: {
    time: Array.from({ length: 24 }, function(_, index) { var date = new Date(); date.setHours(date.getHours() + index, 0, 0, 0); return date.toISOString(); }),
    temperature_2m: [72, 73, 74, 75, 76, 76, 75, 73, 71, 69, 68, 67, 66, 66, 67, 69, 72, 75, 77, 78, 77, 75, 73, 72],
    weather_code: [0, 0, 1, 1, 2, 2, 2, 3, 3, 2, 1, 0, 0, 0, 1, 2, 2, 2, 61, 61, 3, 2, 1, 0],
    precipitation_probability: [4, 5, 6, 8, 10, 12, 14, 10, 8, 6, 5, 4, 4, 5, 8, 12, 16, 22, 40, 44, 30, 20, 12, 8]
  },
  daily: {
    time: Array.from({ length: 7 }, function(_, index) { var date = new Date(); date.setDate(date.getDate() + index); return date.toISOString().slice(0, 10); }),
    weather_code: [0, 2, 61, 3, 1, 0, 2],
    temperature_2m_max: [78, 80, 76, 74, 79, 82, 81],
    temperature_2m_min: [64, 66, 63, 62, 65, 67, 68],
    sunrise: Array.from({ length: 7 }, function(_, index) { var date = new Date(); date.setDate(date.getDate() + index); date.setHours(6, 4, 0, 0); return date.toISOString(); })
  }
};

var elements = {
  form: document.querySelector("#searchForm"), cityInput: document.querySelector("#cityInput"), locationButton: document.querySelector("#locationButton"), unitToggle: document.querySelector("#unitToggle"), unitLabel: document.querySelector("#unitLabel"),
  placeName: document.querySelector("#placeName"), dateText: document.querySelector("#dateText"), conditionText: document.querySelector("#conditionText"), currentTemp: document.querySelector("#currentTemp"), currentUnit: document.querySelector("#currentUnit"),
  feelsLike: document.querySelector("#feelsLike"), windSpeed: document.querySelector("#windSpeed"), humidity: document.querySelector("#humidity"), rainChance: document.querySelector("#rainChance"), uvIndex: document.querySelector("#uvIndex"),
  pressure: document.querySelector("#pressure"), visibility: document.querySelector("#visibility"), sunrise: document.querySelector("#sunrise"), hourlyList: document.querySelector("#hourlyList"), forecastList: document.querySelector("#forecastList"),
  weatherArt: document.querySelector("#weatherArt"), statusPill: document.querySelector("#statusPill"), toast: document.querySelector("#toast")
};

function getWeatherCode(code) { return weatherCodes[code] || ["Mixed conditions", "cloudy", "MIX"]; }
function getUnitParams() { return state.unit === "fahrenheit" ? "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch" : "&temperature_unit=celsius&wind_speed_unit=kmh&precipitation_unit=mm"; }
function tempUnitLabel() { return state.unit === "fahrenheit" ? "deg F" : "deg C"; }
function windUnitLabel() { return state.unit === "fahrenheit" ? "mph" : "km/h"; }
function distanceUnitLabel(meters) { return state.unit === "fahrenheit" ? Math.round(meters / 1609.34) + " mi" : Math.round(meters / 1000) + " km"; }
function formatTemp(value) { return Math.round(value) + " deg"; }
function formatHour(value) { return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(new Date(value)); }
function formatDay(value) { return new Intl.DateTimeFormat([], { weekday: "short" }).format(new Date(value)); }

function setLoading(isLoading) {
  elements.statusPill.textContent = isLoading ? "Updating" : "Live data";
  elements.form.classList.toggle("is-loading", isLoading);
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(function() { elements.toast.classList.remove("show"); }, 3200);
}

async function geocodeCity(city) {
  var params = new URLSearchParams({ name: city, count: "1", language: "en", format: "json" });
  var response = await fetch("https://geocoding-api.open-meteo.com/v1/search?" + params.toString());
  if (!response.ok) throw new Error("City search failed");
  var data = await response.json();
  var result = data.results && data.results[0];
  if (!result) throw new Error("No matching city found");
  return { name: result.name, country: result.country, latitude: result.latitude, longitude: result.longitude, timezone: result.timezone || "auto" };
}

async function fetchWeather(location) {
  var current = ["temperature_2m", "relative_humidity_2m", "apparent_temperature", "weather_code", "wind_speed_10m", "surface_pressure", "visibility", "uv_index"].join(",");
  var hourly = ["temperature_2m", "weather_code", "precipitation_probability"].join(",");
  var daily = ["weather_code", "temperature_2m_max", "temperature_2m_min", "sunrise"].join(",");
  var url = "https://api.open-meteo.com/v1/forecast?latitude=" + location.latitude + "&longitude=" + location.longitude + "&current=" + current + "&hourly=" + hourly + "&daily=" + daily + "&timezone=" + encodeURIComponent(location.timezone || "auto") + "&forecast_days=7" + getUnitParams();
  var response = await fetch(url);
  if (!response.ok) throw new Error("Weather update failed");
  return response.json();
}

async function loadWeather(location) {
  setLoading(true);
  try {
    state.location = location;
    state.weather = await fetchWeather(location);
    renderWeather();
  } catch (error) {
    state.weather = demoWeather;
    elements.statusPill.textContent = "Sample data";
    showToast(error.message + ". Showing sample weather for now.");
    renderWeather();
  } finally {
    setLoading(false);
  }
}

function renderWeather() {
  var location = state.location;
  var weather = state.weather;
  var current = weather.current;
  var code = getWeatherCode(current.weather_code);
  var rainChance = weather.hourly && weather.hourly.precipitation_probability ? weather.hourly.precipitation_probability[0] : 0;
  var sunrise = weather.daily && weather.daily.sunrise ? weather.daily.sunrise[0] : null;

  elements.placeName.textContent = location.name + ", " + location.country;
  elements.dateText.textContent = new Intl.DateTimeFormat([], { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  elements.conditionText.textContent = code[0];
  elements.currentTemp.textContent = Math.round(current.temperature_2m);
  elements.currentUnit.textContent = tempUnitLabel();
  elements.feelsLike.textContent = formatTemp(current.apparent_temperature);
  elements.windSpeed.textContent = Math.round(current.wind_speed_10m) + " " + windUnitLabel();
  elements.humidity.textContent = Math.round(current.relative_humidity_2m) + "%";
  elements.rainChance.textContent = Math.round(rainChance) + "%";
  elements.uvIndex.textContent = Math.round(current.uv_index || 0);
  elements.pressure.textContent = Math.round(current.surface_pressure) + " hPa";
  elements.visibility.textContent = distanceUnitLabel(current.visibility || 10000);
  elements.sunrise.textContent = sunrise ? formatHour(sunrise) : "--";
  elements.unitLabel.textContent = state.unit === "fahrenheit" ? "F" : "C";
  elements.weatherArt.className = "weather-art " + code[1];
  renderHourly(weather.hourly);
  renderForecast(weather.daily);
}

function renderHourly(hourly) {
  var now = new Date();
  var nextHours = hourly.time.map(function(time, index) {
    return { time: time, temp: hourly.temperature_2m[index], code: hourly.weather_code[index] };
  }).filter(function(item) { return new Date(item.time) >= now; }).slice(0, 12);

  elements.hourlyList.innerHTML = nextHours.map(function(item) {
    var code = getWeatherCode(item.code);
    return '<article class="hour-card"><span>' + formatHour(item.time) + '</span><b class="weather-icon ' + code[1] + '">' + code[2] + '</b><strong>' + formatTemp(item.temp) + '</strong></article>';
  }).join("");
}

function renderForecast(daily) {
  elements.forecastList.innerHTML = daily.time.map(function(date, index) {
    var code = getWeatherCode(daily.weather_code[index]);
    var dayName = index === 0 ? "Today" : formatDay(date);
    return '<article class="forecast-day"><div><strong>' + dayName + '</strong><span>' + code[0] + '</span></div><div class="forecast-condition"><b class="weather-icon ' + code[1] + '">' + code[2] + '</b></div><span>' + formatTemp(daily.temperature_2m_max[index]) + ' / ' + formatTemp(daily.temperature_2m_min[index]) + '</span></article>';
  }).join("");
}

async function handleSearch(event) {
  event.preventDefault();
  var query = elements.cityInput.value.trim();
  if (!query) { showToast("Type a city name to search."); return; }
  try {
    setLoading(true);
    var location = await geocodeCity(query);
    await loadWeather(location);
    elements.cityInput.value = "";
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

function handleLocation() {
  if (!navigator.geolocation) { showToast("Location is not available in this browser."); return; }
  setLoading(true);
  navigator.geolocation.getCurrentPosition(
    async function(position) {
      await loadWeather({ name: "Current Location", country: "Nearby", latitude: position.coords.latitude, longitude: position.coords.longitude, timezone: "auto" });
      setLoading(false);
    },
    function() { setLoading(false); showToast("Location permission was not granted."); },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

elements.form.addEventListener("submit", handleSearch);
elements.locationButton.addEventListener("click", handleLocation);
elements.unitToggle.addEventListener("click", function() { state.unit = state.unit === "fahrenheit" ? "celsius" : "fahrenheit"; loadWeather(state.location); });
document.querySelectorAll("[data-city]").forEach(function(button) {
  button.addEventListener("click", function() { elements.cityInput.value = button.dataset.city; elements.form.requestSubmit(); });
});

loadWeather(state.location);