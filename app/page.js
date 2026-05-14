'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'

export default function Home() {
  const router = useRouter()
  const [mode, setMode] = useState('landing') // landing | login | register
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) router.push('/dashboard')
      else setChecking(false)
    })
  }, [])

  async function handleRegister() {
    if (!name || !email || !password) { setError('Please fill in all fields'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return }
    setLoading(true); setError('')
    const { data, error: authError } = await supabase.auth.signUp({
      email, password,
      options: { data: { name } }
    })
    if (authError) { setError(authError.message); setLoading(false); return }
    if (data.user) {
      await supabase.from('profiles').insert({
        id: data.user.id, name, email, points: 0, days_completed: 0
      })
      router.push('/dashboard')
    }
    setLoading(false)
  }

  async function handleLogin() {
    if (!email || !password) { setError('Please fill in all fields'); return }
    setLoading(true); setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) { setError('Incorrect email or password'); setLoading(false); return }
    router.push('/dashboard')
    setLoading(false)
  }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f7f4]">
      <div className="w-6 h-6 border-2 border-[#7F77DD] border-t-transparent rounded-full animate-spin"></div>
    </div>
  )

  if (mode === 'landing') return (
    <div className="min-h-screen bg-[#f8f7f4] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 justify-center mb-8">
          <div className="w-3 h-3 rounded-full bg-[#7F77DD]"></div>
          <span className="text-xl font-medium text-gray-900">Fanka 28</span>
        </div>
        <div className="text-center mb-8">
          <h1 className="text-3xl font-medium text-gray-900 mb-3 leading-tight">
            Walk. Sculpt.<br />Actually Finish.
          </h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            28 days · low impact · at home<br />
            Complete all 28 days and win a <span className="font-medium text-[#534AB7]">$500 gift bundle</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-8">
          {[['1,204', 'women joined'], ['28', 'days · 3×/week'], ['$500', 'gift bundle']].map(([val, lbl]) => (
            <div key={lbl} className="bg-white rounded-xl border border-gray-100 p-3 text-center">
              <div className="text-lg font-medium text-[#7F77DD]">{val}</div>
              <div className="text-xs text-gray-400 mt-0.5">{lbl}</div>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-6">
          <div className="text-sm font-medium text-gray-900 mb-3">What you'll get</div>
          {[
            ['🎯', 'Daily 15–20 min walk + sculpt workouts'],
            ['👯', 'Community of women doing it with you'],
            ['⭐', 'Points for every check-in and photo'],
            ['💛', 'Miss a day? No problem — just keep going'],
            ['🎁', 'Complete all 28 days → $500 gift bundle'],
          ].map(([icon, text]) => (
            <div key={text} className="flex items-start gap-3 py-1.5">
              <span className="text-base leading-5">{icon}</span>
              <span className="text-sm text-gray-500 leading-5">{text}</span>
            </div>
          ))}
        </div>
        <button
          onClick={() => setMode('register')}
          className="w-full bg-[#7F77DD] text-white rounded-xl py-3 text-sm font-medium mb-3 hover:bg-[#534AB7] transition-colors"
        >
          Join the challenge — it's free
        </button>
        <button
          onClick={() => setMode('login')}
          className="w-full bg-white border border-gray-200 rounded-xl py-3 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
        >
          Already joined? Sign in
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#f8f7f4] flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <button onClick={() => { setMode('landing'); setError('') }} className="flex items-center gap-1 text-sm text-gray-400 mb-6 hover:text-gray-600">
          ← Back
        </button>
        <div className="flex items-center gap-2 mb-6">
          <div className="w-2.5 h-2.5 rounded-full bg-[#7F77DD]"></div>
          <span className="text-base font-medium text-gray-900">Fanka 28</span>
        </div>
        <h2 className="text-2xl font-medium text-gray-900 mb-1">
          {mode === 'register' ? 'Join the challenge' : 'Welcome back'}
        </h2>
        <p className="text-sm text-gray-400 mb-6">
          {mode === 'register' ? 'Create your free account' : 'Sign in to continue your challenge'}
        </p>
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-4">
            {error}
          </div>
        )}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
          {mode === 'register' && (
            <div className="mb-4">
              <label className="block text-xs text-gray-400 mb-1.5">Your name</label>
              <input
                type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="Sarah"
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:border-[#7F77DD]"
              />
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs text-gray-400 mb-1.5">Email</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="sarah@email.com"
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:border-[#7F77DD]"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Password</label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Min. 6 characters' : 'Your password'}
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:border-[#7F77DD]"
              onKeyDown={e => e.key === 'Enter' && (mode === 'register' ? handleRegister() : handleLogin())}
            />
          </div>
        </div>
        <button
          onClick={mode === 'register' ? handleRegister : handleLogin}
          disabled={loading}
          className="w-full bg-[#7F77DD] text-white rounded-xl py-3 text-sm font-medium mb-3 hover:bg-[#534AB7] transition-colors disabled:opacity-60"
        >
          {loading ? 'Loading...' : mode === 'register' ? 'Create my account' : 'Sign in'}
        </button>
        <p className="text-center text-sm text-gray-400">
          {mode === 'register' ? 'Already have an account? ' : 'New here? '}
          <button
            onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError('') }}
            className="text-[#7F77DD] underline"
          >
            {mode === 'register' ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </div>
  )
}
