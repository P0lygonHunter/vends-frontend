import { useEffect, useMemo, useState } from 'react'
import { Trash2, ClipboardList, ArrowLeft } from 'lucide-react'
import axios from 'axios'
import PageLayout from '../components/PageLayout'
import API_BASE_URL from '../config/api'

function classIdOf(exam) {
  return String(exam?.classSectionId?._id || exam?.classSectionId || exam?.classId || '')
}

function classNameOf(exam) {
  return exam?.classSectionId?.name || exam?.className || '—'
}

function sameExamGroup(a, b) {
  if (!a || !b) return false
  if (String(a.name || '') !== String(b.name || '')) return false
  const ca = classIdOf(a)
  const cb = classIdOf(b)
  if (ca && cb) return ca === cb
  return String(a.className || '') === String(b.className || '')
}

function formatDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB')
}

export default function ExamsResults() {
  const schoolId = localStorage.getItem('schoolId')
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // null = list of exam sets; object = marks view for that set
  const [activeSet, setActiveSet] = useState(null)
  const [marksGroup, setMarksGroup] = useState([])
  const [markRows, setMarkRows] = useState([])
  const [marksLoading, setMarksLoading] = useState(false)
  const [marksSaving, setMarksSaving] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      setError('')
      const examRes = await axios.get(`${API_BASE_URL}/exams/${schoolId}`)
      setExams(Array.isArray(examRes.data) ? examRes.data : [])
    } catch {
      setError('Error loading exams from server.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (schoolId) loadData()
  }, [schoolId])

  /** Group flat exam rows → one card per (name + class) */
  const examSets = useMemo(() => {
    const map = new Map()
    for (const exam of exams) {
      const key = `${String(exam.name || '').trim()}::${classIdOf(exam)}`
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: exam.name || 'Exam',
          classId: classIdOf(exam),
          className: classNameOf(exam),
          subjects: [],
          exams: [],
          startDates: [],
          endDates: [],
        })
      }
      const g = map.get(key)
      g.exams.push(exam)
      if (exam.subject && !g.subjects.includes(exam.subject)) g.subjects.push(exam.subject)
      if (exam.startDate) g.startDates.push(exam.startDate)
      if (exam.endDate) g.endDates.push(exam.endDate)
    }
    return [...map.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)))
  }, [exams])

  const openSetMarks = async (set) => {
    setError('')
    setSuccess('')
    setActiveSet(set)
    setMarksLoading(true)
    try {
      // Prefer subjects already on the set; also re-filter from live exams list
      const subjectExams = exams.filter((e) => sameExamGroup(e, set.exams[0])).sort((a, b) =>
        String(a.subject || '').localeCompare(String(b.subject || ''))
      )
      const group = subjectExams.length ? subjectExams : set.exams
      setMarksGroup(group)

      const sheets = await Promise.all(
        group.map(async (ex) => {
          try {
            const { data } = await axios.get(`${API_BASE_URL}/exams/${ex._id}/marks`)
            return { exam: ex, rows: data.rows || [] }
          } catch {
            return { exam: ex, rows: [] }
          }
        })
      )

      const byStudent = new Map()
      for (const sheet of sheets) {
        for (const r of sheet.rows) {
          const sid = String(r.studentId)
          if (!byStudent.has(sid)) {
            byStudent.set(sid, {
              studentId: r.studentId,
              name: r.name || r.studentName || '—',
              rollNumber: r.rollNumber || r.roll || '',
              byExamId: {},
            })
          }
          byStudent.get(sid).byExamId[sheet.exam._id] =
            r.obtainedMarks === '' || r.obtainedMarks == null ? '' : r.obtainedMarks
        }
      }
      setMarkRows(
        [...byStudent.values()].sort((a, b) =>
          String(a.rollNumber).localeCompare(String(b.rollNumber), undefined, { numeric: true })
        )
      )
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to load marks sheet.')
      setActiveSet(null)
      setMarksGroup([])
      setMarkRows([])
    } finally {
      setMarksLoading(false)
    }
  }

  const backToSets = () => {
    setActiveSet(null)
    setMarksGroup([])
    setMarkRows([])
    setError('')
    loadData()
  }

  const saveMarks = async () => {
    if (!marksGroup.length) return
    setMarksSaving(true)
    setError('')
    try {
      let totalSaved = 0
      for (const ex of marksGroup) {
        const marks = markRows
          .map((r) => {
            const v = r.byExamId?.[ex._id]
            if (v === '' || v == null) return null
            return { studentId: r.studentId, obtainedMarks: Number(v) }
          })
          .filter(Boolean)
        if (!marks.length) continue
        await axios.post(`${API_BASE_URL}/exams/${ex._id}/marks`, { marks })
        totalSaved += marks.length
      }
      if (totalSaved === 0) {
        setError('Enter at least one mark before saving.')
        setMarksSaving(false)
        return
      }
      setSuccess(`Marks saved for ${marksGroup.length} subject(s). Result Card can load by roll number.`)
      // stay on page so admin can continue; refresh values
      await openSetMarks({
        ...activeSet,
        exams: marksGroup,
        name: activeSet?.name,
        className: activeSet?.className,
        classId: activeSet?.classId,
        subjects: marksGroup.map((e) => e.subject).filter(Boolean),
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save marks.')
    } finally {
      setMarksSaving(false)
    }
  }

  const deleteSet = async (set) => {
    if (!window.confirm(`Delete exam set "${set.name}" (${set.className}) and all its subject rows + marks?`)) return
    try {
      await Promise.all(set.exams.map((ex) => axios.delete(`${API_BASE_URL}/exams/${ex._id}`)))
      setExams((list) => list.filter((x) => !set.exams.some((e) => e._id === x._id)))
      setSuccess(`Deleted "${set.name}" for ${set.className}.`)
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to delete exam set.')
    }
  }

  const setMark = (studentId, examId, value) => {
    setMarkRows((rows) =>
      rows.map((r) =>
        String(r.studentId) === String(studentId)
          ? { ...r, byExamId: { ...r.byExamId, [examId]: value } }
          : r
      )
    )
  }

  // ——— Marks view (full page, with Back) ———
  if (activeSet) {
    return (
      <PageLayout
        title="Enter Marks"
        subtitle={`${activeSet.name} · ${activeSet.className}`}
        action={
          <button
            type="button"
            onClick={backToSets}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border"
            style={{
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
              background: 'var(--app-card)',
            }}
          >
            <ArrowLeft size={16} /> Back to Exams & Results
          </button>
        }
      >
        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100">
            {error}
            <button type="button" className="ml-2 underline" onClick={() => setError('')}>Dismiss</button>
          </div>
        )}
        {success && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm text-emerald-700 bg-emerald-50 border border-emerald-100">
            {success}
            <button type="button" className="ml-2 underline" onClick={() => setSuccess('')}>Dismiss</button>
          </div>
        )}

        <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
          <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f1f5f9' }}>
            <div>
              <div className="font-bold text-slate-900">{activeSet.name}</div>
              <div className="text-sm text-slate-500 mt-0.5">
                {activeSet.className}
                {marksGroup.length ? ` · ${marksGroup.map((e) => e.subject).filter(Boolean).join(', ')}` : ''}
              </div>
            </div>
            <button
              type="button"
              disabled={marksSaving || marksLoading || !markRows.length}
              onClick={saveMarks}
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
              style={{ background: '#0284c7' }}
            >
              {marksSaving ? 'Saving…' : 'Save all marks'}
            </button>
          </div>

          {marksLoading ? (
            <p className="p-10 text-center text-slate-400 text-sm">Loading students…</p>
          ) : !marksGroup.length ? (
            <p className="p-10 text-center text-slate-500 text-sm">
              No subject rows for this set. Open Date Sheet, add each subject on its own row, then Save again.
            </p>
          ) : !markRows.length ? (
            <p className="p-10 text-center text-slate-500 text-sm">
              No students in this class. Add students under Students module (same class).
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 sticky left-0 bg-slate-50 z-10">Student</th>
                    <th className="px-4 py-3">Roll No</th>
                    {marksGroup.map((ex) => (
                      <th key={ex._id} className="px-4 py-3 text-center">
                        {ex.subject || 'Subject'}
                        <span className="block font-normal normal-case text-slate-400">/{ex.maximumMarks || 100}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {markRows.map((row) => (
                    <tr key={String(row.studentId)} className="border-t" style={{ borderColor: '#f1f5f9' }}>
                      <td className="px-4 py-3 font-semibold text-slate-800 sticky left-0 bg-white">{row.name}</td>
                      <td className="px-4 py-3 text-slate-600">{row.rollNumber || '—'}</td>
                      {marksGroup.map((ex) => (
                        <td key={ex._id} className="px-4 py-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={ex.maximumMarks || 100}
                            value={row.byExamId?.[ex._id] ?? ''}
                            onChange={(e) => setMark(row.studentId, ex._id, e.target.value)}
                            className="w-20 mx-auto px-2 py-2 rounded-lg border text-center text-sm"
                            style={{ borderColor: '#e2e8f0' }}
                            placeholder="—"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Marks are saved per student and subject (no mixing). Result Card → enter roll → Load to see these subjects.
        </p>
      </PageLayout>
    )
  }

  // ——— List of exam sets ———
  return (
    <PageLayout
      title="Exams & Results"
      subtitle="Date Sheet → Save creates an exam set here. Open a set to enter marks for all subjects."
      action={
        <a
          href="/date-sheet-generator"
          className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-bold"
          style={{ background: '#0284c7' }}
        >
          Open Date Sheet
        </a>
      }
    >
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100">
          {error}
          <button type="button" className="ml-2 underline" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 rounded-xl text-sm text-emerald-700 bg-emerald-50 border border-emerald-100">
          {success}
          <button type="button" className="ml-2 underline" onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
        {loading ? (
          <p className="p-8 text-center text-slate-400 text-sm">Loading…</p>
        ) : examSets.length === 0 ? (
          <p className="p-8 text-center text-slate-500 text-sm">
            No exam sets yet. Create a schedule in <strong>Date Sheet</strong>, add one row per subject, then <strong>Save Date Sheet</strong>.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Exam set</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Subjects</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {examSets.map((set) => {
                  const minD = set.startDates.length
                    ? formatDate(set.startDates.reduce((a, b) => (new Date(a) < new Date(b) ? a : b)))
                    : '—'
                  const maxD = set.endDates.length
                    ? formatDate(set.endDates.reduce((a, b) => (new Date(a) > new Date(b) ? a : b)))
                    : '—'
                  return (
                    <tr key={set.key} className="border-t hover:bg-sky-50/40" style={{ borderColor: '#f1f5f9' }}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openSetMarks(set)}
                          className="font-bold text-sky-700 hover:underline text-left"
                        >
                          {set.name}
                        </button>
                        <div className="text-[11px] text-slate-400 mt-0.5">{set.exams.length} subject row(s)</div>
                      </td>
                      <td className="px-4 py-3">{set.className}</td>
                      <td className="px-4 py-3">
                        {set.subjects.length ? (
                          <span className="text-slate-700">{set.subjects.join(', ')}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {minD === maxD ? minD : `${minD} – ${maxD}`}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openSetMarks(set)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white"
                            style={{ background: '#0284c7' }}
                          >
                            <ClipboardList size={14} /> Enter Marks
                          </button>
                          <button
                            type="button"
                            title="Delete entire set"
                            onClick={() => deleteSet(set)}
                            className="p-2 rounded-lg hover:bg-red-50 text-red-600"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        One date sheet name + class = one exam set. Click the set (or Enter Marks) for a table: Student · Roll · each subject · Save.
        Same subject twice on a date sheet still counts as <strong>one</strong> subject column (unique per exam name + class).
      </p>
    </PageLayout>
  )
}
