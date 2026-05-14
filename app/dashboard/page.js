'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'

const WORKOUTS = [
  { day: 1, title: 'Walk + Core Activate', duration: '15 min', youtubeId: 'dQw4w9WgXcQ', moves: ['Warm-up walk · 3 min', 'Dead bug · 3×10 each', 'Active walk · 2 min', 'Glute bridge · 3×15', 'Cool-down stretch · 3 min'] },
  { day: 2, title: 'Walk + Glute Sculpt', duration: '15 min', youtubeId: 'dQw4w9WgXcQ', moves: ['Warm-up walk · 3 min', 'Glute bridge · 3×15', 'Active walk · 2 min', 'Donkey kick · 3×12 each', 'Cool-down stretch · 3 min'] },
  { day: 3, title: 'Walk + Full Lower Body', duration: '20 min', youtubeId: 'dQw4w9WgXcQ', moves: ['Warm-up walk · 3 min', 'Sumo squat · 3×15', 'Active walk · 2 min', 'Standing kickback · 3×15', 'Clamshell · 3×12 each', 'Cool-down stretch · 3 min'] },
  { day: 4, title: 'Stretch & Recovery', duration: '10 min', youtubeId: 'dQw4w9WgXcQ', moves: ['Gentle walk · 3 min', 'Cat-cow · 10 reps', '90/90 hip stretch · 30s each', 'Pigeon pose · 30s each', 'Child\'s pose · 1 min'] },
]

