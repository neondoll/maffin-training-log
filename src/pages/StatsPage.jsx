import { useEffect, useState } from "react";

import { supabase } from "../utils/supabase";

const DAYS = 30;

export default function StatsPage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("training_sessions")
        .select("date, duration_min, mood");
      if (!data) return;

      const total = data.length;
      const minutes = data.reduce((s, r) => s + (r.duration_min || 0), 0);
      const avg = total ? Math.round(minutes / total) : 0;
      const moods = data.reduce((acc, r) => {
        if (r.mood) acc[r.mood] = (acc[r.mood] || 0) + 1;
        return acc;
      }, {});

      // Сумма минут по дням
      const byDay = {};
      for (const r of data) {
        if (!r.date) continue;
        byDay[r.date] = (byDay[r.date] || 0) + (r.duration_min || 0);
      }

      // Последние DAYS дней, включая пустые
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const days = [];
      for (let i = DAYS - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        days.push({ date: key, minutes: byDay[key] || 0 });
      }

      setStats({ total, minutes, avg, moods, days });
    })();
  }, []);

  if (!stats) return <div className="text-center text-stone-500 py-8">Загрузка…</div>;

  const cards = [
    ["Тренировок", stats.total],
    ["Минут всего", stats.minutes],
    ["Минут в среднем", stats.avg],
  ];

  const maxMinutes = Math.max(1, ...stats.days.map(d => d.minutes));
  const activeDays = stats.days.filter(d => d.minutes > 0).length;
  const totalLast30 = stats.days.reduce((s, d) => s + d.minutes, 0);

  return (
    <div>
      <h1 className="text-lg font-semibold text-stone-800 mb-4">Статистика</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {cards.map(([label, value]) => (
          <div key={label} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 text-center">
            <div className="text-2xl font-bold text-stone-800">{value}</div>
            <div className="text-xs text-stone-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      <h2 className="text-base font-semibold text-stone-800 mb-2">Тренировки за 30 дней</h2>
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 mb-6">
        <div className="flex items-end gap-[2px] h-24">
          {stats.days.map(d => {
            const h = d.minutes ? Math.max(6, Math.round((d.minutes / maxMinutes) * 100)) : 2;
            const label = new Date(d.date + "T00:00:00").toLocaleDateString("ru-RU", {
              day: "numeric", month: "short",
            });
            return (
              <div
                key={d.date}
                className={`flex-1 rounded-t transition ${
                  d.minutes ? "bg-indigo-500" : "bg-stone-100"
                }`}
                style={{ height: `${h}%` }}
                title={d.minutes ? `${label}: ${d.minutes} мин` : `${label}: без тренировки`}
              />
            );
          })}
        </div>
        <div className="text-xs text-stone-500 mt-2 text-center">
          {activeDays} из 30 дней · {totalLast30} мин за месяц
        </div>
      </div>

      <h2 className="text-base font-semibold text-stone-800 mb-2">Настроение</h2>
      {Object.keys(stats.moods).length === 0 ? (
        <p className="text-sm text-stone-500">Пока нет данных.</p>
      ) : (
        <ul className="bg-white rounded-2xl border border-stone-200 shadow-sm divide-y divide-stone-100">
          {Object.entries(stats.moods).map(([m, c]) => (
            <li key={m} className="flex justify-between px-4 py-2.5 text-sm">
              <span className="text-stone-700">{m}</span>
              <span className="text-stone-500">{c}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
