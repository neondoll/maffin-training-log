import { useState } from "react";

import { supabase } from "../utils/supabase";

const MOODS = ["отлично", "хорошо", "средне", "плохо"];
const inputCls =
  "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const checkCls = "w-4 h-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500";

const daysSince = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((now - d) / (24 * 60 * 60 * 1000));
};

export default function SessionForm({
                                      dogId, exercises, session, exerciseComponents = [], lastUsedMap = {},
                                      onSaved, onCancel, onExerciseAdded,
                                    }) {
  const isEdit = Boolean(session);
  const [date, setDate] = useState(session?.date ?? new Date().toISOString().slice(0, 10));
  const [duration, setDuration] = useState(session?.duration_min ?? 15);
  const [mood, setMood] = useState(session?.mood ?? "хорошо");
  const [notes, setNotes] = useState(session?.notes ?? "");
  const [hasVideo, setHasVideo] = useState(session?.has_video ?? false);
  const [picked, setPicked] = useState(() => {
    const init = {};
    session?.session_exercises?.forEach(se => {
      init[se.exercise_id] = se.rating ?? 3;
    });
    return init;
  });
  const [newExName, setNewExName] = useState("");
  const [addingEx, setAddingEx] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [location, setLocation] = useState(session?.location ?? "");

  const componentsByParent = {};
  for (const c of exerciseComponents) {
    if (!componentsByParent[c.parent_exercise_id]) componentsByParent[c.parent_exercise_id] = [];
    componentsByParent[c.parent_exercise_id].push(c.child_exercise_id);
  }

  const toggle = (id) => setPicked(p => {
    const c = { ...p };
    if (id in c) {
      delete c[id];
      for (const childId of componentsByParent[id] || []) delete c[childId];
    }
    else {
      c[id] = 3;
      for (const childId of componentsByParent[id] || []) {
        if (!(childId in c)) c[childId] = 3;
      }
    }
    return c;
  });
  const setRating = (id, val) => setPicked(p => ({ ...p, [id]: val }));

  const addExercise = async () => {
    const trimmed = newExName.trim();
    if (!trimmed) return;
    setAddingEx(true);
    const { data, error } = await supabase
      .from("exercises").insert({ name: trimmed }).select().single();
    setAddingEx(false);
    if (error) {
      setError(error.message);
      return;
    }
    setNewExName("");
    setPicked(p => ({ ...p, [data.id]: 3 }));
    onExerciseAdded?.(data);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!isEdit && !dogId) {
      setError("Нет профиля собаки");
      return;
    }
    setSaving(true);
    setError(null);

    const payload = { date, duration_min: duration, mood, notes, has_video: hasVideo, location: location || null };
    let sessionId;

    if (isEdit) {
      const { error: uErr } = await supabase
        .from("training_sessions").update(payload).eq("id", session.id);
      if (uErr) {
        setError(uErr.message);
        setSaving(false);
        return;
      }
      sessionId = session.id;
      const { error: dErr } = await supabase
        .from("session_exercises").delete().eq("session_id", sessionId);
      if (dErr) {
        setError(dErr.message);
        setSaving(false);
        return;
      }
    }
    else {
      const { data, error: iErr } = await supabase
        .from("training_sessions").insert({ ...payload, dog_id: dogId }).select().single();
      if (iErr) {
        setError(iErr.message);
        setSaving(false);
        return;
      }
      sessionId = data.id;
    }

    const rows = Object.entries(picked).map(([exId, rating]) => ({
      session_id: sessionId, exercise_id: Number(exId), rating,
    }));
    if (rows.length) {
      const { error: seErr } = await supabase.from("session_exercises").insert(rows);
      if (seErr) {
        setError(seErr.message);
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    onSaved();
  };

  const visibleExercises = exercises.filter(ex => !ex.is_hidden);

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 space-y-4 mb-4">
      <h2 className="text-base font-semibold text-stone-800">
        {isEdit ? "Редактировать тренировку" : "Новая тренировка"}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block">
          <span className="block text-xs text-stone-500 mb-1">Дата</span>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} required className={inputCls} />
        </label>
        <label className="block">
          <span className="block text-xs text-stone-500 mb-1">Минуты</span>
          <input
            type="number" min="1" value={duration}
            onChange={e => setDuration(Number(e.target.value))} required className={inputCls}
          />
        </label>
        <label className="block">
          <span className="block text-xs text-stone-500 mb-1">Как прошло занятие</span>
          <select value={mood} onChange={e => setMood(e.target.value)} className={inputCls}>
            {MOODS.map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-stone-500 mb-1">Где</span>
          <select value={location} onChange={e => setLocation(e.target.value)} className={inputCls}>
            <option value="">— не указано</option>
            <option value="дома">🏠 дома</option>
            <option value="улица">🌳 улица</option>
          </select>
        </label>
      </div>

      <label className="block">
        <span className="block text-xs text-stone-500 mb-1">Заметки</span>
        <textarea
          rows={3} value={notes} onChange={e => setNotes(e.target.value)}
          placeholder="Что получилось, что нет…" className={inputCls}
        />
      </label>

      <label className="flex items-center gap-2 text-sm text-stone-700 select-none cursor-pointer">
        <input
          type="checkbox" checked={hasVideo}
          onChange={e => setHasVideo(e.target.checked)} className={checkCls}
        />
        🎥 Снято на видео для куратора
      </label>

      <fieldset className="border border-stone-200 rounded-xl p-3">
        <legend className="px-1 text-xs text-stone-500">Упражнения</legend>

        {visibleExercises.length === 0 && (
          <p className="text-sm text-stone-500 mb-2">
            Нет активных упражнений — добавьте ниже или включите скрытые на странице «Упражнения».
          </p>
        )}

        <div className="space-y-1">
          {visibleExercises.map(ex => {
            const days = daysSince(lastUsedMap[ex.id]);
            const stale = days === null || days >= 60;
            const aging = !stale && days >= 21;
            return (
              <div key={ex.id} className="flex items-center justify-between gap-2 py-1">
                <label className="flex items-center gap-2 flex-wrap min-w-0 text-sm text-stone-700 cursor-pointer">
                  <input
                    type="checkbox" checked={ex.id in picked}
                    onChange={() => toggle(ex.id)} className={checkCls}
                  />
                  {ex.name}
                  {componentsByParent[ex.id]?.length > 0 && (
                    <span className="text-xs text-stone-400">(комплекс)</span>
                  )}
                  {stale && <span className="text-xs text-rose-500 ml-1">давно</span>}
                  {aging && <span className="text-xs text-amber-600 ml-1">пора</span>}
                </label>
                {ex.id in picked && (
                  <select
                    value={picked[ex.id]}
                    onChange={e => setRating(ex.id, Number(e.target.value))}
                    className="rounded-md border border-stone-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}/5</option>)}
                  </select>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 mt-3 pt-3 border-t border-stone-100">
          <input
            type="text"
            value={newExName}
            onChange={e => setNewExName(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") {
                e.preventDefault();
                addExercise();
              }
            }}
            placeholder="Новое упражнение…"
            className="w-full min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={addExercise}
            disabled={addingEx || !newExName.trim()}
            className="w-full sm:w-auto rounded-lg bg-stone-200 hover:bg-stone-300 disabled:opacity-50 text-stone-700 text-sm font-medium px-3 py-1.5 transition"
          >
            {addingEx ? "…" : "+ Добавить"}
          </button>
        </div>
      </fieldset>

      {error && <div className="text-sm text-red-600">{error}</div>}

      <div className="flex gap-2 pt-1">
        <button
          type="submit" disabled={saving}
          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 transition"
        >
          {saving ? "Сохраняем…" : (isEdit ? "Сохранить изменения" : "Сохранить")}
        </button>
        {onCancel && (
          <button
            type="button" onClick={onCancel}
            className="rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 text-sm font-medium px-4 py-2 transition"
          >
            Отмена
          </button>
        )}
      </div>
    </form>
  );
}
