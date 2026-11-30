import { NavLink } from 'react-router-dom'

import { supabase } from '../utils/supabase'

const navCls = ({ isActive }) =>
  `px-3 py-1.5 rounded-lg text-sm transition ${
    isActive
      ? 'bg-indigo-50 text-indigo-700 font-medium'
      : 'text-stone-600 hover:bg-stone-100'
  }`

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center gap-2 px-4 py-2.5">
          <div className="font-semibold text-stone-800 whitespace-nowrap">🐶 Дневник Маффин</div>
          <nav className="flex gap-1 ml-2">
            <NavLink to="/sessions" className={navCls}>Тренировки</NavLink>
            <NavLink to="/exercises" className={navCls}>Упражнения</NavLink>
            <NavLink to="/stats" className={navCls}>Статистика</NavLink>
          </nav>
          <button
            onClick={() => supabase.auth.signOut()}
            className="ml-auto text-sm text-stone-500 hover:text-stone-800 transition"
          >
            Выйти
          </button>
        </div>
      </header>
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-4">
        {children}
      </main>
    </div>
  )
}