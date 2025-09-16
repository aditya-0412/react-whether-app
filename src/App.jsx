import { useState, useRef, useEffect } from "react";

const API_BASE = "https://api.openweathermap.org/data/2.5";
const API_KEY = import.meta.env.VITE_WHETHER_API || "";

export default function App() {
  const [city, setCity] = useState("");
  const [data, setData] = useState({ current: null, forecast: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const nearestToNoon = (items) => {
    const targetMinutes = 12 * 60;
    let best = items[0];
    let bestDiff = Infinity;
    items.forEach((it) => {
      const timePart = (it.dt_txt || "").split(" ")[1] || "00:00:00";
      const [h, m] = timePart.split(":").map(Number);
      const minutes = h * 60 + m;
      const diff = Math.abs(minutes - targetMinutes);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = it;
      }
    });
    return best;
  };

  const processForecast = (list = []) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const grouped = {};
    list.forEach((item) => {
      const date = (item.dt_txt || "").split(" ")[0];
      if (!date || date === todayStr) return;
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push(item);
    });

    return Object.keys(grouped)
      .sort()
      .slice(0, 5)
      .map((date) => {
        const items = grouped[date];
        const midday = nearestToNoon(items);
        const temps = items
          .map((i) => i.main?.temp)
          .filter((t) => typeof t === "number");
        return {
          date,
          minTemp: Math.round(Math.min(...temps)),
          maxTemp: Math.round(Math.max(...temps)),
          icon: midday?.weather?.[0]?.icon,
          description: midday?.weather?.[0]?.description || "",
        };
      });
  };

  const fetchWeather = async (q) => {
    if (!q.trim()) return;
    if (!API_KEY || API_KEY === "KEY") {
      setError("API key missing. Please add your OpenWeatherMap API key.");
      return;
    }
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setLoading(true);
    setError(null);

    try {
      const [currentRes, forecastRes] = await Promise.all([
        fetch(
          `${API_BASE}/weather?q=${encodeURIComponent(
            q
          )}&units=metric&appid=${API_KEY}`,
          { signal }
        ),
        fetch(
          `${API_BASE}/forecast?q=${encodeURIComponent(
            q
          )}&units=metric&appid=${API_KEY}`,
          { signal }
        ),
      ]);

      if (!currentRes.ok) throw new Error("City not found");
      if (!forecastRes.ok) throw new Error("Forecast fetch failed");

      const [currentJson, forecastJson] = await Promise.all([
        currentRes.json(),
        forecastRes.json(),
      ]);

      setData({
        current: currentJson,
        forecast: processForecast(forecastJson.list),
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Failed to fetch weather");
        setData({ current: null, forecast: [] });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const formatDate = (d) => {
    try {
      return new Date(d + "T00:00:00").toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    } catch {
      return d;
    }
  };

  const getWeatherBg = () => {
    if (!data.current?.weather?.[0])
      return "from-slate-900 via-blue-900 to-slate-900";
    const condition = data.current.weather[0].main.toLowerCase();
    switch (condition) {
      case "clear":
        return "from-blue-400 via-blue-600 to-blue-800";
      case "clouds":
        return "from-gray-400 via-gray-600 to-gray-800";
      case "rain":
        return "from-gray-700 via-blue-800 to-gray-900";
      case "snow":
        return "from-blue-200 via-blue-400 to-blue-600";
      case "thunderstorm":
        return "from-gray-800 via-purple-900 to-black";
      default:
        return "from-slate-900 via-blue-900 to-slate-900";
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col bg-gradient-to-br ${getWeatherBg()} text-white relative overflow-hidden`}
    >
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/10 rounded-full blur-3xl animate-pulse"></div>
        <div
          className="absolute -bottom-40 -left-40 w-96 h-96 bg-white/5 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "2s" }}
        ></div>
      </div>

      {/* Header */}
      <header className="relative z-10 p-6 pb-0">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <h1 className="text-2xl font-bold bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full">
            ⛅ Weather Pro
          </h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchWeather(city);
            }}
            className="flex gap-2 w-full sm:w-auto max-w-sm"
          >
            <input
              type="search"
              placeholder="Search city..."
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={loading}
              className="flex-1 px-4 py-3 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 placeholder-white/70 text-white focus:outline-none focus:ring-2 focus:ring-white/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !city.trim()}
              className="px-6 py-3 rounded-full bg-white/30 backdrop-blur-sm font-semibold hover:bg-white/40 disabled:opacity-50 transition-all"
            >
              {loading ? "..." : "🔍"}
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 p-6 pt-4 overflow-auto">
        <div className="max-w-4xl mx-auto h-full">
          {error ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center p-8 bg-red-500/20 backdrop-blur-sm rounded-2xl border border-red-300/30">
                <div className="text-6xl mb-4">❌</div>
                <p className="text-xl font-semibold">{error}</p>
              </div>
            </div>
          ) : data.current ? (
            <div className="h-full flex flex-col gap-6">
              {/* Current Weather - Compact */}
              <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {data.current.weather?.[0]?.icon && (
                      <img
                        src={`https://openweathermap.org/img/wn/${data.current.weather[0].icon}@4x.png`}
                        alt={data.current.weather[0].description}
                        className="w-20 h-20"
                      />
                    )}
                    <div>
                      <h2 className="text-2xl font-bold">
                        {data.current.name}
                        {data.current.sys?.country && (
                          <span className="text-white/70 font-normal text-lg">
                            , {data.current.sys.country}
                          </span>
                        )}
                      </h2>
                      <p className="text-white/80 capitalize text-lg">
                        {data.current.weather?.[0]?.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-6xl font-thin">
                      {Math.round(data.current.main.temp)}°
                    </div>
                    <div className="text-white/70">
                      Feels like {Math.round(data.current.main.feels_like)}°
                    </div>
                  </div>
                </div>

                {/* Weather Details - Compact Grid */}
                <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/20">
                  <div className="text-center">
                    <div className="text-2xl">💧</div>
                    <div className="text-sm text-white/70">Humidity</div>
                    <div className="font-semibold">
                      {data.current.main.humidity}%
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl">💨</div>
                    <div className="text-sm text-white/70">Wind</div>
                    <div className="font-semibold">
                      {data.current.wind?.speed ?? "—"} m/s
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl">🌡️</div>
                    <div className="text-sm text-white/70">Pressure</div>
                    <div className="font-semibold">
                      {data.current.main.pressure} hPa
                    </div>
                  </div>
                </div>
              </div>

              {/* 5-Day Forecast - Horizontal Scroll */}
              <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/20 flex-1 min-h-0">
                <h3 className="text-xl font-bold mb-4">5-Day Forecast</h3>
                <div className="flex gap-4 overflow-x-auto pb-2 h-full">
                  {data.forecast.map((item) => (
                    <div
                      key={item.date}
                      className="flex-none w-32 bg-white/10 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/20 hover:bg-white/20 transition-all"
                    >
                      <div className="text-sm font-medium text-white/80 mb-2">
                        {formatDate(item.date)}
                      </div>
                      {item.icon ? (
                        <img
                          src={`https://openweathermap.org/img/wn/${item.icon}@2x.png`}
                          alt={item.description}
                          className="w-16 h-16 mx-auto"
                        />
                      ) : (
                        <div className="w-16 h-16 mx-auto bg-white/20 rounded-full flex items-center justify-center text-2xl">
                          ❓
                        </div>
                      )}
                      <div className="flex justify-center gap-2 text-sm mt-2">
                        <span className="font-bold">{item.maxTemp}°</span>
                        <span className="text-white/60">{item.minTemp}°</span>
                      </div>
                      <div className="text-xs text-white/70 capitalize mt-1 leading-tight">
                        {item.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-md">
                <div className="text-8xl mb-6">🌤️</div>
                <h2 className="text-3xl font-bold mb-4">
                  Welcome to Weather Pro
                </h2>
                <p className="text-white/80 text-lg leading-relaxed">
                  Enter a city name to discover current weather conditions and a
                  detailed 5-day forecast.
                </p>
                <div className="mt-8 p-4 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20">
                  <p className="text-sm text-white/70">
                    Try: London, Tokyo, New York, or your hometown
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center p-4 text-white/50 text-sm">
        Powered by OpenWeatherMap • Weather Pro
      </footer>
    </div>
  );
}