const FEELS = ['Amazing', 'Good', 'Okay', 'Tired', 'Sore', 'Proud']

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [checkins, setCheckins] = useState([])
  const [tab, setTab] = useState('today')
  const [showCheckin, setShowCheckin] = useState(false)
  const [feel, setFeel] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [earnedPts, setEarnedPts] = useState(0)
  const [videoWatched, setVideoWatched] = useState(false)
  const [videoPlaying, setVideoPlaying] = useState(false)
  const [timeLeft, setTimeLeft] = useState(null)
  const [comments, setComments] = useState([
    { name: 'Sarah M.', text: 'Day 1 done! That walk warm-up got me sweating. So glad I joined.', time: '5 min ago' },
    { name: 'Jamie L.', text: 'I always quit by week 2. This one feels different — low impact is everything for my knees.', time: '12 min ago' },
  ])
  const [commentText, setCommentText] = useState('')
  const fileRef = useRef()
  const timerRef = useRef()

  const currentDay = profile ? Math.min(profile.days_completed + 1, 28) : 1
  const workout = WORKOUTS.find(w => w.day === ((currentDay - 1) % 4) + 1) || WORKOUTS[0]
  const daysLeft = 28 - (profile?.days_completed || 0)
  const todayCheckedIn = checkins.some(c => {
    const today = new Date().toDateString()
    return new Date(c.created_at).toDateString() === today
  })

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) { router.push('/'); return }
      setUser(session.user)
      loadProfile(session.user.id)
      loadCheckins(session.user.id)
    })
    return () => clearInterval(timerRef.current)
  }, [])

  async function loadProfile(userId) {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
    if (data) setProfile(data)
    else {
      const newProfile = { id: userId, name: 'Friend', email: '', points: 0, days_completed: 0 }
      await supabase.from('profiles').insert(newProfile)
      setProfile(newProfile)
    }
  }

  async function loadCheckins(userId) {
    const { data } = await supabase.from('checkins').select('*').eq('user_id', userId).order('created_at', { ascending: false })
    if (data) setCheckins(data)
  }

  function startVideo() {
    if (videoWatched || videoPlaying) return
    setVideoPlaying(true)
    let secs = 15
    setTimeLeft(secs)
    timerRef.current = setInterval(() => {
      secs -= 1
      setTimeLeft(secs)
      if (secs <= 0) {
        clearInterval(timerRef.current)
        setVideoPlaying(false)
        setVideoWatched(true)
        setTimeout(() => setShowCheckin(true), 600)
      }
    }, 300)
  }

  function handlePhoto(e) {
    const file = e.target.files[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function submitCheckin() {
    if (!feel) return
    setSubmitting(true)
    let photoUrl = null
    if (photoFile) {
      const ext = photoFile.name.split('.').pop()
      const fileName = `${user.id}-${Date.now()}.${ext}`
      const { data: uploadData } = await supabase.storage.from('checkin-photos').upload(fileName, photoFile)
      if (uploadData) {
        const { data: urlData } = supabase.storage.from('checkin-photos').getPublicUrl(fileName)
        photoUrl = urlData.publicUrl
      }
    }
    let pts = 10
    if (videoWatched) pts += 25
    if (photoFile) pts += 15
    await supabase.from('checkins').insert({
      user_id: user.id, day_number: currentDay, feel, photo_url: photoUrl, points_earned: pts
    })
    const newPoints = (profile.points || 0) + pts
    const newDays = (profile.days_completed || 0) + 1
    await supabase.from('profiles').update({ points: newPoints, days_completed: newDays }).eq('id', user.id)
    setProfile(prev => ({ ...prev, points: newPoints, days_completed: newDays }))
    await loadCheckins(user.id)
    setEarnedPts(pts)
    setSubmitting(false)
    setShowCheckin(false)
    setShowSuccess(true)
    setTimeout(() => setShowSuccess(false), 4000)
    setFeel('')
    setPhotoFile(null)
    setPhotoPreview(null)
    setVideoWatched(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/')
  }

  function addComment() {
    if (!commentText.trim()) return
    setComments(prev => [{ name: profile?.name || 'You', text: commentText, time: 'just now' }, ...prev])
    setCommentText('')
  }

  if (!profile) return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f7f4]">
      <div className="w-6 h-6 border-2 border-[#7F77DD] border-t-transparent rounded-full animate-spin"></div>
    </div>
  )

  const streakCount = checkins.reduce((streak, c, i) => {
    if (i === 0) return 1
    const d1 = new Date(checkins[i-1].created_at)
    const d2 = new Date(c.created_at)
    const diff = (d1 - d2) / (1000 * 60 * 60 * 24)
    return diff <= 1.5 ? streak + 1 : streak
  }, checkins.length > 0 ? 1 : 0)

  return (
    <div className="min-h-screen bg-[#f8f7f4]">
      <div className="max-w-lg mx-auto px-4 py-4">

        {/* Nav */}
        <div className="flex items-center justify-between bg-white rounded-2xl border border-gray-100 px-4 py-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#7F77DD]"></div>
            <span className="text-sm font-medium text-gray-900">Fanka 28</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#EEEDFE] px-3 py-1.5 rounded-full">
              <span className="text-xs">⭐</span>
              <span className="text-xs font-medium text-[#3C3489]">{profile.points} pts</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#EEEDFE] flex items-center justify-center text-xs font-medium text-[#3C3489] cursor-pointer" onClick={signOut} title="Sign out">
              {(profile.name || 'U').charAt(0).toUpperCase()}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-4">
          {[['today', 'Today'], ['calendar', 'Calendar'], ['progress', 'Progress']].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex-1 py-2 text-xs rounded-lg transition-all ${tab === id ? 'bg-white text-gray-900 font-medium shadow-sm' : 'text-gray-400'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Success toast */}
        {showSuccess && (
          <div className="bg-[#E1F5EE] border border-[#5DCAA5] rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
            <span className="text-lg">✅</span>
            <div>
              <div className="text-sm font-medium text-[#085041]">Day {currentDay - 1} done!</div>
              <div className="text-xs text-[#0F6E56]">+{earnedPts} points earned · {daysLeft} days to your $500 gift</div>
            </div>
          </div>
        )}

        {/* TODAY TAB */}
        {tab === 'today' && (
          <>
            {/* Days left banner */}
            <div className="bg-[#EEEDFE] border border-[#AFA9EC] rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
              <div className="text-2xl font-medium text-[#3C3489]">{daysLeft}</div>
              <div className="flex-1 text-xs text-[#534AB7] leading-relaxed">
                days away from completing your<br /><strong className="text-[#3C3489]">28-day challenge</strong>
              </div>
              <span className="text-xl">🏆</span>
            </div>

            {/* Gift progress */}
            <div className="bg-[#FAEEDA] border border-[#EF9F27] rounded-xl p-4 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-[#EF9F27] flex items-center justify-center text-lg">🎁</div>
                <div>
                  <div className="text-sm font-medium text-[#633806]">$500 gift bundle — unlocks at Day 28</div>
                  <div className="text-xs text-[#854F0B] mt-0.5">Complete all 28 days to claim your reward</div>
                </div>
              </div>
              <div className="h-2 bg-amber-200 rounded-full mb-1.5">
                <div className="h-full bg-[#BA7517] rounded-full transition-all" style={{ width: `${(profile.days_completed / 28) * 100}%` }}></div>
              </div>
              <div className="flex justify-between text-xs text-[#854F0B]">
                <span>Day {profile.days_completed} of 28</span>
                <span>{28 - profile.days_completed} days to go</span>
              </div>
            </div>

            {/* Miss day banner */}
            <div className="bg-[#E1F5EE] border border-[#5DCAA5] rounded-xl px-4 py-3 mb-4 flex gap-3">
              <span className="text-base mt-0.5">💛</span>
              <p className="text-xs text-[#085041] leading-relaxed">
                <strong>Missed a day?</strong> No problem — just pick up where you left off. Missing one day doesn't reset your progress. What matters is you keep coming back.
              </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                [profile.days_completed, 'Days done', 'text-gray-900'],
                [streakCount, 'Day streak', 'text-[#1D9E75]'],
                [profile.points, 'Points', 'text-[#7F77DD]'],
              ].map(([val, lbl, color]) => (
                <div key={lbl} className="bg-white border border-gray-100 rounded-xl p-3 text-center">
                  <div className={`text-xl font-medium ${color}`}>{val}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{lbl}</div>
                </div>
              ))}
            </div>

            {/* Video card */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden mb-4">
              <div
                className="h-48 bg-gray-900 flex items-center justify-center relative cursor-pointer"
                onClick={startVideo}
              >
                <div className="absolute top-3 left-3 bg-[#7F77DD] bg-opacity-90 text-white text-xs px-2 py-1 rounded-full">
                  Day {currentDay} · {workout.title}
                </div>
                {videoWatched ? (
                  <div className="w-14 h-14 rounded-full bg-[#1D9E75] bg-opacity-90 flex items-center justify-center">
                    <span className="text-white text-2xl">✓</span>
                  </div>
                ) : videoPlaying ? (
                  <div className="text-center">
                    <div className="w-14 h-14 rounded-full bg-[#7F77DD] bg-opacity-90 flex items-center justify-center mx-auto mb-2">
                      <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    </div>
                    <div className="text-white text-sm font-medium">{timeLeft}s remaining...</div>
                  </div>
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#7F77DD] bg-opacity-90 flex items-center justify-center hover:scale-105 transition-transform">
                    <span className="text-white text-2xl ml-1">▶</span>
                  </div>
                )}
                <div className="absolute bottom-3 right-3 bg-black bg-opacity-60 text-white text-xs px-2 py-1 rounded-full">
                  {videoWatched ? 'Watched ✓' : workout.duration}
                </div>
              </div>
              <div className="p-4">
                <div className="font-medium text-gray-900 mb-2">Day {currentDay} — {workout.title}</div>
                <div className="flex gap-2 flex-wrap mb-4">
                  {[workout.duration, 'Low impact', 'No equipment'].map(tag => (
                    <span key={tag} className="bg-gray-50 text-gray-500 text-xs px-3 py-1 rounded-full">{tag}</span>
                  ))}
                </div>
                <div className="border-t border-gray-50 pt-3 mb-4">
                  {workout.moves.map((move, i) => (
                    <div key={i} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                      <div className="w-5 h-5 rounded-full bg-[#EEEDFE] text-[#534AB7] text-xs font-medium flex items-center justify-center flex-shrink-0">{i+1}</div>
                      <span className="text-sm text-gray-700">{move}</span>
                    </div>
                  ))}
                </div>
                {todayCheckedIn ? (
                  <div className="w-full bg-[#1D9E75] text-white rounded-xl py-3 text-sm font-medium text-center">
                    ✓ Day {currentDay} complete
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCheckin(true)}
                    className="w-full bg-[#7F77DD] text-white rounded-xl py-3 text-sm font-medium hover:bg-[#534AB7] transition-colors"
                  >
                    ✓ Check in for today
                  </button>
                )}
              </div>
            </div>

            {/* Today's comments */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4">
              <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 mb-4">
                <span className="text-sm">👥</span>
                <span className="text-sm text-gray-500"><strong className="text-gray-900">47</strong> women checked in today</span>
              </div>
              <div className="text-sm font-medium text-gray-900 mb-3">What everyone's feeling</div>
              {comments.map((c, i) => (
                <div key={i} className="flex gap-2.5 mb-3">
                  <div className="w-7 h-7 rounded-full bg-[#EEEDFE] text-[#534AB7] text-xs font-medium flex items-center justify-center flex-shrink-0">
                    {c.name.charAt(0)}
                  </div>
                  <div className="flex-1 bg-gray-50 rounded-xl px-3 py-2">
                    <div className="text-xs font-medium text-gray-900 mb-0.5">{c.name}</div>
                    <div className="text-xs text-gray-500 leading-relaxed">{c.text}</div>
                    <div className="text-xs text-gray-300 mt-1">{c.time}</div>
                  </div>
                </div>
              ))}
              <div className="flex gap-2 mt-3">
                <div className="w-7 h-7 rounded-full bg-[#EEEDFE] text-[#534AB7] text-xs font-medium flex items-center justify-center flex-shrink-0">
                  {(profile.name || 'U').charAt(0).toUpperCase()}
                </div>
                <input
                  value={commentText} onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addComment()}
                  placeholder="Share how today felt..."
                  className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-xs text-gray-900 focus:border-[#7F77DD]"
                />
                <button onClick={addComment} className="bg-[#7F77DD] text-white text-xs px-3 rounded-xl hover:bg-[#534AB7]">Post</button>
              </div>
            </div>
          </>
        )}

        {/* CALENDAR TAB */}
        {tab === 'calendar' && (
          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <div className="text-sm font-medium text-gray-900 mb-4">Your 28-day journey</div>
            {[1,2,3,4].map(week => (
              <div key={week} className="mb-5">
                <div className="flex justify-between items-center mb-2">
                  <div className="text-xs font-medium text-gray-700">
                    Week {week} — {['Activate', 'Build', 'Burn', 'Define'][week-1]}
                  </div>
                  <div className={`text-xs font-medium ${
                    (week-1)*7 < profile.days_completed ? 'text-[#1D9E75]' :
                    (week-1)*7 === profile.days_completed ? 'text-[#7F77DD]' : 'text-gray-300'
                  }`}>
                    {(week-1)*7 < profile.days_completed ? '✓ Complete' :
                     (week-1)*7 === profile.days_completed ? 'In progress' : `Unlocks Day ${(week-1)*7+1}`}
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({length:7}, (_,i) => {
                    const day = (week-1)*7 + i + 1
                    const done = day <= profile.days_completed
                    const today = day === profile.days_completed + 1
                    return (
                      <div key={day} className={`aspect-square rounded-full flex items-center justify-center text-xs font-medium transition-all ${
                        done ? 'bg-[#7F77DD] text-white' :
                        today ? 'border-2 border-[#7F77DD] text-[#3C3489] bg-[#EEEDFE]' :
                        'bg-gray-100 text-gray-300'
                      }`}>
                        {day}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="bg-[#FAEEDA] border border-[#EF9F27] rounded-xl p-3 mt-2">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-base">🎁</span>
                <div className="text-sm font-medium text-[#633806]">$500 gift bundle at Day 28</div>
              </div>
              <div className="h-2 bg-amber-200 rounded-full mb-1.5">
                <div className="h-full bg-[#BA7517] rounded-full" style={{ width: `${(profile.days_completed/28)*100}%` }}></div>
              </div>
              <div className="text-xs text-[#854F0B]">{profile.days_completed} / 28 days completed</div>
            </div>
          </div>
        )}

        {/* PROGRESS TAB */}
        {tab === 'progress' && (
          <>
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[[profile.days_completed, 'Days done', 'text-gray-900'], [streakCount, 'Best streak', 'text-[#1D9E75]'], [profile.points, 'Total pts', 'text-[#7F77DD]']].map(([v,l,c]) => (
                <div key={l} className="bg-white border border-gray-100 rounded-xl p-3 text-center">
                  <div className={`text-xl font-medium ${c}`}>{v}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{l}</div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl p-4 mb-4">
              <div className="text-sm font-medium text-gray-900 mb-3">How to earn points</div>
              {[
                ['▶', 'Watch full video', '+25 pts', false],
                ['✓', 'Daily check-in', '+10 pts', false],
                ['📷', 'Photo check-in', '+15 pts', true],
                ['🔥', '7-day streak', '+50 pts', false],
                ['🎁', 'Complete all 28 days', '$500 gift', false],
              ].map(([icon, label, pts, highlight]) => (
                <div key={label} className={`flex justify-between items-center px-3 py-2.5 rounded-xl mb-1.5 ${highlight ? 'bg-[#EEEDFE]' : 'bg-gray-50'}`}>
                  <div className={`text-sm ${highlight ? 'text-[#3C3489]' : 'text-gray-700'}`}>{icon} {label}</div>
                  <div className={`text-sm font-medium ${highlight ? 'text-[#534AB7]' : 'text-[#534AB7]'}`}>{pts}</div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl p-4 mb-4">
              <div className="text-sm font-medium text-gray-900 mb-3">Recent check-ins</div>
              {checkins.length === 0 ? (
                <div className="text-sm text-gray-400 text-center py-4">No check-ins yet — complete Day 1 to start!</div>
              ) : checkins.slice(0, 5).map((c, i) => (
                <div key={i} className="flex items-center gap-3 py-2.5 border-b border-gray-50 last:border-0">
                  <div className="w-8 h-8 rounded-full bg-[#7F77DD] text-white text-xs font-medium flex items-center justify-center flex-shrink-0">
                    {c.day_number}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-gray-700">Day {c.day_number} check-in</div>
                    <div className="text-xs text-gray-400">Felt: {c.feel}{c.photo_url ? ' · Photo' : ''}</div>
                  </div>
                  <div className="text-xs font-medium text-[#534AB7]">+{c.points_earned}</div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl p-4">
              <div className="text-sm font-medium text-gray-900 mb-1">Account</div>
              <div className="text-xs text-gray-400 mb-3">{profile.name} · {user?.email}</div>
              <button onClick={signOut} className="text-sm text-gray-400 hover:text-gray-600 flex items-center gap-1">
                ← Sign out
              </button>
            </div>
          </>
        )}
      </div>

      {/* Check-in Modal */}
      {showCheckin && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-end sm:items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm max-h-[90vh] overflow-y-auto">
            <div className="text-base font-medium text-gray-900 mb-1">✓ Day {currentDay} check-in</div>
            <div className="text-sm text-gray-400 mb-4">How did today feel?</div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {FEELS.map(f => (
                <button key={f} onClick={() => setFeel(f)}
                  className={`py-3 rounded-xl text-sm border transition-all ${feel === f ? 'border-[#7F77DD] bg-[#EEEDFE] text-[#3C3489] font-medium' : 'border-gray-100 bg-gray-50 text-gray-500'}`}>
                  {f}
                </button>
              ))}
            </div>
            <input type="file" accept="image/*" ref={fileRef} onChange={handlePhoto} className="hidden" />
            <div
              onClick={() => fileRef.current.click()}
              className={`border rounded-xl p-4 text-center cursor-pointer mb-4 transition-all ${photoPreview ? 'border-[#7F77DD] bg-[#EEEDFE]' : 'border-dashed border-gray-200 bg-gray-50'}`}
            >
              {photoPreview ? (
                <div>
                  <img src={photoPreview} className="w-16 h-16 object-cover rounded-lg mx-auto mb-2" />
                  <div className="text-xs text-[#534AB7] font-medium">Photo added · +15 pts</div>
                </div>
              ) : (
                <div>
                  <div className="text-2xl mb-1">📷</div>
                  <div className="text-sm text-gray-500">Add a photo check-in</div>
                  <div className="text-xs text-gray-300 mt-0.5">+15 bonus points · shows on community wall</div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                [videoWatched ? '+25' : '+25', 'Video', videoWatched],
                ['+10', 'Check-in', true],
                ['+15', 'Photo', !!photoFile],
                ['+' + (10 + (videoWatched?25:0) + (photoFile?15:0)), 'Total', true],
              ].map(([val, lbl, active]) => (
                <div key={lbl} className="bg-gray-50 rounded-xl p-2 text-center">
                  <div className={`text-sm font-medium ${active ? 'text-[#534AB7]' : 'text-gray-300'}`}>{val}</div>
                  <div className="text-xs text-gray-400">{lbl}</div>
                </div>
              ))}
            </div>
            <button
              onClick={submitCheckin}
              disabled={!feel || submitting}
              className="w-full bg-[#7F77DD] text-white rounded-xl py-3 text-sm font-medium mb-2 hover:bg-[#534AB7] disabled:opacity-40 transition-colors"
            >
              {submitting ? 'Saving...' : 'Submit check-in'}
            </button>
            <button onClick={() => setShowCheckin(false)} className="w-full text-sm text-gray-400 py-2">Not now</button>
          </div>
        </div>
      )}
    </div>
  )
}
