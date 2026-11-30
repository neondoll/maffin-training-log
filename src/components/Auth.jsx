import { useState } from 'react'

import { supabase } from '../utils/supabase'

const inputCls = "px-3 py-2 w-full text-sm rounded-lg border border-stone-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"

export default function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-stone-200 p-6 space-y-4"
      >
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold text-stone-800">🐶 Дневник Маффина</h1>
          <p className="text-sm text-stone-500">Вход для тех, кто тренирует</p>
        </div>
        <input
          type="email" placeholder="Email" value={email}
          onChange={e => setEmail(e.target.value)} required autoComplete="email"
          className={inputCls}
        />
        <input
          type="password" placeholder="Пароль" value={password}
          onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
          className={inputCls}
        />
        {error && <div className="text-sm text-red-600">{error}</div>}
        <button
          type="submit" disabled={loading}
          className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium py-2 transition"
        >
          {loading ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </div>
  )
}
