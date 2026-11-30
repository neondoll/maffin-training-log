import { useEffect, useState } from "react";

import { supabase } from "../utils/supabase";

const inputCls =
  "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const checkCls = "w-4 h-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500";

const AGING_DAYS = 21;
const STALE_DAYS = 60;

const daysAgo = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((now - d) / (24 * 60 * 60 * 1000));
};

const formatDays = (days) => {
  if (days === null) return "не тренировалось";
  if (days === 0) return "сегодня";
  if (days === 1) return "вчера";
  if (days < 7) return `${days} дн. назад`;
  if (days < 30) return `${Math.floor(days / 7)} нед. назад`;
  if (days < 365) return `${Math.floor(days / 30)} мес. назад`;
  return `${Math.floor(days / 365)} г. назад`;
};

const statusOf = (days) => {
  if (days === null || days >= STALE_DAYS) return "stale";
  if (days >= AGING_DAYS) return "aging";
  return "fresh";
};

const STATUS_CHIP = {
  fresh: "bg-emerald-50 text-emerald-700",
  aging: "bg-amber-50 text-amber-700",
  stale: "bg-rose-50 text-rose-700",
};

export default function ExercisesPage() {
  const [exercises, setExercises] = useState([]);
  const [lastUsed, setLastUsed] = useState({});     // { exerciseId: 'YYYY-MM-DD' }
  const [components, setComponents] = useState([]); // [{ parent_exercise_id, child_exercise_id }]
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [componentIds, setComponentIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");     // all | active | hidden | stale
  const [sortBy, setSortBy] = useState("lastUsed"); // lastUsed | name

  const load = async () => {
    const [{ data: ex }, { data: comp }, { data: usage }] = await Promise.all([
      supabase.from("exercises").select("*"),
      supabase.from("exercise_components").select("*"),
      supabase.from("session_exercises").select("exercise_id, training_sessions(date)"),
    ]);

    const lu = {};
    for (const row of usage || []) {
      const d = row.training_sessions?.date;
      if (!d) continue;
      if (!lu[row.exercise_id] || d > lu[row.exercise_id]) lu[row.exercise_id] = d;
    }

    setExercises(ex || []);
    setComponents(comp || []);
    setLastUsed(lu);
    setLoading(false);
  };

  useEffect(() => {
    // Данные загружаются асинхронно внутри load (setState вызывается после await),
    // правило не различает этот случай, поэтому отключаем точечно.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const startNew = () => {
    setEditing("new");
    setName("");
    setDescription("");
    setComponentIds([]);
    setError(null);
  };
  const startEdit = (ex) => {
    setEditing(ex);
    setName(ex.name);
    setDescription(ex.description ?? "");
    setComponentIds(components.filter(c => c.parent_exercise_id === ex.id).map(c => c.child_exercise_id));
    setError(null);
  };
  const cancel = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setComponentIds([]);
    setError(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Название не может быть пустым");
      return;
    }
    setSaving(true);
    setError(null);
    const payload = { name: trimmed, description: description.trim() || null };

    let exerciseId;
    if (editing === "new") {
      const { data, error } = await supabase.from("exercises").insert(payload).select().single();
      if (error) {
        setError(error.message);
        setSaving(false);
        return;
      }
      exerciseId = data.id;
    }
    else {
      const { error } = await supabase.from("exercises").update(payload).eq("id", editing.id);
      if (error) {
        setError(error.message);
        setSaving(false);
        return;
      }
      exerciseId = editing.id;
      await supabase.from("exercise_components").delete().eq("parent_exercise_id", exerciseId);
    }

    const rows = componentIds
      .filter(id => id !== exerciseId)
      .map(id => ({ parent_exercise_id: exerciseId, child_exercise_id: id }));
    if (rows.length) {
      const { error: cErr } = await supabase.from("exercise_components").insert(rows);
      if (cErr) {
        setError(cErr.message);
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    cancel();
    load();
  };

  const toggleHidden = async (ex) => {
    const { error } = await supabase
      .from("exercises").update({ is_hidden: !ex.is_hidden }).eq("id", ex.id);
    if (error) {
      alert(error.message);
      return;
    }
    load();
  };

  const remove = async (ex) => {
    if (!window.confirm(
      `Удалить «${ex.name}»?\n\nУпражнение также исчезнет из всех тренировок, где было отмечено.`,
    )) return;
    const { error } = await supabase.from("exercises").delete().eq("id", ex.id);
    if (error) {
      alert(error.message);
      return;
    }
    load();
  };

  if (loading) return <div className="text-center text-stone-500 py-8">Загрузка…</div>;

  const isStale = (ex) => ["aging", "stale"].includes(statusOf(daysAgo(lastUsed[ex.id])));

  const counts = {
    all: exercises.length,
    active: exercises.filter(e => !e.is_hidden).length,
    hidden: exercises.filter(e => e.is_hidden).length,
    stale: exercises.filter(isStale).length,
  };

  const list = exercises
    .filter(e => {
      if (filter === "active") return !e.is_hidden;
      if (filter === "hidden") return e.is_hidden;
      if (filter === "stale") return isStale(e);
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name, "ru");
      const da = lastUsed[a.id], db = lastUsed[b.id];
      if (da && db) {
        if (da !== db) return db.localeCompare(da);
        return a.name.localeCompare(b.name, "ru");
      }
      if (da) return -1;
      if (db) return 1;
      return a.name.localeCompare(b.name, "ru");
    });

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h1 className="text-lg font-semibold text-stone-800">Упражнения</h1>
        <button
          onClick={startNew}
          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-3 py-1.5 transition"
        >
          + Новое упражнение
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <FilterChip id="all" label="Все" filter={filter} counts={counts} onSelect={setFilter} />
        <FilterChip id="active" label="Активные" filter={filter} counts={counts} onSelect={setFilter} />
        <FilterChip id="stale" label="Пора повторить" filter={filter} counts={counts} onSelect={setFilter} />
        <FilterChip id="hidden" label="Скрытые" filter={filter} counts={counts} onSelect={setFilter} />
        <button
          type="button"
          onClick={() => setSortBy(s => s === "lastUsed" ? "name" : "lastUsed")}
          className="w-full sm:w-auto sm:ml-auto text-left rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 hover:bg-stone-100 transition"
          title="Переключить сортировку"
        >
          Сортировка: {sortBy === "lastUsed" ? "по последней тренировке" : "по алфавиту"}
        </button>
      </div>

      <p className="text-xs text-stone-500 mb-3">
        Порог «застоя»: {AGING_DAYS} дн., «давно»: {STALE_DAYS} дн.
      </p>

      {editing && (
        <form
          onSubmit={submit}
          className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 space-y-3 mb-4"
        >
          <h2 className="text-base font-semibold text-stone-800">
            {editing === "new" ? "Новое упражнение" : "Редактировать упражнение"}
          </h2>

          <label className="block">
            <span className="block text-xs text-stone-500 mb-1">Название</span>
            <input
              type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="Например, «Сидеть»" required className={inputCls}
            />
          </label>

          <label className="block">
            <span className="block text-xs text-stone-500 mb-1">Описание (необязательно)</span>
            <textarea
              rows={2} value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Как выполняется, на что обращать внимание…" className={inputCls}
            />
          </label>

          <fieldset className="border border-stone-200 rounded-xl p-3">
            <legend className="px-1 text-xs text-stone-500">Состоит из (необязательно)</legend>
            <p className="text-xs text-stone-500 mb-2">
              Если это комплекс — отметьте упражнения, которые в него входят.
            </p>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {exercises
                .filter(ex => editing === "new" || ex.id !== editing.id)
                .map(ex => (
                  <label key={ex.id} className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={componentIds.includes(ex.id)}
                      onChange={e => setComponentIds(prev =>
                        e.target.checked ? [...prev, ex.id] : prev.filter(id => id !== ex.id),
                      )}
                      className={checkCls}
                    />
                    {ex.name}
                  </label>
                ))}
            </div>
          </fieldset>

          {error && <div className="text-sm text-red-600">{error}</div>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit" disabled={saving}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 transition"
            >
              {saving ? "Сохраняем…" : (editing === "new" ? "Создать" : "Сохранить")}
            </button>
            <button
              type="button" onClick={cancel}
              className="rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 text-sm font-medium px-4 py-2 transition"
            >
              Отмена
            </button>
          </div>
        </form>
      )}

      {list.length === 0 && !editing && (
        <p className="text-sm text-stone-500">
          {filter === "all" && "Список пуст. Добавьте первое упражнение — например, «Сидеть»."}
          {filter === "active" && "Нет активных упражнений."}
          {filter === "hidden" && "Нет скрытых упражнений."}
          {filter === "stale" && "Все упражнения тренировались недавно — отлично!"}
        </p>
      )}

      {list.length > 0 && (
        <ul className="bg-white rounded-2xl border border-stone-200 shadow-sm divide-y divide-stone-100">
          {list.map(ex => {
            const days = daysAgo(lastUsed[ex.id]);
            const status = statusOf(days);
            const childCount = components.filter(c => c.parent_exercise_id === ex.id).length;

            return (
              <li
                key={ex.id}
                className={`flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 px-4 py-3 ${
                  ex.is_hidden ? "opacity-60" : ""
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-stone-800 break-words">{ex.name}</span>
                    <span className={`rounded-full text-xs px-2 py-0.5 ${STATUS_CHIP[status]}`}>
                      {formatDays(days)}
                    </span>
                    {childCount > 0 && (
                      <span className="rounded-full bg-indigo-50 text-indigo-700 text-xs px-2 py-0.5">
                        {childCount} в составе
                      </span>
                    )}
                    {ex.is_hidden && (
                      <span className="rounded-full bg-stone-100 text-stone-500 text-xs px-2 py-0.5">
                        скрыто
                      </span>
                    )}
                  </div>
                  {ex.description && (
                    <div className="text-xs text-stone-500 mt-1 whitespace-pre-wrap break-words">
                      {ex.description}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1 mt-2 sm:hidden">
                    <button
                      onClick={() => toggleHidden(ex)}
                      className="rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 bg-stone-50"
                    >
                      {ex.is_hidden ? "Показать" : "Скрыть"}
                    </button>
                    <button
                      onClick={() => startEdit(ex)}
                      className="rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 bg-stone-50"
                    >
                      Изменить
                    </button>
                    <button
                      onClick={() => remove(ex)}
                      className="rounded-lg text-xs text-red-600 hover:text-red-800 px-2 py-1 bg-red-50"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
                <div className="hidden sm:flex gap-1 shrink-0">
                  <button
                    onClick={() => toggleHidden(ex)}
                    className="rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 hover:bg-stone-100 transition"
                  >
                    {ex.is_hidden ? "Показать" : "Скрыть"}
                  </button>
                  <button
                    onClick={() => startEdit(ex)}
                    className="rounded-lg text-xs text-stone-600 hover:text-stone-900 px-2 py-1 hover:bg-stone-100 transition"
                  >
                    Изменить
                  </button>
                  <button
                    onClick={() => remove(ex)}
                    className="rounded-lg text-xs text-red-600 hover:text-red-800 px-2 py-1 hover:bg-red-50 transition"
                  >
                    Удалить
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FilterChip({ id, label, filter, counts, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className={`rounded-full px-3 py-1 text-xs transition ${
        filter === id
          ? "bg-indigo-600 text-white"
          : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
      }`}
    >
      {label} <span className="opacity-70">· {counts[id]}</span>
    </button>
  );
}
