import { useEffect, useState } from 'react'
import { supabase } from '../utils/supabase'

export default function StatsPage() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('training_sessions').select('duration_min, mood')
      if (!data) return
      const total = data.length
      const minutes = data.reduce((s, r) => s + (r.duration_min || 0), 0)
      const avg = total ? Math.round(minutes / total) : 0
      const moods = data.reduce((acc, r) => {
        if (r.mood) acc[r.mood] = (acc[r.mood] || 0) + 1
        return acc
      }, {})
      setStats({ total, minutes, avg, moods })
    })()
  }, [])

  if (!stats) {
    return <div className="text-center text-stone-500 py-8">Загрузка…</div>
  }

  const cards = [
    ['Тренировок', stats.total],
    ['Минут всего', stats.minutes],
    ['Минут в среднем', stats.avg],
  ]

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
  )
}
