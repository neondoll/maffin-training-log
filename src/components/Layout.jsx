import { NavLink } from 'react-router-dom'

import { supabase } from '../utils/supabase'

const navCls = ({ isActive }) =>
  `shrink-0 px-3 py-1.5 rounded-lg text-sm transition ${
    isActive
      ? 'bg-indigo-50 text-indigo-700 font-medium'
      : 'text-stone-600 hover:bg-stone-100'
  }`

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-3 sm:px-4 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold text-stone-800 truncate">
              🐶 Дневник Маффина
            </div>
            <button
              onClick={() => supabase.auth.signOut()}
              className="shrink-0 text-sm text-stone-500 hover:text-stone-800 transition"
            >
              Выйти
            </button>
          </div>
          <nav className="flex gap-1 mt-1 -mx-1 px-1 overflow-x-auto">
            <NavLink to="/sessions" className={navCls}>Тренировки</NavLink>
            <NavLink to="/exercises" className={navCls}>Упражнения</NavLink>
            <NavLink to="/stats" className={navCls}>Статистика</NavLink>
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-2xl w-full mx-auto px-3 sm:px-4 py-4">
        {children}
      </main>
    </div>
  )
}
