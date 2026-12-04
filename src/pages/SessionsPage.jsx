import * as Tabs from "@radix-ui/react-tabs";
import { useEffect, useState } from "react";

import DailyPlan from "../components/DailyPlan";
import SessionForm from "../components/SessionForm";
import { supabase } from "../utils/supabase";

export default function SessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [exerciseComponents, setExerciseComponents] = useState([]);
  const [lastUsed, setLastUsed] = useState({});
  const [dogId, setDogId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    const [dogRes, exRes, usageRes, compRes, sessRes] = await Promise.all([
      supabase.from("dogs").select("*").limit(1).maybeSingle(),
      supabase.from("exercises").select("*"),
      supabase.from("session_exercises").select("exercise_id, training_sessions(date)"),
      supabase.from("exercise_components").select("*"),
      supabase.from("training_sessions")
        .select("*, session_exercises(rating, exercise_id, exercises(name))")
        .order("id", { ascending: false }),
    ]);

    let dog = dogRes.data;
    if (!dog) {
      const { data } = await supabase.from("dogs").insert({ name: "Маффин" }).select().single();
      dog = data;
    }

    const lu = {};
    for (const row of usageRes.data || []) {
      const d = row.training_sessions?.date;
      if (!d) continue;
      if (!lu[row.exercise_id] || d > lu[row.exercise_id]) lu[row.exercise_id] = d;
    }

    const sorted = [...(exRes.data || [])].sort((a, b) => {
      const da = lu[a.id], db = lu[b.id];
      if (da && db) {
        if (da !== db) return db.localeCompare(da);
        return a.name.localeCompare(b.name, "ru");
      }
      if (da) return -1;
      if (db) return 1;
      return a.name.localeCompare(b.name, "ru");
    });

    setDogId(dog?.id || null);
    setExercises(sorted);
    setExerciseComponents(compRes.data || []);
    setLastUsed(lu);
    setSessions(sessRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    // См. комментарий в ExercisesPage — setState в load вызывается после await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const deleteSession = async (id) => {
    if (!window.confirm("Удалить эту тренировку?")) return;
    const { error } = await supabase.from("training_sessions").delete().eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }
    load();
  };

  if (loading) return <div className="text-center text-stone-500 py-8">Загрузка…</div>;

  const byDate = {};
  for (const s of sessions) (byDate[s.date] ||= []).push(s);
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="text-lg font-semibold text-stone-800">Тренировки</h1>
        <button
          onClick={() => setEditing("new")}
          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-3 py-1.5 transition"
        >
          + Новая тренировка
        </button>
      </div>

      {editing && (
        <SessionForm
          dogId={dogId}
          exercises={exercises}
          exerciseComponents={exerciseComponents}
          lastUsedMap={lastUsed}
          session={editing === "new" ? null : editing}
          onSaved={() => {
            setEditing(null);
            setLoading(true);
            load();
          }}
          onCancel={() => setEditing(null)}
          onExerciseAdded={(ex) => setExercises(prev => [ex, ...prev])}
        />
      )}

      <DailyPlan exercises={exercises} />

      {dates.length === 0 && !editing && (
        <p className="text-sm text-stone-500">
          Пока нет ни одной тренировки. Добавьте первую — 🐾
        </p>
      )}

      {dates.length > 0 && (
        <Tabs.Root defaultValue={dates[0]} className="w-full">
          <Tabs.List className="flex gap-1 overflow-x-auto border-b border-stone-200 pb-1 mb-3">
            {dates.map(d => (
              <Tabs.Trigger
                key={d} value={d}
                className="shrink-0 rounded-lg px-3 py-1.5 text-sm text-stone-600 transition
                           data-[state=active]:bg-indigo-50 data-[state=active]:text-indigo-700
                           data-[state=active]:font-medium hover:bg-stone-100"
              >
                {new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {dates.map(d => (
            <Tabs.Content key={d} value={d} className="outline-none">
              <ul className="space-y-3">
                {byDate[d].map(s => (
                  <li key={s.id} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-stone-800">
                        {new Date(s.date).toLocaleDateString("ru-RU")}
                      </span>
                      <span className="text-sm text-stone-500">
                        · {s.duration_min} мин · {s.mood || "—"}
                      </span>
                      {s.location && (
                        <span className="rounded-full bg-stone-100 text-stone-600 text-xs px-2 py-0.5">
                          {s.location === "дома" ? "🏠 дома" : "🌳 улица"}
                        </span>
                      )}
                    </div>

                    {s.notes && (
                      <p className="mt-2 text-sm text-stone-700 whitespace-pre-wrap">{s.notes}</p>
                    )}

                    {s.session_exercises?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.session_exercises.map((se, i) => (
                          <span key={i} className="rounded-full bg-indigo-50 text-indigo-700 text-xs px-2 py-0.5">
                            {se.exercises?.name || "—"} · {se.rating ?? "—"}/5
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {s.has_video && (
                        <span className="rounded-full bg-amber-50 text-amber-700 text-xs px-2 py-0.5">
                          🎥 Снято для куратора
                        </span>
                      )}
                      <div className="ml-auto flex gap-1">
                        <button
                          onClick={() => setEditing(s)}
                          className="rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 hover:bg-stone-100 transition"
                        >
                          Изменить
                        </button>
                        <button
                          onClick={() => deleteSession(s.id)}
                          className="rounded-lg text-xs text-red-600 hover:text-red-800 px-2 py-1 hover:bg-red-50 transition"
                        >
                          Удалить
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
    </div>
  );
}
