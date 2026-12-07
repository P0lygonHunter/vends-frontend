import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import Sidebar from '../components/Sidebar'
import { fetchSubscriptionLifecycle } from '../utils/subscriptionLock'
import {
  fetchParentContacts,
  fetchStudents,
  phonesFromStudent,
  matchParentContact,
} from '../utils/seParentMatch'

const SESSIONS = ['Morning', 'Evening']

function emptyRow() {
  return {
    id: Date.now() + Math.random(),
    date: '',
    day: '',
    session: 'Morning',
    subject: '',
    className: '',
    time: '9:00 AM',
    teacher: '',
    marks: '100',
  }
}

function dayName(iso) {
  if (!iso) return ''
  try {
    return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' })
  } catch {
    return ''
  }
}

/** Next calendar day; skip Sunday (0) so weekly papers land on working days */
function nextExamDate(iso) {
  if (!iso) return ''
  const d = new Date(iso + 'T12:00:00')
  if (Number.isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + 1)
  while (d.getDay() === 0) d.setDate(d.getDate() + 1)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

export default function DateSheetGenerator() {
  const [readOnly, setReadOnly] = useState(false)
  const [meta, setMeta] = useState({
    schoolName: localStorage.getItem('schoolName') || 'Synapse EduCore School',
    examSeries: 'Midterm 2026',
    subtitle: 'Date Sheet',
  })
  const [rows, setRows] = useState([emptyRow()])
  const [checkTeacher, setCheckTeacher] = useState(true)
  const [checkClass, setCheckClass] = useState(true)
  const [logoUrl, setLogoUrl] = useState('')
  const [wmMode, setWmMode] = useState('text') // text | logo | off
  const [wmLogoUrl, setWmLogoUrl] = useState('')
  const [skipSunday, setSkipSunday] = useState(true)
  const [subjectOptions, setSubjectOptions] = useState([])
  const [classOptions, setClassOptions] = useState([])

  useEffect(() => {
    fetchSubscriptionLifecycle().then((life) => {
      if (life.softLock || life.expired || life.pastGrace || life.blocked) setReadOnly(true)
    })
    try {
      const saved = localStorage.getItem('se_datesheet_draft')
      if (saved) {
        const p = JSON.parse(saved)
        if (p.meta) setMeta(p.meta)
        if (Array.isArray(p.rows) && p.rows.length) setRows(p.rows)
        if (p.logoUrl) setLogoUrl(p.logoUrl)
        if (p.wmMode) setWmMode(p.wmMode)
        if (p.wmLogoUrl) setWmLogoUrl(p.wmLogoUrl)
        if (typeof p.skipSunday === 'boolean') setSkipSunday(p.skipSunday)
      }
    } catch (_) {}

    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) return
    Promise.all([
      axios.get(`${API_BASE_URL}/subjects/${schoolId}`).catch(() => ({ data: [] })),
      axios.get(`${API_BASE_URL}/classes/${schoolId}`).catch(() => ({ data: [] })),
    ]).then(([subRes, classRes]) => {
      const subs = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || [])
      const names = [...new Set(subs.map((s) => (s.name || s.subjectName || s.title || '').trim()).filter(Boolean))].sort()
      setSubjectOptions(names)

      const classes = Array.isArray(classRes.data) ? classRes.data : (classRes.data?.classes || [])
      const classNames = [...new Set(classes.map((c) => {
        if (c.displayName) return c.displayName
        if (c.name && c.section) return `${c.name} - Section ${c.section}`
        if (c.className && c.sectionName) return `${c.className} - ${c.sectionName}`
        return c.name || c.className || c.label || ''
      }).map((x) => String(x).trim()).filter(Boolean))].sort()
      setClassOptions(classNames)
    })
  }, [])

  useEffect(() => {
    if (readOnly) return
    localStorage.setItem(
      'se_datesheet_draft',
      JSON.stringify({ meta, rows, logoUrl, wmMode, wmLogoUrl, skipSunday })
    )
  }, [meta, rows, logoUrl, wmMode, wmLogoUrl, skipSunday, readOnly])

  const conflicts = useMemo(() => {
    const list = []
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i]
        const b = rows[j]
        if (!a.date || !b.date) continue
        if (a.date !== b.date) continue
        if ((a.session || '') !== (b.session || '')) continue
        if (checkClass && a.className && b.className && a.className.trim().toLowerCase() === b.className.trim().toLowerCase()) {
          list.push({
            type: 'class',
            text: `Class clash: ${a.className} — ${a.subject || 'Paper'} & ${b.subject || 'Paper'} on ${a.date} (${a.session})`,
          })
        }
        if (checkTeacher && a.teacher && b.teacher && a.teacher.trim().toLowerCase() === b.teacher.trim().toLowerCase()) {
          list.push({
            type: 'teacher',
            text: `Teacher clash: ${a.teacher} — ${a.subject || 'A'} & ${b.subject || 'B'} on ${a.date} (${a.session})`,
          })
        }
      }
    }
    return list
  }, [rows, checkClass, checkTeacher])

  const updateRow = (id, field, value) => {
    if (readOnly) return
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const next = { ...r, [field]: value }
        if (field === 'date') next.day = dayName(value)
        return next
      })
    )
  }

  const addRow = () => {
    if (readOnly) return
    setRows((r) => [...r, emptyRow()])
  }

  const copyRow = (id) => {
    if (readOnly) return
    setRows((prev) => {
      const idx = prev.findIndex((x) => x.id === id)
      if (idx < 0) return prev
      const src = prev[idx]
      let nextDate = src.date ? nextExamDate(src.date) : ''
      if (!skipSunday && src.date) {
        const d = new Date(src.date + 'T12:00:00')
        d.setDate(d.getDate() + 1)
        nextDate = d.toISOString().slice(0, 10)
      }
      const copy = {
        ...src,
        id: Date.now() + Math.random(),
        date: nextDate,
        day: dayName(nextDate),
        subject: src.subject || '',
      }
      const out = [...prev]
      out.splice(idx + 1, 0, copy)
      return out
    })
  }

  const removeRow = (id) => {
    if (readOnly) return
    setRows((r) => (r.length <= 1 ? r : r.filter((x) => x.id !== id)))
  }

  const newSheet = () => {
    if (readOnly) return
    if (!window.confirm('Start a new blank date sheet? Current draft stays in browser until you overwrite.')) return
    setRows([emptyRow()])
    setMeta((m) => ({ ...m, examSeries: 'New exam series', subtitle: 'Date Sheet' }))
  }

  const onLogo = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const url = await fileToDataUrl(f)
    setLogoUrl(url)
  }

  const onWmLogo = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const url = await fileToDataUrl(f)
    setWmLogoUrl(url)
    setWmMode('logo')
  }

  const SHEET_KEY = 'se_datesheet_named'
  const listSavedSheets = () => {
    try { return JSON.parse(localStorage.getItem(SHEET_KEY) || '[]') } catch { return [] }
  }
  const saveNamedSheet = async () => {
    if (readOnly) return alert('Plan ended — save locked.')
    const name = window.prompt('Save date sheet as (name):')
    if (!name || !name.trim()) return
    const entry = {
      id: Date.now(),
      name: name.trim(),
      savedAt: new Date().toISOString(),
      meta, rows, logoUrl, wmMode, wmLogoUrl, skipSunday,
    }
    const all = listSavedSheets().filter((x) => x.name !== entry.name)
    all.unshift(entry)
    localStorage.setItem(SHEET_KEY, JSON.stringify(all.slice(0, 20)))

    const schoolId = localStorage.getItem('schoolId')
    const validRowsRaw = (rows || []).filter((r) => String(r.subject || '').trim() && String(r.date || '').trim())
    const seenSub = new Set()
    const validRows = []
    for (const r of validRowsRaw) {
      const k = `${String(r.subject).trim().toLowerCase()}|${String(r.className || '').trim().toLowerCase()}`
      if (seenSub.has(k)) continue
      seenSub.add(k)
      validRows.push(r)
    }
    if (!schoolId || !validRows.length) {
      alert('Saved locally: ' + entry.name + (validRows.length ? '' : '\n(No exam rows to sync — add date + subject.)'))
      return
    }
    setMeta((m) => ({ ...m, examSeries: name.trim() }))
    try {
      const { data } = await axios.post(`${API_BASE_URL}/exams/from-datesheet`, {
        schoolId,
        examSeries: name.trim(),
        type: 'Term',
        rows: validRows.map((r) => ({
          subject: String(r.subject || '').trim(),
          className: String(r.className || '').trim(),
          date: r.date,
          marks: r.marks,
        })),
      })
      const created = Number(data.created || 0)
      const updated = Number(data.updated || 0)
      const failed = Number(data.failed || 0)
      const failedRows = data.failedRows || []
      const unmatched = data.unmatchedClasses || []
      let listed = (data.listedSubjects || []).map(
        (x) => `${x.subject || '?'} (${x.className || 'class'})`
      )
      if (!listed.length) {
        try {
          const { data: allEx } = await axios.get(`${API_BASE_URL}/exams/${schoolId}`)
          const list = Array.isArray(allEx) ? allEx : []
          listed = list
            .filter((e) => String(e.name || '').trim() === name.trim())
            .map((e) => `${e.subject || '?'} (${e.classSectionId?.name || 'class'})`)
        } catch (_) {}
      }
      const parts = [`Saved: ${entry.name}`]
      parts.push(`Exams & Results: ${created} new, ${updated} updated, ${failed} failed`)
      if (unmatched.length) {
        parts.push(`Class not found: ${unmatched.join(', ')} — pick exact name from Classes module`)
      }
      if (failedRows.length) {
        parts.push(
          'Errors:\n• ' +
            failedRows
              .slice(0, 8)
              .map((f) => `${f.subject}: ${f.error}`)
              .join('\n• ')
        )
      }
      if (listed.length) {
        parts.push('Subjects in this exam set:\n• ' + listed.join('\n• '))
      } else {
        parts.push('WARNING: No subjects in Exams for this name. Check class name matches Classes module.')
      }
      alert(parts.join('\n'))
    } catch (err) {
      alert(
        `Saved locally: ${entry.name}\nCould not sync to Exams: ${err.response?.data?.error || err.message}`
      )
    }
  }
  const loadNamedSheet = () => {
    const all = listSavedSheets()
    if (!all.length) return alert('No saved date sheets yet.')
    const names = all.map((x, i) => `${i + 1}. ${x.name}`).join('\n')
    const pick = window.prompt(
      'Load number (or type D1 / D2 to remove from this browser list — Exams rows stay until deleted in Exams & Results):\n' + names
    )
    if (pick == null || String(pick).trim() === '') return
    const raw = String(pick).trim()
    if (/^d\d+$/i.test(raw)) {
      const di = Number(raw.slice(1)) - 1
      if (!all[di]) return alert('Invalid delete number')
      if (!window.confirm(`Remove "${all[di].name}" from Load list on this device?`)) return
      localStorage.setItem(SHEET_KEY, JSON.stringify(all.filter((_, i) => i !== di)))
      alert('Removed from Load list. Delete matching rows in Exams & Results separately if needed.')
      return
    }
    const idx = Number(raw) - 1
    if (!all[idx]) return alert('Invalid')
    const s = all[idx]
    if (s.meta) setMeta(s.meta)
    if (Array.isArray(s.rows)) setRows(s.rows)
    if (s.logoUrl != null) setLogoUrl(s.logoUrl)
    if (s.wmMode) setWmMode(s.wmMode)
    if (s.wmLogoUrl != null) setWmLogoUrl(s.wmLogoUrl)
    if (typeof s.skipSunday === 'boolean') setSkipSunday(s.skipSunday)
  }

  const queueDateSheetToAI = async () => {
    if (readOnly) {
      alert('Plan ended — queuing is locked.')
      return
    }
    const validRows = (rows || []).filter((r) => String(r.subject || '').trim() && String(r.date || '').trim())
    if (!validRows.length) {
      alert('Load or create a date sheet with at least one subject + date, then Queue.')
      return
    }
    const schoolId = localStorage.getItem('schoolId')
    const sheetName = String(meta.examSeries || '').trim() || 'Date Sheet'
    const classNames = [...new Set(validRows.map((r) => String(r.className || '').trim()).filter(Boolean))]

    let classPick = 'all'
    if (classNames.length > 1) {
      const list = classNames.map((c, i) => `${i + 1}. ${c}`).join('\n')
      const ans = window.prompt(
        `Which class to queue?\n0 = All classes on this sheet\n${list}\n\nEnter 0 or class number:`,
        '0'
      )
      if (ans === null) return
      const n = Number(ans)
      if (n > 0 && classNames[n - 1]) classPick = classNames[n - 1]
    } else if (classNames.length === 1) {
      classPick = classNames[0]
    }

    const aud = window.prompt(
      'Send audience when you Approve & send:\n1 = Parents (class students)\n2 = Teachers\n3 = Parents + Teachers\n\nEnter 1, 2, or 3:',
      '1'
    )
    if (aud === null) return
    const audience = aud.trim() === '2' ? 'teachers' : aud.trim() === '3' ? 'both' : 'parents'

    const lines = [
      'Assalam o alaikum,',
      '',
      '———— DATE SHEET ————',
      `School: ${meta.schoolName || localStorage.getItem('schoolName') || 'School'}`,
      `Exam: ${sheetName}`,
      meta.subtitle ? `Note: ${meta.subtitle}` : '',
      '',
    ]
    const byClass = {}
    for (const r of validRows) {
      const cn = String(r.className || 'Class').trim() || 'Class'
      if (classPick !== 'all') {
        const a = cn.toLowerCase()
        const b = String(classPick).toLowerCase()
        if (a !== b && !a.includes(b) && !b.includes(a)) continue
      }
      if (!byClass[cn]) byClass[cn] = []
      byClass[cn].push(r)
    }
    if (!Object.keys(byClass).length) {
      alert('No rows match the selected class.')
      return
    }
    Object.keys(byClass).forEach((cn) => {
      lines.push(`Class: ${cn}`)
      lines.push('————————')
      byClass[cn].forEach((r, i) => {
        lines.push(`${i + 1}. ${r.subject}`)
        lines.push(`   Date: ${r.date}${r.day ? ` (${r.day})` : ''}`)
        lines.push(`   Time: ${r.time || '—'} · ${r.session || ''}`)
        if (r.marks) lines.push(`   Marks: ${r.marks}`)
        lines.push('')
      })
    })
    lines.push('Please prepare according to this schedule.')
    lines.push('— School Admin (Synapse EduCore)')
    const body = lines.filter((x) => x !== undefined && x !== '').join('\n')
    const gradeLabel = classPick === 'all' ? Object.keys(byClass).join(', ') : classPick
    const scopeClasses = Object.keys(byClass)

    const classMatchesStudent = (st) => {
      const cname = String(st.classSectionId?.name || st.className || st.grade || '')
        .toLowerCase()
        .trim()
        .replace(/\s*\([^)]*\)\s*$/, '')
      return scopeClasses.some((cn) => {
        const n = String(cn).toLowerCase().trim()
        return cname === n || cname.includes(n) || n.includes(cname) || cname.split(' - ')[0] === n.split(' - ')[0]
      })
    }

    try {
      let queued = 0
      let skipped = 0
      const seenParents = new Set()

      if (audience === 'parents' || audience === 'both') {
        const [contacts, students] = await Promise.all([
          fetchParentContacts(),
          fetchStudents(schoolId),
        ])
        const targets = (students || []).filter(classMatchesStudent)
        for (const st of targets) {
          const contact = matchParentContact(contacts, {
            studentId: st._id,
            phones: phonesFromStudent(st),
          })
          if (!contact) {
            skipped += 1
            continue
          }
          const pid = String(contact.participantId || contact._id || '')
          if (!pid || seenParents.has(pid)) continue
          seenParents.add(pid)
          await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
            type: 'date_sheet',
            body,
            studentId: st._id,
            studentName: st.name || '',
            grade: st.classSectionId?.name || gradeLabel,
            parentId: pid,
            parentName: contact.name || '',
            parentPhone: contact.phone || '',
            groupKey: `date_sheet:${sheetName}:${pid}`,
            meta: {
              sheetName,
              classScope: classPick,
              classNames: scopeClasses,
              audience: 'parents',
              fanOut: false,
              rollNumber: st.rollNumber || '',
            },
          })
          queued += 1
        }
      }

      if (audience === 'teachers' || audience === 'both') {
        let tList = []
        try {
          const { data: tContacts } = await axios.get(`${API_BASE_URL}/community/contacts`, {
            params: { type: 'teacher' },
          })
          tList = Array.isArray(tContacts) ? tContacts : tContacts?.contacts || []
        } catch (_) {}
        if (!tList.length) {
          try {
            const { data: roster } = await axios.get(`${API_BASE_URL}/teachers/${schoolId}`)
            const teachers = Array.isArray(roster) ? roster : roster?.teachers || []
            tList = teachers.map((tt) => ({
              participantType: 'teacher',
              participantId: tt._id,
              name: tt.name,
              phone: tt.phone,
            }))
          } catch (_) {}
        }
        for (const contact of tList) {
          const pid = String(contact.participantId || contact._id || '')
          if (!pid || seenParents.has(`t:${pid}`)) continue
          seenParents.add(`t:${pid}`)
          await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
            type: 'date_sheet',
            body,
            studentId: null,
            studentName: contact.name || 'Teacher',
            grade: gradeLabel,
            parentId: pid,
            parentName: contact.name || 'Teacher',
            parentPhone: contact.phone || '',
            groupKey: `date_sheet_teacher:${sheetName}:${pid}`,
            meta: {
              sheetName,
              classScope: classPick,
              classNames: scopeClasses,
              audience: 'teacher',
              fanOut: false,
            },
          })
          queued += 1
        }
      }

      if (queued === 0) {
        // Still leave one draft so admin can see content + know matching failed
        await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
          type: 'date_sheet',
          body,
          studentId: null,
          studentName: gradeLabel,
          grade: gradeLabel,
          parentId: null,
          parentName: '',
          parentPhone: '',
          groupKey: `date_sheet:${sheetName}:${gradeLabel}:${Date.now()}`,
          meta: {
            sheetName,
            classScope: classPick,
            classNames: scopeClasses,
            audience,
            fanOut: true,
            matchHint: 'No SE parent/teacher matched — register parent with student phone + roll, then Approve may still fan-out.',
          },
        })
        alert(
          `Date sheet queued, but no linked SE parent/teacher was found for class: ${gradeLabel}.\n` +
            `Skipped students without SE link: ${skipped}.\n\n` +
            `Register parent in SE Community with the same phone as on the student record (e.g. UMER FAROOQ +923112233440), then Approve & send — or Queue again after linking.`
        )
        return
      }

      alert(
        `Date sheet queued: ${queued} draft(s) in AI Actions → Pending` +
          (skipped ? `\nStudents without SE parent link: ${skipped}` : '') +
          `\nClass: ${gradeLabel}\nAudience: ${audience}\n\nOpen AI Actions → each row shows the parent/teacher → Approve & send.`
      )
    } catch (err) {
      alert(err.response?.data?.error || err.message || 'Could not queue date sheet.')
    }
  }


  const printSheet = () => window.print()

  const sorted = useMemo(() => {
    return [...rows].sort(
      (a, b) => String(a.date).localeCompare(String(b.date)) || String(a.session).localeCompare(String(b.session))
    )
  }, [rows])

  return (
    <div className="flex min-h-screen" style={{ background: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div className="no-print">
        <Sidebar />
      </div>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .sheet-print { box-shadow: none !important; border: none !important; max-width: 100% !important; margin: 0 !important; }
          .app-main { margin-left: 0 !important; padding: 12px !important; }
        }
        .ds-watermark {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          width: 90%;
          height: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          z-index: 0;
          overflow: visible;
        }
        .ds-watermark span {
          font-size: clamp(28px, 5vw, 48px);
          font-weight: 800;
          color: rgba(15, 23, 42, 0.07);
          transform: rotate(-30deg);
          white-space: nowrap;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          line-height: 1.2;
        }
        .ds-watermark img {
          max-width: 220px;
          max-height: 220px;
          opacity: 0.08;
          transform: rotate(-25deg);
          object-fit: contain;
        }
        .sheet-print-inner { position: relative; z-index: 1; }
        .sheet-print { overflow: visible !important; }
      `}</style>

      <div
        className="app-main"
        style={{ flex: 1, minWidth: 0, padding: '24px', boxSizing: 'border-box', overflowX: 'hidden', overflowY: 'auto' }}
      >
        <div className="no-print mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Syne, sans-serif' }}>
              Date Sheet Generator
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Build exam schedules by class and subject. Use Copy to fill the next day (Sundays can be skipped). Save each sheet with a clear name — it will appear under AI Actions for sending to parents or teachers.
            </p>
          </div>
          <button
            type="button"
            disabled={readOnly}
            onClick={newSheet}
            className="px-4 py-2 rounded-xl text-sm font-bold border"
            style={{ borderColor: '#e2e8f0', background: '#fff', color: '#0f172a' }}
          >
            + Create new date sheet
          </button>
        </div>

        {readOnly && (
          <div className="no-print mb-4 px-4 py-2 rounded-xl text-sm bg-amber-50 text-amber-900 border border-amber-200">
            Plan grace / expired — edit locked; print still works.
          </div>
        )}

        <div className="no-print grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6 max-w-full">
          <div className="bg-white rounded-2xl border p-4" style={{ borderColor: '#e2e8f0' }}>
            <h2 className="font-bold text-sm mb-3">Configuration</h2>
            {['schoolName', 'examSeries', 'subtitle'].map((k) => (
              <label key={k} className="block text-xs font-semibold text-slate-500 mb-2">
                {k === 'schoolName' ? 'School name' : k === 'examSeries' ? 'Exam series' : 'Subtitle'}
                <input
                  disabled={readOnly}
                  value={meta[k]}
                  onChange={(e) => setMeta({ ...meta, [k]: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </label>
            ))}
            <label className="block text-xs font-semibold text-slate-500 mb-2">
              School logo (optional — header)
              <input type="file" accept="image/*,.svg" disabled={readOnly} onChange={onLogo} className="mt-1 block w-full text-sm" />
            </label>
            {logoUrl && (
              <button type="button" className="text-xs text-rose-600 font-semibold mb-2" onClick={() => setLogoUrl('')}>
                Remove logo
              </button>
            )}
            <div className="text-xs font-semibold text-slate-500 mb-1">Watermark</div>
            <div className="flex flex-wrap gap-3 text-sm mb-2">
              {[
                { id: 'text', label: 'School name text' },
                { id: 'logo', label: 'Logo file' },
                { id: 'off', label: 'Off' },
              ].map((o) => (
                <label key={o.id} className="flex items-center gap-1.5">
                  <input type="radio" name="wm" checked={wmMode === o.id} onChange={() => setWmMode(o.id)} disabled={readOnly} />
                  {o.label}
                </label>
              ))}
            </div>
            {wmMode === 'logo' && (
              <input type="file" accept="image/*,.svg" disabled={readOnly} onChange={onWmLogo} className="block w-full text-sm mb-2" />
            )}
            <div className="flex flex-wrap gap-4 mt-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={checkClass} onChange={(e) => setCheckClass(e.target.checked)} />
                Class same-slot clash
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={checkTeacher} onChange={(e) => setCheckTeacher(e.target.checked)} />
                Teacher same-slot clash
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={skipSunday} onChange={(e) => setSkipSunday(e.target.checked)} />
                Copy row skips Sunday
              </label>
            </div>
          </div>

          <div className="bg-white rounded-2xl border p-4" style={{ borderColor: '#e2e8f0' }}>
            <h2 className="font-bold text-sm mb-2">Live conflicts</h2>
            <div className="flex gap-2 mb-3">
              <span className="px-3 py-1 rounded-lg text-sm font-bold bg-emerald-50 text-emerald-800">{rows.length} row(s)</span>
              <span className="px-3 py-1 rounded-lg text-sm font-bold bg-rose-50 text-rose-800">{conflicts.length} clash(es)</span>
            </div>
            {conflicts.length === 0 ? (
              <p className="text-sm text-slate-500">No clashes with current toggles.</p>
            ) : (
              <ul className="space-y-2 max-h-40 overflow-y-auto">
                {conflicts.map((c, i) => (
                  <li key={i} className="text-xs p-2 rounded-lg bg-rose-50 text-rose-900 border border-rose-100">
                    {c.text}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2 mt-4">
              <button type="button" disabled={readOnly} onClick={addRow} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#0284c7' }}>
                + Add blank entry
              </button>
            </div>
            <div className="flex flex-col gap-2 mt-3">
              <button type="button" disabled={readOnly} onClick={saveNamedSheet} className="w-full py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: '#0284c7' }}>Save Date Sheet</button>
              <button type="button" onClick={loadNamedSheet} className="w-full py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: '#0d9488' }}>Load Saved</button>
              <button type="button" onClick={printSheet} className="w-full py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: '#0f172a' }}>Print / Save PDF</button>
              <button
                type="button"
                disabled={readOnly}
                onClick={queueDateSheetToAI}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white"
                style={{ background: '#0284c7' }}
              >
                Queue to AI Actions
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-3">Save or Load a sheet first, then Queue to AI Actions to preview and Approve &amp; send (by phone + roll). Tip: Copy row adds the next day.</p>
          </div>
        </div>

        <div className="no-print bg-white rounded-2xl border p-4 mb-6 overflow-x-auto max-w-full" style={{ borderColor: '#e2e8f0' }}>
          <h2 className="font-bold text-sm mb-3">Exam entries</h2>
          <table className="w-full text-sm min-w-[920px]">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b">
                <th className="py-2">Date</th>
                <th>Day</th>
                <th>Session</th>
                <th>Subject</th>
                <th>Class</th>
                <th>Time</th>
                <th>Teacher</th>
                <th>Marks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2 pr-1">
                    <input type="date" disabled={readOnly} value={r.date} onChange={(e) => updateRow(r.id, 'date', e.target.value)} className="border rounded-lg px-2 py-1 w-[140px]" />
                  </td>
                  <td className="pr-1">
                    <input disabled value={r.day} className="border rounded-lg px-2 py-1 w-[100px] bg-slate-50" />
                  </td>
                  <td className="pr-1">
                    <select disabled={readOnly} value={r.session} onChange={(e) => updateRow(r.id, 'session', e.target.value)} className="border rounded-lg px-2 py-1">
                      {SESSIONS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="pr-1">
                    <select
                      disabled={readOnly}
                      value={r.subject}
                      onChange={(e) => updateRow(r.id, 'subject', e.target.value)}
                      className="border rounded-lg px-2 py-1 w-[140px] bg-white"
                      title="Select subject from Subjects module"
                    >
                      <option value="">Select subject</option>
                      {r.subject && !subjectOptions.includes(r.subject) && (
                        <option value={r.subject}>{r.subject}</option>
                      )}
                      {subjectOptions.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="pr-1">
                    <select
                      disabled={readOnly}
                      value={r.className}
                      onChange={(e) => updateRow(r.id, 'className', e.target.value)}
                      className="border rounded-lg px-2 py-1 w-[140px] bg-white"
                      title="Select class from Classes module"
                    >
                      <option value="">Select class</option>
                      {r.className && !classOptions.includes(r.className) && (
                        <option value={r.className}>{r.className}</option>
                      )}
                      {classOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                  <td className="pr-1">
                    <input disabled={readOnly} value={r.time} onChange={(e) => updateRow(r.id, 'time', e.target.value)} placeholder="9:00 AM" className="border rounded-lg px-2 py-1 w-[100px]" />
                  </td>
                  <td className="pr-1">
                    <input disabled={readOnly} value={r.teacher} onChange={(e) => updateRow(r.id, 'teacher', e.target.value)} placeholder="Optional" className="border rounded-lg px-2 py-1 w-[100px]" />
                  </td>
                  <td className="pr-1">
                    <input disabled={readOnly} value={r.marks} onChange={(e) => updateRow(r.id, 'marks', e.target.value)} placeholder="100" className="border rounded-lg px-2 py-1 w-[60px]" />
                  </td>
                  <td className="whitespace-nowrap">
                    <button type="button" disabled={readOnly} onClick={() => copyRow(r.id)} className="text-sky-700 text-xs font-bold mr-2">
                      Copy
                    </button>
                    <button type="button" disabled={readOnly} onClick={() => removeRow(r.id)} className="text-rose-600 text-xs font-bold">
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

                        <div className="sheet-print bg-white max-w-3xl mx-auto relative" style={{ border: '2px solid #0f172a', padding: 0, overflow: 'visible' }}>
          {wmMode === 'text' && meta.schoolName && (
            <div className="ds-watermark" aria-hidden>
              <span>{meta.schoolName}</span>
            </div>
          )}
          {wmMode === 'logo' && wmLogoUrl && (
            <div className="ds-watermark" aria-hidden>
              <img src={wmLogoUrl} alt="" />
            </div>
          )}
          <div className="sheet-print-inner">
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #0f172a' }}>
              <tbody>
                <tr>
                  <td colSpan={4} style={{ border: '2px solid #0f172a', padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      {logoUrl ? (
                        <img src={logoUrl} alt="" style={{ width: 64, height: 64, objectFit: 'contain', flexShrink: 0 }} />
                      ) : (
                        <div style={{ width: 64, height: 64, flexShrink: 0, border: '1px dashed #cbd5e1' }} />
                      )}
                      <div style={{ flex: 1, textAlign: 'center', paddingRight: logoUrl ? 64 : 0 }}>
                        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '0.03em', textTransform: 'uppercase' }}>
                          {meta.schoolName}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>{meta.examSeries}</div>
                        <div style={{ fontSize: 12, marginTop: 2, color: '#475569' }}>{meta.subtitle}</div>
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td colSpan={4} style={{ border: '2px solid #0f172a', height: 8, padding: 0 }} />
                </tr>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ border: '2px solid #0f172a', padding: '10px 6px', width: '18%', textAlign: 'center', fontSize: 13 }}>DATE</th>
                  <th style={{ border: '2px solid #0f172a', padding: '10px 6px', width: '18%', textAlign: 'center', fontSize: 13 }}>DAYS</th>
                  <th style={{ border: '2px solid #0f172a', padding: '10px 6px', textAlign: 'center', fontSize: 13 }}>SUBJECTS</th>
                  <th style={{ border: '2px solid #0f172a', padding: '10px 6px', width: '20%', textAlign: 'center', fontSize: 13 }}>TIME</th>
                </tr>
                {sorted
                  .filter((r) => r.subject || r.date)
                  .map((r) => (
                    <tr key={r.id}>
                      <td style={{ border: '2px solid #0f172a', padding: '10px 6px', textAlign: 'center', fontSize: 13, fontWeight: 600 }}>
                        {r.date ? new Date(r.date + 'T12:00:00').toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td style={{ border: '2px solid #0f172a', padding: '10px 6px', textAlign: 'center', fontSize: 13, fontWeight: 600, textTransform: 'uppercase' }}>
                        {r.day || '—'}
                      </td>
                      <td style={{ border: '2px solid #0f172a', padding: '10px 8px', textAlign: 'center', fontSize: 13, fontWeight: 700, textTransform: 'uppercase' }}>
                        {r.subject || '—'}
                        {r.className ? ` (${r.className})` : ''}
                      </td>
                      <td style={{ border: '2px solid #0f172a', padding: '10px 6px', textAlign: 'center', fontSize: 13, fontWeight: 600 }}>
                        {r.time || '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p style={{ fontSize: 11, color: '#64748b', textAlign: 'center', margin: '12px 8px' }}>
              Students must reach the centre 30 minutes before the paper. Mobile phones are not allowed.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
