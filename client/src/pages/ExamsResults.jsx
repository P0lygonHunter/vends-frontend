import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, ClipboardList } from 'lucide-react'
import axios from 'axios'
import PageLayout from '../components/PageLayout'
import API_BASE_URL from '../config/api'

const blankForm = {
  title: '',
  classId: '',
  academicYearId: '',
  type: 'Term',
  subject: '',
  totalMarks: 100,
  passingMarks: 33,
  examDate: '',
  resultDate: ''
}

export default function ExamsResults() {
  const schoolId = localStorage.getItem('schoolId')
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [years, setYears] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingExam, setEditingExam] = useState(null)
  const [form, setForm] = useState(blankForm)

  const [marksExam, setMarksExam] = useState(null)
  const [marksGroup, setMarksGroup] = useState([])
  const [markRows, setMarkRows] = useState([])
  const [marksLoading, setMarksLoading] = useState(false)
  const [marksSaving, setMarksSaving] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      setError('')
      const [classRes, examRes, yearRes] = await Promise.allSettled([
        axios.get(`${API_BASE_URL}/classes/${schoolId}`),
        axios.get(`${API_BASE_URL}/exams/${schoolId}`),
        axios.get(`${API_BASE_URL}/academic-years/${schoolId}`)
      ])
      if (classRes.status === 'fulfilled') setClasses(Array.isArray(classRes.value.data) ? classRes.value.data : [])
      if (examRes.status === 'fulfilled') setExams(Array.isArray(examRes.value.data) ? examRes.value.data : [])
      if (yearRes.status === 'fulfilled') setYears(Array.isArray(yearRes.value.data) ? yearRes.value.data : [])
    } catch {
      setError('Error loading data from server.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (schoolId) loadData()
  }, [schoolId])

  const openModal = (exam = null) => {
    setError('')
    if (exam) {
      setEditingExam(exam)
      setForm({
        title: exam.name || exam.title || '',
        classId: exam.classSectionId?._id || exam.classSectionId || '',
        academicYearId: exam.academicYearId?._id || exam.academicYearId || '',
        type: exam.type || 'Term',
        subject: exam.subject || '',
        totalMarks: exam.maximumMarks || 100,
        passingMarks: exam.passMarks || 33,
        examDate: exam.startDate ? String(exam.startDate).split('T')[0] : '',
        resultDate: exam.endDate ? String(exam.endDate).split('T')[0] : ''
      })
    } else {
      setEditingExam(null)
      const currentYear = years.find((y) => y.isCurrent)
      setForm({ ...blankForm, academicYearId: currentYear?._id || '' })
    }
    setIsModalOpen(true)
  }

  const saveExam = async (e) => {
    e.preventDefault()
    try {
      const base = {
        schoolId,
        name: form.title,
        classSectionId: form.classId,
        academicYearId: form.academicYearId || classes.find((c) => c._id === form.classId)?.academicYearId,
        type: form.type,
        maximumMarks: Number(form.totalMarks),
        passMarks: Number(form.passingMarks),
        startDate: form.examDate,
        endDate: form.resultDate || form.examDate
      }

      if (editingExam) {
        const payload = { ...base, subject: String(form.subject || '').trim() }
        const { data } = await axios.patch(`${API_BASE_URL}/exams/${editingExam._id}`, payload)
        setExams((list) => list.map((x) => (x._id === editingExam._id ? data : x)))
        setSuccess('Exam updated.')
        setIsModalOpen(false)
      } else {
        const subjects = String(form.subject || '')
          .split(/[,،|/]+/)
          .map((s) => s.trim())
          .filter(Boolean)
        if (subjects.length === 0) {
          setError('Enter at least one subject (e.g. English, or Eng, Maths, Urdu).')
          return
        }
        if (!base.academicYearId) {
          setError('Select academic year first.')
          return
        }
        if (!base.classSectionId) {
          setError('Select class & section first.')
          return
        }
        const created = []
        const skipped = []
        const failed = []
        for (const subject of subjects) {
          try {
            const { data } = await axios.post(`${API_BASE_URL}/exams`, { ...base, subject })
            created.push(data)
          } catch (err) {
            const status = err.response?.status
            const msg = err.response?.data?.error || err.message || 'failed'
            if (status === 409 || /already exists/i.test(msg)) {
              skipped.push(subject)
            } else {
              failed.push(`${subject}: ${msg}`)
            }
          }
        }
        // Refresh full list so skipped subjects (already in DB) are visible
        await loadData()
        if (created.length && !failed.length && !skipped.length) {
          setSuccess(
            subjects.length > 1
              ? `Created ${created.length} subject sheets (${created.map((c) => c.subject).join(', ')}). Use Enter Marks on each row.`
              : 'Exam saved.'
          )
          setIsModalOpen(false)
        } else if (created.length || skipped.length) {
          const parts = []
          if (created.length) parts.push(`New: ${created.map((c) => c.subject).join(', ')}`)
          if (skipped.length) {
            parts.push(`Already on list (not duplicated): ${skipped.join(', ')} — open those rows and Enter Marks`)
          }
          if (failed.length) parts.push(`Failed: ${failed.join('; ')}`)
          setSuccess(parts.join(' · '))
          setError(failed.length ? failed.join('; ') : '')
          setIsModalOpen(false)
        } else {
          setError(failed[0] || 'Unable to save exam.')
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save exam.')
    }
  }

  const deleteExam = async (id) => {
    if (!window.confirm('Delete this exam and its marks?')) return
    try {
      await axios.delete(`${API_BASE_URL}/exams/${id}`)
      setExams((list) => list.filter((x) => x._id !== id))
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to delete.')
    }
  }

  const sameExamGroup = (a, b) => {
    if (!a || !b) return false
    if (String(a.name || '') !== String(b.name || '')) return false
    const ca = String(a.classSectionId?._id || a.classSectionId || a.classId || '')
    const cb = String(b.classSectionId?._id || b.classSectionId || b.classId || '')
    if (ca && cb) return ca === cb
    return String(a.className || '') === String(b.className || '')
  }

  const openMarks = async (exam) => {
    setMarksExam(exam)
    setMarksLoading(true)
    setError('')
    try {
      const group = exams.filter((e) => sameExamGroup(e, exam))
      const subjectExams = group.length ? group : [exam]
      setMarksGroup(subjectExams)
      const sheets = await Promise.all(
        subjectExams.map(async (ex) => {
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
      setMarkRows([...byStudent.values()].sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber))))
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to load marks sheet.')
      setMarksExam(null)
      setMarksGroup([])
    } finally {
      setMarksLoading(false)
    }
  }

  const saveMarks = async () => {
    if (!marksExam || !marksGroup.length) return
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
      setSuccess(`Marks saved across ${marksGroup.length} subject(s).`)
      setMarksExam(null)
      setMarksGroup([])
      loadData()
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save marks.')
    } finally {
      setMarksSaving(false)
    }
  }

  const formatDate = (d) => {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB')
  }

  return (
    <PageLayout
      title="Exams & Results"
      subtitle="Exams come from Date Sheet → Save. Open Enter Marks on each subject row (one subject = one row)."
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
        ) : exams.length === 0 ? (
          <p className="p-8 text-center text-slate-500 text-sm">No exams yet. Create a date sheet → <strong>Save Date Sheet</strong> (syncs subject rows here), then <strong>Enter Marks</strong> per subject.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Exam Title</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Pass</th>
                  <th className="px-4 py-3">Exam Date</th>
                  <th className="px-4 py-3">Result Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((exam) => (
                  <tr key={exam._id} className="border-t hover:bg-slate-50/50" style={{ borderColor: '#f1f5f9' }}>
                    <td className="px-4 py-3 font-semibold">{exam.name}</td>
                    <td className="px-4 py-3">{exam.classSectionId?.name || '—'}</td>
                    <td className="px-4 py-3">{exam.subject}</td>
                    <td className="px-4 py-3">{exam.maximumMarks}</td>
                    <td className="px-4 py-3">{exam.passMarks}</td>
                    <td className="px-4 py-3">{formatDate(exam.startDate)}</td>
                    <td className="px-4 py-3">{formatDate(exam.endDate)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" title="Enter marks" onClick={() => openMarks(exam)} className="p-2 rounded-lg hover:bg-sky-50 text-sky-600">
                          <ClipboardList size={16} />
                        </button>
                        <button type="button" title="Edit" onClick={() => openModal(exam)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600">
                          <Pencil size={16} />
                        </button>
                        <button type="button" title="Delete" onClick={() => deleteExam(exam._id)} className="p-2 rounded-lg hover:bg-red-50 text-red-600">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Tip: Create the exam schedule in <strong>Date Sheet</strong>, then Save — each subject becomes one row here. Use <strong>Enter Marks</strong> on that row for the whole class. Result Card loads marks by roll number.
      </p>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <form onSubmit={saveExam} className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-4">{editingExam ? 'Edit Exam' : 'Add New Exam'}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Exam Title</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mid-Term Examination 2026" className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Class & Section</label>
                <select required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200">
                  <option value="">Select Class</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Academic Year</label>
                <select value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200">
                  <option value="">Select year</option>
                  {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Exam Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200">
                  <option>Term</option>
                  <option>Mid-Term</option>
                  <option>Final</option>
                  <option>Test</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Subject (comma = multiple)</label>
                <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Eng, Urdu, Maths" className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
                <p className="text-[11px] text-slate-400 mt-1">One subject or list with commas — each gets its own marks sheet.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Total Marks</label>
                  <input type="number" value={form.totalMarks} onChange={(e) => setForm({ ...form, totalMarks: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Passing Marks</label>
                  <input type="number" value={form.passingMarks} onChange={(e) => setForm({ ...form, passingMarks: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Exam Date</label>
                  <input type="date" required value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase mb-1 text-slate-500">Result Date</label>
                  <input type="date" value={form.resultDate} onChange={(e) => setForm({ ...form, resultDate: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2.5 rounded-xl border font-bold text-slate-600 border-slate-200">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl text-white font-bold bg-sky-600">Save Exam</button>
            </div>
          </form>
        </div>
      )}

      {marksExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,.5)' }}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold">Enter Marks</h3>
            <p className="text-sm text-slate-500 mb-1">
              <strong>{marksExam.name}</strong>
              {marksExam.classSectionId?.name || marksExam.className
                ? ` · ${marksExam.classSectionId?.name || marksExam.className}`
                : ''}
            </p>
            <p className="text-xs text-slate-400 mb-4">
              All subjects for this exam set. Enter obtained marks per student, then save.
            </p>
            {marksLoading ? (
              <p className="text-sm text-slate-400 py-8 text-center">Loading students…</p>
            ) : markRows.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No students in this class.</p>
            ) : (
              <div className="overflow-x-auto border rounded-xl" style={{ borderColor: '#e2e8f0' }}>
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 text-left">
                    <tr>
                      <th className="px-3 py-2">Roll</th>
                      <th className="px-3 py-2">Student</th>
                      {(marksGroup.length ? marksGroup : [marksExam]).map((ex) => (
                        <th key={ex._id} className="px-3 py-2 whitespace-nowrap">
                          {ex.subject || 'Subject'}
                          <span className="block font-normal text-[10px] text-slate-400">/ {ex.maximumMarks || ex.totalMarks || 100}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {markRows.map((row, idx) => (
                      <tr key={row.studentId} className="border-t" style={{ borderColor: '#f1f5f9' }}>
                        <td className="px-3 py-2 font-mono text-xs">{row.rollNumber}</td>
                        <td className="px-3 py-2 font-medium whitespace-nowrap">{row.name}</td>
                        {(marksGroup.length ? marksGroup : [marksExam]).map((ex) => (
                          <td key={ex._id} className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              max={ex.maximumMarks || ex.totalMarks || 100}
                              value={row.byExamId?.[ex._id] ?? row.obtainedMarks ?? ''}
                              onChange={(e) => {
                                const v = e.target.value
                                setMarkRows((list) =>
                                  list.map((r, i) =>
                                    i === idx
                                      ? { ...r, byExamId: { ...(r.byExamId || {}), [ex._id]: v } }
                                      : r
                                  )
                                )
                              }}
                              className="w-20 px-2 py-1.5 rounded-lg border border-slate-200"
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
            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => { setMarksExam(null); setMarksGroup([]) }} className="flex-1 py-2.5 rounded-xl border font-bold text-slate-600">Cancel</button>
              <button type="button" disabled={marksSaving || markRows.length === 0} onClick={saveMarks} className="flex-1 py-2.5 rounded-xl text-white font-bold bg-sky-600 disabled:opacity-50">
                {marksSaving ? 'Saving…' : 'Save all subject marks'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  )
}
