import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, Printer, Pencil } from 'lucide-react'
import axios from 'axios'
import PageLayout from '../components/PageLayout'
import API_BASE_URL from '../config/api'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DEFAULT_PERIODS = [
  { key: 'p1', label: 'Period 1', start: '08:00', end: '08:45' },
  { key: 'p2', label: 'Period 2', start: '08:45', end: '09:30' },
  { key: 'p3', label: 'Period 3', start: '09:30', end: '10:15' },
  { key: 'break', label: 'BREAK', start: '10:15', end: '10:45', isBreak: true },
  { key: 'p4', label: 'Period 4', start: '10:45', end: '11:30' },
  { key: 'p5', label: 'Period 5', start: '11:30', end: '12:15' },
]

const blank = {
  academicYearId: '',
  classSectionId: '',
  subjectId: '',
  teacherId: '',
  day: 'Monday',
  startTime: '08:00',
  endTime: '08:45',
  room: '',
}

function periodKeyFromTimes(start, periods) {
  const s = String(start || '').slice(0, 5)
  const hit = (periods || DEFAULT_PERIODS).find((p) => !p.isBreak && p.start === s)
  if (hit) return hit.key
  return s
}

function cleanTimetableError(err) {
  const raw = err?.response?.data?.error || err?.response?.data?.message || err?.message || ''
  if (/teacherId|Cast to ObjectId|ObjectId/i.test(raw)) {
    return 'Please select a teacher, or leave teacher empty only if your school allows unassigned slots.'
  }
  if (/classSectionId|academicYearId|subjectId/i.test(raw) && /Cast|required|validation/i.test(raw)) {
    return 'Please fill Academic Year, Class, and Subject before saving.'
  }
  if (/validation failed/i.test(raw)) {
    return 'Could not save this slot. Check year, class, subject, day and times.'
  }
  return raw || 'Unable to save timetable entry.'
}

