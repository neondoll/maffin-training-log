import { useEffect, useState } from "react";

import { supabase } from "../utils/supabase";

export default function DailyPlan({ exercises }) {
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const load = async () => {
    const { data } = await supabase
      .from("plan_items")
      .select("*, exercises(name, description)")
      .eq("date", today)
      .order("id");
    setItems(data || []);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const add = async () => {
    if (!selectedId) return;
    setAdding(true);
    const { error } = await supabase.from("plan_items").insert({
      date: today,
      exercise_id: Number(selectedId),
    });
    setAdding(false);
    if (error) {
      alert(error.message);
      return;
    }
    setSelectedId("");
    load();
  };

  const toggleComplete = async (item) => {
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, completed: !i.completed } : i));
    const { error } = await supabase
      .from("plan_items")
      .update({ completed: !item.completed })
      .eq("id", item.id);
    if (error) {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, completed: item.completed } : i));
      alert(error.message);
    }
  };

  const remove = async (id) => {
    const { error } = await supabase.from("plan_items").delete().eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }
    load();
  };

  const usedIds = new Set(items.map(i => i.exercise_id));
  const available = exercises.filter(ex => !ex.is_hidden && !usedIds.has(ex.id));
  const completedCount = items.filter(i => i.completed).length;
  const allDone = items.length > 0 && completedCount === items.length;

  const summary = items.length === 0
    ? "пусто"
    : allDone
      ? "✓ всё готово"
      : `${completedCount} / ${items.length}`;

  const summaryCls = allDone
    ? "text-emerald-600"
    : items.length > 0
      ? "text-indigo-600"
      : "text-stone-400";

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm mb-4 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-stone-50 active:bg-stone-100 transition"
      >
        <span className="text-base font-semibold text-stone-800">📋 План на сегодня</span>
        <span className={`text-xs ${summaryCls}`}>· {summary}</span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`ml-auto w-4 h-4 text-stone-400 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-stone-100">
          {items.length === 0 ? (
            <p className="text-sm text-stone-500 mb-3">
              Список пуст. Выберите упражнение ниже, чтобы составить план.
            </p>
          ) : (
            <ul className="space-y-3 mb-3">
              {items.map(item => (
                <li key={item.id} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleComplete(item)}
                    className="mt-1 w-4 h-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm break-words ${
                        item.completed ? "line-through text-stone-400" : "text-stone-800 font-medium"
                      }`}
                    >
                      {item.exercises?.name || "—"}
                    </div>
                    {item.exercises?.description && (
                      <div className="text-xs text-stone-500 mt-0.5 whitespace-pre-wrap break-words">
                        {item.exercises.description}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => remove(item.id)}
                    className="shrink-0 text-stone-300 hover:text-red-500 px-1 -mt-1 text-xl leading-none transition"
                    title="Убрать из плана"
                    aria-label="Убрать из плана"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedId}
              onChange={e => setSelectedId(e.target.value)}
              className="w-full min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">
                {available.length === 0 ? "Нет доступных упражнений" : "Добавить упражнение…"}
              </option>
              {available.map(ex => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={add}
              disabled={adding || !selectedId}
              className="w-full sm:w-auto rounded-lg bg-stone-200 hover:bg-stone-300 disabled:opacity-50 text-stone-700 text-sm font-medium px-3 py-1.5 transition"
            >
              {adding ? "…" : "+ Добавить"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