export default function Timetable() {
  const schoolId = localStorage.getItem('schoolId')
  const schoolName = localStorage.getItem('schoolName') || 'School'
  const [entries, setEntries] = useState([])
  const [years, setYears] = useState([])
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [teachers, setTeachers] = useState([])
  const [form, setForm] = useState(blank)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [filterClass, setFilterClass] = useState('')
  const [filterYear, setFilterYear] = useState('')
  const [periods, setPeriods] = useState(() => DEFAULT_PERIODS.map((p) => ({ ...p })))

  useEffect(() => {
    const load = async () => {
      try {
        const [a, y, c, s, t] = await Promise.all([
          axios.get(`${API_BASE_URL}/timetable/${schoolId}`),
          axios.get(`${API_BASE_URL}/academic-years/${schoolId}`),
          axios.get(`${API_BASE_URL}/classes/${schoolId}`),
          axios.get(`${API_BASE_URL}/subjects/${schoolId}`),
          axios.get(`${API_BASE_URL}/teachers/${schoolId}`),
        ])
        setEntries(Array.isArray(a.data) ? a.data : [])
        setYears(Array.isArray(y.data) ? y.data : [])
        setClasses(Array.isArray(c.data) ? c.data : [])
        setSubjects(Array.isArray(s.data) ? s.data : [])
        setTeachers(Array.isArray(t.data) ? t.data : [])
        const current = (Array.isArray(y.data) ? y.data : []).find((x) => x.isCurrent)
        if (current) setFilterYear(current._id)
      } catch (e) {
        setError(e.response?.data?.error || 'Unable to load timetable.')
      }
    }
    if (schoolId) load()
  }, [schoolId])

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (filterClass && String(e.classSectionId?._id || e.classSectionId) !== filterClass) return false
      if (filterYear && String(e.academicYearId?._id || e.academicYearId) !== filterYear) return false
      return true
    })
  }, [entries, filterClass, filterYear])

  const grid = useMemo(() => {
    const map = {}
    for (const e of filtered) {
      const day = e.day || 'Monday'
      const pk = periodKeyFromTimes(e.startTime, periods)
      if (!map[pk]) map[pk] = {}
      map[pk][day] = e
    }
    return map
  }, [filtered, periods])

  const addPeriod = () => {
    setPeriods((prev) => {
      const numbered = prev.filter((p) => !p.isBreak)
      const n = numbered.length + 1
      const last = [...prev].reverse().find((p) => !p.isBreak) || { end: '12:15' }
      const start = last.end || '12:15'
      // +45 min
      const [h, m] = String(start).split(':').map(Number)
      const endM = (h * 60 + m + 45)
      const end = `${String(Math.floor(endM / 60) % 24).padStart(2, '0')}:${String(endM % 60).padStart(2, '0')}`
      return [...prev, { key: `p${n}_${Date.now()}`, label: `Period ${n}`, start, end }]
    })
  }

  const updatePeriodTime = (key, field, value) => {
    setPeriods((prev) => prev.map((p) => (p.key === key ? { ...p, [field]: value } : p)))
  }

  const openSlot = (day, period) => {
    setError('')
    setForm({
      ...blank,
      day,
      startTime: period.start,
      endTime: period.end,
      academicYearId: filterYear || blank.academicYearId,
      classSectionId: filterClass || blank.classSectionId,
    })
    setShowForm(true)
  }

  const save = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const payload = { ...form, schoolId }
      delete payload._id
      if (!payload.teacherId) delete payload.teacherId
      if (!payload.room) delete payload.room
      if (!payload.academicYearId || !payload.classSectionId || !payload.subjectId) {
        setError('Please select Academic Year, Class, and Subject.')
        return
      }
      if (form._id) {
        const response = await axios.patch(`${API_BASE_URL}/timetable/${form._id}`, payload)
        setEntries((current) => current.map((e) => (e._id === form._id ? response.data : e)))
      } else {
        const response = await axios.post(`${API_BASE_URL}/timetable`, payload)
        setEntries((current) => [...current, response.data])
      }
      setShowForm(false)
      setForm(blank)
    } catch (e) {
      setError(cleanTimetableError(e))
    }
  }

  const remove = async (id) => {
    try {
      await axios.delete(`${API_BASE_URL}/timetable/${id}`)
      setEntries((current) => current.filter((entry) => entry._id !== id))
    } catch (e) {
      setError(e.response?.data?.error || 'Unable to delete timetable entry.')
    }
  }

  const subjectName = (e) => e?.subjectId?.name || e?.subjectName || '—'
  const teacherName = (e) => e?.teacherId?.name || e?.teacherName || ''
  const classLabel = (id) => {
    const c = classes.find((x) => x._id === id)
    return c?.name || c?.displayName || 'Class'
  }

  return (
    <>
      <style>{`
        @media print {
          .no-print, aside, .app-sidebar, header, nav, button, .tt-toolbar, input[type=time] { display: none !important; }
          body { background: white !important; }
          .tt-print-root { margin: 0; padding: 0; }
          .tt-grid { page-break-inside: avoid; }
        }
      `}</style>
      <PageLayout
        title="Timetable Generator"
        subtitle="Create, manage, and export conflict-free weekly schedules for your school."
        action={
          <div className="no-print flex flex-wrap gap-2 items-center">
            <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} className="px-3 py-2 rounded-xl border text-sm bg-white" style={{ borderColor: 'var(--app-border)' }}>
              <option value="">All classes</option>
              {classes.map((c) => (<option key={c._id} value={c._id}>{c.name}</option>))}
            </select>
            <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="px-3 py-2 rounded-xl border text-sm bg-white" style={{ borderColor: 'var(--app-border)' }}>
              <option value="">All years</option>
              {years.map((y) => (<option key={y._id} value={y._id}>{y.name}</option>))}
            </select>
            <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl text-sm font-bold border bg-white flex items-center gap-2" style={{ borderColor: 'var(--app-border)' }}>
              <Printer size={16} /> Export / Print
            </button>
            <button type="button" onClick={addPeriod} className="px-4 py-2 rounded-xl text-sm font-bold text-white flex items-center gap-2" style={{ background: '#0284c7' }}>
              <Plus size={16} /> Add Period
            </button>
          </div>
        }
      >
        <div className="tt-print-root">
          {error && <div className="no-print mb-4 text-sm text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-4 py-3">{error}</div>}
          <div className="mb-4 text-center print:block hidden">
            <h1 className="text-xl font-bold">{schoolName}</h1>
            <p className="text-sm text-slate-600">Weekly Timetable{filterClass ? ` · ${classLabel(filterClass)}` : ''}</p>
          </div>
          <div className="tt-grid overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--app-border)', background: 'var(--app-card)' }}>
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr style={{ background: 'var(--app-thead)' }}>
                  <th className="p-3 text-left font-bold text-slate-600 border-b" style={{ borderColor: '#e2e8f0', width: 140 }}>TIME / PERIOD</th>
                  {DAYS.map((d) => (
                    <th key={d} className="p-3 text-center font-bold text-slate-700 border-b border-l" style={{ borderColor: 'var(--app-border)' }}>{d.toUpperCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((period) => (
                  <tr key={period.key} style={{ background: period.isBreak ? 'var(--brand-soft)' : 'var(--app-card)' }}>
                    <td className="p-3 align-top border-b font-semibold text-slate-700" style={{ borderColor: 'var(--app-border)' }}>
                      <div>{period.label}</div>
                      <div className="no-print flex flex-wrap gap-1 mt-1 items-center">
                        <input
                          type="time"
                          value={period.start}
                          onChange={(e) => updatePeriodTime(period.key, 'start', e.target.value)}
                          className="text-[11px] px-1 py-0.5 rounded border bg-white"
                          style={{ borderColor: 'var(--app-border)' }}
                          title="Start time"
                        />
                        <span className="text-slate-400 text-[11px]">–</span>
                        <input
                          type="time"
                          value={period.end}
                          onChange={(e) => updatePeriodTime(period.key, 'end', e.target.value)}
                          className="text-[11px] px-1 py-0.5 rounded border bg-white"
                          style={{ borderColor: 'var(--app-border)' }}
                          title="End time"
                        />
                      </div>
                      <div className="text-xs font-normal text-slate-400 print:block hidden">{period.start} – {period.end}</div>
                      <div className="text-xs font-normal text-slate-400 no-print sm:hidden">{period.start} – {period.end}</div>
                    </td>
                    {DAYS.map((day) => {
                      if (period.isBreak) {
                        return (
                          <td key={day} className="p-2 text-center text-sky-800 font-semibold border-b border-l align-middle" style={{ borderColor: 'var(--app-border)', background: 'var(--brand-soft)' }}>
                            {day === 'Monday' ? 'BREAK' : ''}
                          </td>
                        )
                      }
                      const entry = grid[period.key]?.[day]
                      return (
                        <td key={day} className="p-2 border-b border-l align-top" style={{ borderColor: 'var(--app-border)' }}>
                          {entry ? (
                            <div className="rounded-xl border p-2 shadow-sm relative group" style={{ borderColor: 'var(--app-border)', background: 'var(--app-card-2)' }}>
                              <div className="font-bold text-slate-800 text-sm">{subjectName(entry)}</div>
                              <div className="text-[11px] font-semibold text-sky-700 mt-0.5">
                                {entry.classSectionId?.name || classLabel(entry.classSectionId?._id || entry.classSectionId)}
                              </div>
                              {teacherName(entry) ? (
                                <div className="text-[11px] text-slate-500 mt-0.5">{teacherName(entry)}</div>
                              ) : null}
                              {entry.room ? (
                                <span className="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">{entry.room}</span>
                              ) : null}
                              <div className="no-print flex gap-1 mt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setForm({
                                      _id: entry._id,
                                      academicYearId: entry.academicYearId?._id || entry.academicYearId || '',
                                      classSectionId: entry.classSectionId?._id || entry.classSectionId || '',
                                      subjectId: entry.subjectId?._id || entry.subjectId || '',
                                      teacherId: entry.teacherId?._id || entry.teacherId || '',
                                      day: entry.day || day,
                                      startTime: String(entry.startTime || period.start).slice(0, 5),
                                      endTime: String(entry.endTime || period.end).slice(0, 5),
                                      room: entry.room || '',
                                    })
                                    setShowForm(true)
                                  }}
                                  className="text-[11px] px-2 py-0.5 rounded border text-slate-600"
                                  style={{ borderColor: 'var(--app-border)' }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => remove(entry._id)}
                                  className="text-[11px] px-2 py-0.5 rounded border text-rose-600 border-rose-200"
                                >
                                  Del
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openSlot(day, period)}
                              className="no-print w-full min-h-[64px] rounded-xl border border-dashed text-xs font-semibold text-slate-400 hover:text-sky-700 hover:border-sky-300 hover:bg-sky-50 transition"
                              style={{ borderColor: 'var(--app-border)' }}
                            >
                              + Slot
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && <p className="no-print text-center text-sm text-slate-400 mt-6">No timetable entries for this filter. Use + Slot on a day cell, or Add Period for more rows.</p>}
        </div>
        {showForm && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,.55)' }}>
            <form onSubmit={save} className="bg-white rounded-2xl p-7 w-full max-w-xl">
              <h3 className="font-bold text-xl mb-5">{form._id ? 'Edit Timetable Entry' : 'Add Timetable Entry'}</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {[['academicYearId','Academic Year',years],['classSectionId','Class',classes],['subjectId','Subject',subjects],['teacherId','Teacher',teachers]].map(([key,label,options]) => (
                  <select key={key} required={key !== 'teacherId'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="px-3 py-3 rounded-xl border-2" style={{ borderColor: 'var(--app-border)' }}>
                    <option value="">Select {label}</option>
                    {options.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                  </select>
                ))}
                <select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} className="px-3 py-3 rounded-xl border-2" style={{ borderColor: 'var(--app-border)' }}>
                  {DAYS.map((day) => <option key={day}>{day}</option>)}
                </select>
                <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="px-3 py-3 rounded-xl border-2" style={{ borderColor: 'var(--app-border)' }} />
                <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="px-3 py-3 rounded-xl border-2" style={{ borderColor: 'var(--app-border)' }} />
                <input placeholder="Room" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} className="px-3 py-3 rounded-xl border-2" style={{ borderColor: 'var(--app-border)' }} />
              </div>
              <div className="flex gap-3 mt-6">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-3 rounded-xl" style={{ border: '1px solid #e2e8f0' }}>Cancel</button>
                <button className="flex-1 py-3 rounded-xl text-white font-bold" style={{ background: '#0284c7' }}>Save Entry</button>
              </div>
            </form>
          </div>
        )}
      </PageLayout>
    </>
  )
}
