import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import PageLayout from '../components/PageLayout'

const tabs = ['pending', 'sent', 'rejected', 'failed', 'all']

const TYPE_TABS = [
  { key: 'all', label: 'All types' },
  { key: 'fee_reminder', label: 'Fee reminders' },
  { key: 'absence_today', label: 'Absences' },
  { key: 'weekly_summary', label: 'Weekly reports' },
  { key: 'monthly_attendance', label: 'Monthly reports' },
  { key: 'teacher_message', label: 'Teacher messages' },
  { key: 'event_notice', label: 'Events' },
  { key: 'result_card', label: 'Results' },
  { key: 'date_sheet', label: 'Date Sheets' },
  { key: 'report_message', label: 'Reports' },
]

export default function AIActions() {
  const [status, setStatus] = useState('pending')
  const [typeFilter, setTypeFilter] = useState('all')
  const [actions, setActions] = useState([])
  const [usage, setUsage] = useState(null)
  const [settings, setSettings] = useState({})
  const [templates, setTemplates] = useState({ absence: '', fee: '', monthly: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [editId, setEditId] = useState(null)
  const [editBody, setEditBody] = useState('')
  const [selected, setSelected] = useState({})
  const [searchParams] = useSearchParams()
  const focus = searchParams.get('focus') || ''
  const [teachers, setTeachers] = useState([])
  const [teacherDraftId, setTeacherDraftId] = useState('')
  const [teacherDraftText, setTeacherDraftText] = useState('')
  const [classes, setClasses] = useState([])
  const [resultClassId, setResultClassId] = useState('')
  const [resultRoll, setResultRoll] = useState('')
  const [resultTeacherId, setResultTeacherId] = useState('')
  const [resultBusy, setResultBusy] = useState(false)
  const [resultMsg, setResultMsg] = useState('')
  const [resultPreview, setResultPreview] = useState(null)
  const [resultSendLog, setResultSendLog] = useState([])
  const [dateSheetsList, setDateSheetsList] = useState([])
  const [dsBusyId, setDsBusyId] = useState(null)
  const [dsMsg, setDsMsg] = useState('')
  const [dsPreviewId, setDsPreviewId] = useState(null)
  const [dsAudience, setDsAudience] = useState('parents') // parents | teachers | both
  const [dsClassFilter, setDsClassFilter] = useState('all')
  const focusHint =
    focus === 'fee'
      ? 'Opened from Insights: Generate (templates) for fee reminders, then Approve & send.'
      : focus === 'absence'
        ? 'Opened from Insights: Generate (templates) for today absences, then Approve & send.'
        : ''
  const h = () => ({ Authorization: `Bearer ${localStorage.getItem('authToken')}` })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await axios.get(`${API_BASE_URL}/ai/actions`, { params: { status }, headers: h() })
      setActions(res.data.actions || [])
      setUsage(res.data.usage || null)
      setSettings(res.data.settings || {})
      if (res.data.templates) setTemplates({
        absence: res.data.templates.absence || '',
        fee: res.data.templates.fee || '',
        monthly: res.data.templates.monthly || '',
      })
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (focus === 'event' || focus === 'teacher') {
      setTypeFilter(focus === 'teacher' ? 'teacher_message' : 'event_notice')
      setStatus('pending')
    } else if (focus === 'fee') setTypeFilter('fee_reminder')
    else if (focus === 'absence') setTypeFilter('absence_today')
  }, [focus])
  useEffect(() => {
    const sid = localStorage.getItem('schoolId')
    if (!sid) return
    axios.get(`${API_BASE_URL}/teachers/${sid}`).then((r) => {
      setTeachers(Array.isArray(r.data) ? r.data : r.data?.teachers || [])
    }).catch(() => setTeachers([]))
    axios.get(`${API_BASE_URL}/classes/${sid}`).then((r) => {
      setClasses(Array.isArray(r.data) ? r.data : r.data?.classes || [])
    }).catch(() => setClasses([]))
    try {
      const raw = JSON.parse(localStorage.getItem('se_datesheet_named') || '[]')
      setDateSheetsList(Array.isArray(raw) ? raw : [])
    } catch {
      setDateSheetsList([])
    }
  }, [])

  const refreshDateSheets = () => {
    try {
      const raw = JSON.parse(localStorage.getItem('se_datesheet_named') || '[]')
      setDateSheetsList(Array.isArray(raw) ? raw : [])
    } catch {
      setDateSheetsList([])
    }
  }

  const deleteDateSheet = (id) => {
    if (!window.confirm('Delete this saved date sheet?')) return
    const next = dateSheetsList.filter((x) => String(x.id) !== String(id))
    localStorage.setItem('se_datesheet_named', JSON.stringify(next))
    setDateSheetsList(next)
    setDsMsg('Date sheet deleted.')
    if (String(dsPreviewId) === String(id)) setDsPreviewId(null)
  }

  const buildDateSheetText = (sheet) => {
    const meta = sheet.meta || {}
    const rows = (sheet.rows || []).filter((r) => String(r.subject || '').trim() && String(r.date || '').trim())
    const byClass = {}
    rows.forEach((r) => {
      const c = String(r.className || 'Class').trim() || 'Class'
      if (!byClass[c]) byClass[c] = []
      byClass[c].push(r)
    })
    const lines = [
      'Assalam o alaikum dear parents / teachers,',
      '',
      '━━━━ DATE SHEET ━━━━',
      `School: ${meta.schoolName || 'School'}`,
      `Exam: ${meta.examSeries || sheet.name || 'Exams'}`,
      meta.subtitle ? `Note: ${meta.subtitle}` : '',
      '',
    ].filter((x) => x !== '')
    Object.keys(byClass).forEach((c) => {
      lines.push(`Class: ${c}`)
      lines.push('────────────────────')
      byClass[c]
        .slice()
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        .forEach((r, i) => {
          lines.push(`${i + 1}. ${r.subject || 'Subject'}`)
          lines.push(`   Date: ${r.date || '—'}${r.day ? ` (${r.day})` : ''}`)
          lines.push(`   Time: ${r.time || 'TBA'}${r.session ? ` · ${r.session}` : ''}`)
          if (r.marks) lines.push(`   Marks: ${r.marks}`)
          lines.push('')
        })
      lines.push('────────────────────')
      lines.push('')
    })
    lines.push('Please prepare according to this schedule.')
    lines.push('— School Admin (Synapse EduCore)')
    return { text: lines.join('\n'), classNames: Object.keys(byClass), rows }
  }

  const sendDateSheet = async (sheet) => {
    setDsBusyId(sheet.id)
    setDsMsg('')
    try {
      const { text: msg, classNames } = buildDateSheetText(sheet)
      if (!classNames.length) {
        setDsMsg('This sheet has no exam rows to send.')
        setDsBusyId(null)
        return
      }

      let targetClassNames = classNames
      if (dsClassFilter && dsClassFilter !== 'all') {
        const cName = (classes.find((c) => c._id === dsClassFilter)?.name || '').trim()
        if (cName) {
          const filtered = classNames.filter(
            (n) => n.toLowerCase() === cName.toLowerCase() || n.toLowerCase().includes(cName.toLowerCase().split(' ')[0])
          )
          if (filtered.length) targetClassNames = filtered
          else targetClassNames = [cName]
        }
      }

      let sent = 0
      let failed = 0
      const schoolId = localStorage.getItem('schoolId')

      // Parents: match contacts by linked students in target classes (or all)
      if (dsAudience === 'parents' || dsAudience === 'both') {
        let students = []
        try {
          const sr = await axios.get(`${API_BASE_URL}/students/${schoolId}`)
          students = Array.isArray(sr.data) ? sr.data : (sr.data?.students || [])
        } catch (_) {}
        const classIds = new Set()
        if (dsClassFilter && dsClassFilter !== 'all') {
          classIds.add(String(dsClassFilter))
        } else {
          targetClassNames.forEach((tn) => {
            const hit = classes.find((c) => {
              const cn = String(c.name || '').toLowerCase()
              const t = tn.toLowerCase()
              return cn === t || cn.includes(t) || t.includes(cn)
            })
            if (hit?._id) classIds.add(String(hit._id))
          })
        }
        const classStudents = students.filter((s) => {
          const cid = String(s.classSectionId?._id || s.classSectionId || '')
          if (classIds.size && cid) return classIds.has(cid)
          if (!classIds.size) return true
          const cname = String(s.classSectionId?.name || s.className || '').toLowerCase()
          return targetClassNames.some((t) => cname.includes(t.toLowerCase().split(' ')[0]))
        })

        const { data: contactsRes } = await axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'parent' } })
        const contacts = Array.isArray(contactsRes) ? contactsRes : (contactsRes?.contacts || [])
        const matched = new Set()
        for (const st of classStudents) {
          const phones = [st.phone, st.parentPhone, st.fatherPhone].filter(Boolean).map((p) => String(p).replace(/\D/g, ''))
          const roll = String(st.rollNumber || '').toLowerCase()
          const fname = String(st.fatherName || st.parentName || '').toLowerCase().split(/\s+/).filter(Boolean)[0] || ''
          const sname = String(st.name || '').toLowerCase().split(/\s+/).filter(Boolean)[0] || ''
          const contact = contacts.find((c) => {
            const id = String(c.participantId || c._id || '')
            if (matched.has(id)) return false
            const cPhone = String(c.phone || '').replace(/\D/g, '')
            const cName = (c.name || '').toLowerCase()
            const preview = (c.lastMessagePreview || '').toLowerCase()
            const linked = [c.studentId, c.linkedStudentId, ...(Array.isArray(c.studentIds) ? c.studentIds : [])].map(String)
            if (st._id && linked.includes(String(st._id))) return true
            if (cPhone && phones.some((p) => p && (p.endsWith(cPhone) || cPhone.endsWith(p)))) return true
            if (fname && fname.length > 2 && cName.includes(fname)) return true
            if (roll && (cName.includes(roll) || preview.includes(roll))) return true
            if (sname && sname.length > 2 && (cName.includes(sname) || preview.includes(sname))) return true
            return false
          })
          if (!contact) { failed += 1; continue }
          const pid = String(contact.participantId || contact._id || '')
          if (matched.has(pid)) continue
          matched.add(pid)
          try {
            const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
              participantType: contact.participantType || 'parent',
              participantId: contact.participantId,
            })
            const conversationId = openRes.data?.conversation?._id || openRes.data?.conversationId
            if (!conversationId) { failed += 1; continue }
            await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, { text: msg })
            sent += 1
          } catch {
            failed += 1
          }
        }
        // Fallback: if no student-linked matches, send to all parent contacts when All classes
        if (sent === 0 && dsClassFilter === 'all' && contacts.length) {
          for (const contact of contacts) {
            try {
              const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
                participantType: contact.participantType || 'parent',
                participantId: contact.participantId,
              })
              const conversationId = openRes.data?.conversation?._id || openRes.data?.conversationId
              if (!conversationId) { failed += 1; continue }
              await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, { text: msg })
              sent += 1
            } catch {
              failed += 1
            }
          }
        }
      }

      if (dsAudience === 'teachers' || dsAudience === 'both') {
        const { data: contactsRes } = await axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'teacher' } })
        const contacts = Array.isArray(contactsRes) ? contactsRes : (contactsRes?.contacts || [])
        const list = contacts.length ? contacts : teachers.map((t) => ({ participantType: 'teacher', participantId: t._id, name: t.name }))
        for (const contact of list) {
          try {
            const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
              participantType: contact.participantType || 'teacher',
              participantId: contact.participantId || contact._id,
            })
            const conversationId = openRes.data?.conversation?._id || openRes.data?.conversationId
            if (!conversationId) { failed += 1; continue }
            await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, { text: msg })
            sent += 1
          } catch {
            failed += 1
          }
        }
      }

      setDsMsg(`Date sheet "${sheet.name}" sent successfully: ${sent} delivered, ${failed} failed.`)
      setTypeFilter('date_sheet')
    } catch (err) {
      setDsMsg(err.response?.data?.error || 'Failed to send date sheet')
    } finally {
      setDsBusyId(null)
    }
  }

  const loadResultPreview = async () => {
    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) return
    if (!resultRoll.trim()) {
      setResultMsg('Enter a roll number to load the result preview.')
      setResultPreview(null)
      return
    }
    setResultBusy(true)
    setResultMsg('')
    setResultPreview(null)
    try {
      const { data } = await axios.get(`${API_BASE_URL}/exams/${schoolId}/student-report`, {
        params: { rollNumber: resultRoll.trim() },
      })
      const st = data.student || {}
      const subs = data.subjects || []
      const obtained = subs.reduce((a, s) => a + (Number(s.obtainedMarks) || 0), 0)
      const total = subs.reduce((a, s) => a + (Number(s.maximumMarks) || 0), 0)
      setResultPreview({
        name: st.name || '—',
        roll: st.rollNumber || resultRoll.trim(),
        className: st.className || '—',
        subjects: subs,
        obtained,
        total,
        pct: total > 0 ? ((obtained / total) * 100).toFixed(2) : '0.00',
        attendance: data.attendance?.rate,
        examName: subs[0]?.examName || '',
      })
      setResultMsg(`Loaded ${subs.length} subject(s) for ${st.name || resultRoll.trim()}. Review below, then Auto-send.`)
    } catch (err) {
      setResultMsg(err.response?.data?.error || 'Could not load result for this roll number.')
    } finally {
      setResultBusy(false)
    }
  }

  const sendResultToParentByRoll = async () => {
    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) return
    if (!resultRoll.trim() && !resultClassId) {
      setResultMsg('Enter a roll number, or select a class / All classes.')
      return
    }
    setResultBusy(true)
    setResultMsg('')
    try {
      const rolls = []
      if (resultRoll.trim()) {
        rolls.push(resultRoll.trim())
      } else if (resultClassId === 'all') {
        const { data } = await axios.get(`${API_BASE_URL}/students/${schoolId}`)
        const list = Array.isArray(data) ? data : data?.students || []
        list.forEach((s) => { if (s.rollNumber) rolls.push(String(s.rollNumber)) })
      } else if (resultClassId) {
        const { data } = await axios.get(`${API_BASE_URL}/students/${schoolId}`)
        const list = Array.isArray(data) ? data : data?.students || []
        list.filter((s) => String(s.classSectionId?._id || s.classSectionId) === resultClassId)
          .forEach((s) => { if (s.rollNumber) rolls.push(String(s.rollNumber)) })
      }
      if (!rolls.length) {
        setResultMsg('No students found for this selection.')
        setResultBusy(false)
        return
      }
      const { data: contactsRes } = await axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'parent' } })
      const contacts = Array.isArray(contactsRes) ? contactsRes : (contactsRes?.contacts || [])
      let sent = 0
      let failed = 0
      for (const roll of rolls) {
        try {
          const { data } = await axios.get(`${API_BASE_URL}/exams/${schoolId}/student-report`, { params: { rollNumber: roll } })
          const st = data.student || {}
          const name = st.name || 'student'
          const className = st.className || ''
          const subs = data.subjects || []
          const subjectLines = subs.length
            ? subs.map((s) => `• ${s.subject || 'Subject'}: ${s.obtainedMarks ?? 0}/${s.maximumMarks ?? 100}`)
            : ['• No subject marks found yet.']
          const obtained = subs.reduce((a, s) => a + (Number(s.obtainedMarks) || 0), 0)
          const total = subs.reduce((a, s) => a + (Number(s.maximumMarks) || 0), 0)
          const pct = total > 0 ? ((obtained / total) * 100).toFixed(2) : '0.00'
          const teacherName = teachers.find((t) => t._id === resultTeacherId)?.name
          const lines = [
            'Assalam o alaikum dear parents,',
            '',
            `Result card for ${name} (Roll ${roll}).`,
            className ? `Class: ${className}` : '',
            data.subjects?.[0]?.examName ? `Exam: ${data.subjects[0].examName}` : '',
            data.attendance?.rate != null ? `Attendance: ${data.attendance.rate}%` : '',
            teacherName ? `Class teacher: ${teacherName}` : '',
            '',
            'Marks:',
            ...subjectLines,
            '',
            `Total: ${obtained}/${total} · ${pct}%`,
            '',
            '— School Admin (Synapse EduCore)',
          ].filter(Boolean).join('\n')

          const nameToken = name.toLowerCase().split(/\s+/).filter(Boolean)[0] || ''
          const fatherToken = String(st.fatherName || st.parentName || st.guardianName || data.fatherName || '')
            .toLowerCase().split(/\s+/).filter(Boolean)[0] || ''
          const phones = [st.phone, st.parentPhone, st.fatherPhone, st.guardianPhone, data.parentPhone]
            .filter(Boolean).map((p) => String(p).replace(/\D/g, '')).filter((p) => p.length >= 7)
          const match = contacts.find((c) => {
            const cName = (c.name || '').toLowerCase()
            const preview = (c.lastMessagePreview || '').toLowerCase()
            const cPhone = String(c.phone || '').replace(/\D/g, '')
            const linkedIds = [c.studentId, c.linkedStudentId, ...(Array.isArray(c.studentIds) ? c.studentIds : []), ...(Array.isArray(c.linkedStudentIds) ? c.linkedStudentIds : [])].map(String)
            if (st._id && linkedIds.includes(String(st._id))) return true
            if (cPhone && phones.some((p) => p.endsWith(cPhone) || cPhone.endsWith(p))) return true
            if (fatherToken && fatherToken.length > 2 && cName.includes(fatherToken)) return true
            if (nameToken && nameToken.length > 2 && (cName.includes(nameToken) || preview.includes(nameToken))) return true
            if (roll && (cName.includes(String(roll).toLowerCase()) || preview.includes(String(roll).toLowerCase()) || String(c.rollNumber || '') === String(roll))) return true
            return false
          })
          if (!match) { failed += 1; continue }
          const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
            participantType: match.participantType || 'parent',
            participantId: match.participantId,
          })
          const conversationId = openRes.data?.conversation?._id || openRes.data?.conversationId
          if (!conversationId) { failed += 1; continue }
          await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, { text: lines })
          sent += 1
        } catch {
          failed += 1
        }
      }
      setResultMsg(`Results sent: ${sent}. Failed / no parent match: ${failed}. (Text only — PDF after R2.)`)
      if (sent > 0) {
        setResultSendLog((prev) => [
          {
            id: `local-${Date.now()}`,
            at: new Date().toISOString(),
            summary: resultRoll.trim()
              ? `Result text sent for roll ${resultRoll.trim()}${resultPreview?.name ? ` (${resultPreview.name})` : ''}`
              : `Result text sent (${sent} parent match${sent > 1 ? 'es' : ''})`,
            sent,
            failed,
            status: 'sent',
          },
          ...prev,
        ].slice(0, 50))
      }
      setTypeFilter('result_card')
      setStatus('all')
    } catch (err) {
      setResultMsg(err.response?.data?.error || 'Result send failed')
    } finally {
      setResultBusy(false)
    }
  }


  const polishOne = async (id) => {
    const action = actions.find((a) => String(a._id) === String(id))
    if (!action) {
      setMsg('Draft not found. Refresh and try again.')
      return
    }
    const original = String(action.body || '').trim()
    if (!original) {
      setMsg('This draft has no text to polish.')
      return
    }
    setBusy(true)
    setMsg('Polishing with AI…')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/${id}/polish`, {}, { headers: h() })
      if (res.data?.unchanged) {
        setMsg(res.data.message || 'AI kept the same wording. No tokens used.')
        return
      }
      const polished = String(res.data?.body || res.data?.draft?.body || '').trim()
      if (!polished) {
        setMsg(res.data?.error || 'AI returned empty text.')
        return
      }
      setMsg(res.data?.message || 'AI Polish applied. Review the text, then Approve & send.')
      setEditId(id)
      setEditBody(polished)
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || err.message || 'AI Polish failed')
    } finally {
      setBusy(false)
    }
  }

  const generateFees = async (useAi = false) => {
    setBusy(true); setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/generate`, { types: ['fee_reminder'], useAi }, { headers: h() })
      setMsg(`Fee drafts created: ${res.data.created}. Skipped ${res.data.skipped || 0} (no parent linked).`)
      setTypeFilter('fee_reminder'); setStatus('pending'); setSelected({}); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Fee generate failed') }
    finally { setBusy(false) }
  }

  const generateAbsences = async (useAi = false) => {
    setBusy(true); setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/generate`, { types: ['absence_today'], useAi }, { headers: h() })
      setMsg(`Absence drafts created: ${res.data.created}. Skipped ${res.data.skipped || 0} (no parent linked).`)
      setTypeFilter('absence_today'); setStatus('pending'); setSelected({}); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Absence generate failed') }
    finally { setBusy(false) }
  }

  const monthly = async () => {
    setBusy(true); setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/monthly`, {}, { headers: h() })
      const n = Number(res.data.created ?? 0)
      if (n > 0) {
        setMsg(`Monthly reports: ${n} draft(s) ready under Monthly reports → Pending. Approve to send.`)
      } else {
        setMsg(
          res.data.message && !/created/i.test(res.data.message)
            ? res.data.message
            : 'No monthly drafts created. Need: attendance records this month + student linked to a parent on SE Community.'
        )
      }
      setTypeFilter('monthly_attendance'); setStatus('pending'); setSelected({}); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Monthly failed') }
    finally { setBusy(false) }
  }

  const weekly = async () => {
    setBusy(true); setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/weekly`, {}, { headers: h() })
      const n = Number(res.data.created ?? 0)
      if (n > 0) {
        setMsg(`Weekly summaries: ${n} draft(s) ready under Weekly reports → Pending. Approve to send.`)
      } else {
        setMsg(
          res.data.message && !/created/i.test(res.data.message)
            ? res.data.message
            : 'No weekly drafts created. Need: absences in last 7 days + student linked to a parent on SE Community.'
        )
      }
      setTypeFilter('weekly_summary'); setStatus('pending'); setSelected({}); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Weekly failed') }
    finally { setBusy(false) }
  }

  const resolveParentAndSend = async (action) => {
    if (!action) return false
    const schoolId = localStorage.getItem('schoolId')
    const bodyText = String(action.body || '')
    const rollMatch = bodyText.match(/Roll\s*(\d+)/i) || bodyText.match(/\(Roll\s*(\d+)\)/i)
    const roll = String(action.rollNumber || action.studentRoll || action.meta?.rollNo || (rollMatch && rollMatch[1]) || '').trim()
    const sname = String(action.studentName || '').toLowerCase().split(/\s+/).filter(Boolean)[0] || ''
    let phones = [action.parentPhone]
      .filter(Boolean)
      .map((p) => String(p).replace(/\D/g, ''))
      .filter((p) => p.length >= 7)
    try {
      const { data: contactsRes } = await axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'parent' } })
      const contacts = Array.isArray(contactsRes) ? contactsRes : (contactsRes?.contacts || [])
      let students = []
      try {
        const sr = await axios.get(`${API_BASE_URL}/students/${schoolId}`)
        students = Array.isArray(sr.data) ? sr.data : (sr.data?.students || [])
      } catch (_) {}
      const st = students.find((s) => {
        if (action.studentId && String(s._id) === String(action.studentId)) return true
        if (roll && String(s.rollNumber || '') === roll) return true
        if (sname && String(s.name || '').toLowerCase().includes(sname)) return true
        return false
      })
      if (st) {
        ;[st.parentPhone, st.guardianPhone, st.fatherPhone, st.phone, st.contactPhone]
          .filter(Boolean)
          .forEach((p) => {
            const d = String(p).replace(/\D/g, '')
            if (d.length >= 7 && !phones.includes(d)) phones.push(d)
          })
      }
      const fatherToken = String(st?.fatherName || st?.parentName || st?.guardianName || action.parentName || '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)[0] || ''
      const match = contacts.find((c) => {
        const cName = (c.name || '').toLowerCase()
        const preview = (c.lastMessagePreview || '').toLowerCase()
        const cPhone = String(c.phone || '').replace(/\D/g, '')
        const linked = [
          c.studentId,
          c.linkedStudentId,
          ...(Array.isArray(c.studentIds) ? c.studentIds : []),
          ...(Array.isArray(c.linkedStudentIds) ? c.linkedStudentIds : []),
        ].map(String)
        if (st?._id && linked.includes(String(st._id))) return true
        if (action.studentId && linked.includes(String(action.studentId))) return true
        if (cPhone && phones.some((p) => p.endsWith(cPhone) || cPhone.endsWith(p))) return true
        if (fatherToken && fatherToken.length > 2 && cName.includes(fatherToken)) return true
        if (sname && sname.length > 2 && (cName.includes(sname) || preview.includes(sname))) return true
        if (roll && (cName.includes(roll) || preview.includes(roll))) return true
        return false
      })
      if (!match) return false
      const participantId = match.participantId || match._id
      if (!participantId) return false
      const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
        participantType: match.participantType || 'parent',
        participantId,
      })
      const conversationId =
        openRes.data?.conversation?._id ||
        openRes.data?.conversationId ||
        openRes.data?._id
      if (!conversationId) return false
      await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, {
        text: action.body || '',
      })
      try {
        await axios.post(
          `${API_BASE_URL}/ai/actions/${action._id}/approve`,
          { participantId, parentId: participantId },
          { headers: h() }
        )
      } catch (_) {
        try {
          await axios.patch(
            `${API_BASE_URL}/ai/actions/${action._id}`,
            { status: 'sent', parentId: participantId, parentName: match.name || '', parentPhone: match.phone || '' },
            { headers: h() }
          )
        } catch (_) {}
      }
      return true
    } catch {
      return false
    }
  }

  const approve = async (id) => {
    setBusy(true)
    try {
      const body = {}
      const cls = eventClassById[id]
      if (cls) body.classSectionId = cls
      try {
        const res = await axios.post(`${API_BASE_URL}/ai/actions/${id}/approve`, body, { headers: h() })
        setMsg(res.data?.message || 'Sent via SE Community')
        await load()
        return
      } catch (err) {
        const action = actions.find((a) => String(a._id) === String(id))
        const ok = await resolveParentAndSend(action)
        if (ok) {
          setMsg('Sent via SE Community (parent matched from contacts).')
          await load()
          return
        }
        const apiErr = err.response?.data?.error || err.response?.data?.message || ''
        setMsg(
          apiErr ||
            'Approve failed — no parent linked on SE Community for this student. Register the parent (same phone as student record), then try again.'
        )
      }
    } finally {
      setBusy(false)
    }
  }

  const reject = async (id) => {
    setBusy(true)
    try { await axios.post(`${API_BASE_URL}/ai/actions/${id}/reject`, {}, { headers: h() }); await load() }
    catch (err) { setMsg(err.response?.data?.error || 'Reject failed') }
    finally { setBusy(false) }
  }

  const saveEdit = async (id) => {
    setBusy(true)
    try {
      await axios.patch(`${API_BASE_URL}/ai/actions/${id}`, { body: editBody }, { headers: h() })
      setEditId(null); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Save failed') }
    finally { setBusy(false) }
  }

  const typeMatches = (t) => {
    if (typeFilter === 'all') return true
    if (t === typeFilter) return true
    if (typeFilter === 'weekly_summary' && (t === 'weekly' || t === 'weekly_summary')) return true
    if (typeFilter === 'monthly_attendance' && (t === 'monthly' || t === 'monthly_attendance' || t === 'monthly_report')) return true
    if (typeFilter === 'fee_reminder' && (t === 'fee' || t === 'fee_reminder')) return true
    if (typeFilter === 'absence_today' && (t === 'absence' || t === 'absence_today')) return true
    return false
  }
  const visibleActions = actions.filter((a) => typeMatches(a.type))
  const pendingIds = () => visibleActions.filter((a) => a.status === 'pending').map((a) => a._id)
  const selectAllPending = () => {
    const next = { ...selected }
    pendingIds().forEach((id) => { next[id] = true })
    setSelected(next)
  }
  const clearSelection = () => setSelected({})

  const bulkApprove = async () => {
    const ids = Object.keys(selected).filter((k) => selected[k])
    if (!ids.length) return
    setBusy(true)
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/approve-bulk`, { ids }, { headers: h() })
      setMsg(`Sent ${res.data.sent}, failed ${res.data.failed}`); setSelected({}); await load()
    } catch (err) { setMsg(err.response?.data?.error || 'Bulk failed') }
    finally { setBusy(false) }
  }


  const draftTeacher = async () => {
    if (!teacherDraftId) { setMsg('Select a teacher'); return }
    setBusy(true)
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/ask/action`, {
        action: 'draft_teacher_message',
        teacherId: teacherDraftId,
        text: teacherDraftText || undefined,
      }, { headers: h() })
      setMsg(res.data.message || 'Teacher draft created')
      setStatus('pending')
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || 'Teacher draft failed')
    } finally {
      setBusy(false)
    }
  }

  const saveTemplates = async () => {
    setBusy(true)
    try {
      const res = await axios.patch(`${API_BASE_URL}/ai/actions/templates`, templates, { headers: h() })
      setTemplates({
        absence: res.data.templates?.absence || '',
        fee: res.data.templates?.fee || '',
        monthly: res.data.templates?.monthly || '',
      })
      setMsg('School message templates saved — next Generate will use them.')
    } catch (err) {
      setMsg(err.response?.data?.error || 'Template save failed')
    } finally {
      setBusy(false)
    }
  }

  const saveSettings = async (patch) => {
    try {
      const res = await axios.patch(`${API_BASE_URL}/ai/actions/settings`, patch, { headers: h() })
      setSettings(res.data.settings || {})
      if (res.data.templates) setTemplates({
        absence: res.data.templates.absence || '',
        fee: res.data.templates.fee || '',
        monthly: res.data.templates.monthly || '',
      }); setMsg('Settings saved')
    } catch (err) { setMsg(err.response?.data?.error || 'Settings failed') }
  }

  const typeLabel = (t) => ({ fee_reminder: 'Fee', absence_today: 'Absence', weekly_summary: 'Weekly', monthly_attendance: 'Monthly', teacher_message: 'Teacher', event_notice: 'Event', result_card: 'Result', date_sheet: 'Date sheet', report_message: 'Report' }[t] || t)

  return (
    <PageLayout title="AI Actions">
      <div className="max-w-6xl mx-auto">
        <p className="text-sm mb-4" style={{ color: '#64748b' }}>
          Use the coloured buttons to <strong>generate drafts</strong> (fee, absence, weekly, monthly). Drafts stay <strong>Pending</strong> until you approve — then they send via SE Community chat. Scheduled jobs only create drafts; they never auto-send.
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          <button type="button" disabled={busy} onClick={() => generateFees(false)} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#0284c7' }}>Generate fee drafts</button>
          <button type="button" disabled={busy} onClick={() => generateAbsences(false)} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#0ea5e9' }}>Generate absence drafts</button>
          <button type="button" disabled={busy} onClick={weekly} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#7c3aed' }}>Generate weekly summaries</button>
          <button type="button" disabled={busy} onClick={monthly} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#059669' }}>Generate monthly reports</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">Generates today counts all four generate buttons. On each pending draft use <strong>AI Polish</strong> (uses token budget), then Approve &amp; send.</p>
        {usage && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="rounded-xl p-3 bg-white border text-sm"><div className="text-xs text-slate-500">Generates today (all 4 buttons)</div><div className="font-bold">{usage.generates}/{usage.generateLimit}</div></div>
            <div className="rounded-xl p-3 bg-white border text-sm"><div className="text-xs text-slate-500">Token budget (AI Polish / Ask AI)</div><div className="font-bold">{usage.tokensUsed}/{usage.tokenBudget}</div></div>
            <div className="rounded-xl p-3 bg-white border md:col-span-2 text-sm space-y-2">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.autoApproveTemplates} onChange={(e) => saveSettings({ autoApproveTemplates: e.target.checked })} /> Auto-approve templates only (no AI)</label>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.dailyAbsenceEnabled} onChange={(e) => saveSettings({ dailyAbsenceEnabled: e.target.checked })} /> Daily absence drafts enabled (schedule hour)</label>
              <div className="flex items-center gap-2 text-xs">Hour (0–23): <input type="number" min={0} max={23} value={settings.dailyAbsenceHour ?? 9} onChange={(e) => saveSettings({ dailyAbsenceHour: Number(e.target.value) })} className="w-16 border rounded px-1" /></div>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.monthlyReportEnabled} onChange={(e) => saveSettings({ monthlyReportEnabled: e.target.checked })} /> Monthly attendance reports enabled</label>
              <div className="flex flex-wrap gap-2 text-xs">Day of month: <input type="number" min={1} max={28} value={settings.monthlyReportDay ?? 1} onChange={(e) => saveSettings({ monthlyReportDay: Number(e.target.value) })} className="w-16 border rounded px-1" /> Hour: <input type="number" min={0} max={23} value={settings.monthlyReportHour ?? 10} onChange={(e) => saveSettings({ monthlyReportHour: Number(e.target.value) })} className="w-16 border rounded px-1" /></div>
            </div>
          </div>
        )}
        {focusHint && <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#ecfdf5', color: '#065f46' }}>{focusHint}</div>}

        <div className="bg-white rounded-2xl border p-4 mb-4" style={{ borderColor: '#e2e8f0' }}>
          <h2 className="font-bold text-sm mb-2">Teacher message draft</h2>
          <div className="flex flex-wrap gap-2 items-start">
            <select value={teacherDraftId} onChange={(e) => setTeacherDraftId(e.target.value)} className="text-sm px-2 py-2 rounded-xl border min-w-[200px]" style={{ borderColor: '#e2e8f0' }}>
              <option value="">Select teacher…</option>
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>{t.name || 'Teacher'}{t.phone ? ` (${t.phone})` : ''}</option>
              ))}
            </select>
            <textarea value={teacherDraftText} onChange={(e) => setTeacherDraftText(e.target.value)} rows={2} placeholder="Message text (optional)" className="flex-1 min-w-[200px] text-sm p-2 rounded-xl border" style={{ borderColor: '#e2e8f0' }} />
            <button type="button" disabled={busy || !teacherDraftId} onClick={draftTeacher} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#059669' }}>Draft for teacher</button>
          </div>
          <p className="text-xs mt-2 text-slate-500">Pending → Approve &amp; send → that teacher&apos;s SE Community chat.</p>
        </div>

        <div className="bg-white rounded-2xl border p-4 mb-4" style={{ borderColor: '#e2e8f0' }}>
          <h2 className="font-bold text-sm mb-2">Results → send to parents (SE)</h2>
          <p className="text-xs text-slate-500 mb-3">
            1) Enter roll and click <strong>Load result</strong> to preview. 2) Then <strong>Auto-send</strong> to the linked parent. Or choose a class / All classes to send to every linked parent (text only for now).
          </p>
          <div className="flex flex-wrap gap-2 items-center">
            <input
              value={resultRoll}
              onChange={(e) => { setResultRoll(e.target.value); setResultPreview(null) }}
              placeholder="Roll number"
              className="text-sm px-3 py-2 rounded-xl border min-w-[140px]"
              style={{ borderColor: '#e2e8f0' }}
            />
            <button type="button" disabled={resultBusy || !resultRoll.trim()} onClick={loadResultPreview} className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: '#0ea5e9' }}>
              {resultBusy ? 'Loading…' : 'Load result'}
            </button>
            <select value={resultClassId} onChange={(e) => setResultClassId(e.target.value)} className="text-sm px-2 py-2 rounded-xl border min-w-[180px]" style={{ borderColor: '#e2e8f0' }}>
              <option value="">Select class…</option>
              <option value="all">All classes</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.name || 'Class'}</option>
              ))}
            </select>
            <select value={resultTeacherId} onChange={(e) => setResultTeacherId(e.target.value)} className="text-sm px-2 py-2 rounded-xl border min-w-[180px]" style={{ borderColor: '#e2e8f0' }}>
              <option value="">Class teacher (optional)</option>
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>{t.name || 'Teacher'}</option>
              ))}
            </select>
            <button type="button" disabled={resultBusy} onClick={sendResultToParentByRoll} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#0284c7' }}>
              {resultBusy ? 'Sending…' : 'Auto-send result text'}
            </button>
          </div>
          {resultMsg && <p className="text-xs mt-2 font-semibold" style={{ color: '#0c4a6e' }}>{resultMsg}</p>}
          {resultPreview && (
            <div className="mt-3 p-3 rounded-xl border text-sm" style={{ borderColor: '#bae6fd', background: '#f0f9ff' }}>
              <div className="font-bold text-slate-800">{resultPreview.name} · Roll {resultPreview.roll}</div>
              <div className="text-xs text-slate-500 mt-0.5">Class: {resultPreview.className}{resultPreview.examName ? ` · ${resultPreview.examName}` : ''}{resultPreview.attendance != null ? ` · Attendance ${resultPreview.attendance}%` : ''}</div>
              <ul className="mt-2 space-y-0.5 text-slate-700">
                {(resultPreview.subjects || []).map((s, i) => (
                  <li key={i}>• {s.subject || 'Subject'}: {s.obtainedMarks ?? 0}/{s.maximumMarks ?? 100}</li>
                ))}
                {!(resultPreview.subjects || []).length && <li className="text-amber-700">No subject marks found yet — enter marks in Exams & Results first.</li>}
              </ul>
              <div className="mt-2 font-semibold">Total: {resultPreview.obtained}/{resultPreview.total} · {resultPreview.pct}%</div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border p-4 mb-4" style={{ borderColor: '#e2e8f0' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="font-bold text-sm">Date Sheets → send (SE)</h2>
            <button type="button" onClick={refreshDateSheets} className="text-xs font-semibold px-3 py-1.5 rounded-lg border" style={{ borderColor: '#e2e8f0' }}>Refresh list</button>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Saved sheets from Date Sheet Generator appear here. Preview, delete, or send to parents and/or teachers in one click.
          </p>
          <div className="flex flex-wrap gap-2 items-center mb-3">
            <select value={dsAudience} onChange={(e) => setDsAudience(e.target.value)} className="text-sm px-2 py-2 rounded-xl border" style={{ borderColor: '#e2e8f0' }}>
              <option value="parents">Send to parents</option>
              <option value="teachers">Send to teachers</option>
              <option value="both">Parents + teachers</option>
            </select>
            <select value={dsClassFilter} onChange={(e) => setDsClassFilter(e.target.value)} className="text-sm px-2 py-2 rounded-xl border min-w-[160px]" style={{ borderColor: '#e2e8f0' }}>
              <option value="all">All classes</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.name || 'Class'}</option>
              ))}
            </select>
          </div>
          {dsMsg && <p className="text-xs mb-2 font-semibold text-emerald-700">{dsMsg}</p>}
          {!dateSheetsList.length ? (
            <p className="text-sm text-slate-400 py-4 text-center">No saved date sheets yet. Open Date Sheet Generator, add entries, and click Save Date Sheet.</p>
          ) : (
            <ul className="space-y-2">
              {dateSheetsList.map((sheet) => {
                const rows = (sheet.rows || []).filter((r) => String(r.subject || '').trim())
                const classSet = [...new Set(rows.map((r) => String(r.className || '').trim()).filter(Boolean))]
                const open = String(dsPreviewId) === String(sheet.id)
                return (
                  <li key={sheet.id} className="rounded-xl border p-3" style={{ borderColor: '#e2e8f0' }}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-slate-800">{sheet.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {sheet.meta?.examSeries || '—'} · {classSet.length ? classSet.join(', ') : 'No class'} · {rows.length} subject(s)
                          {sheet.savedAt ? ` · ${new Date(sheet.savedAt).toLocaleString()}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setDsPreviewId(open ? null : sheet.id)} className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: '#e2e8f0' }}>
                          {open ? 'Hide' : 'Preview'}
                        </button>
                        <button type="button" disabled={dsBusyId === sheet.id} onClick={() => sendDateSheet(sheet)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-70" style={{ background: '#0284c7' }}>
                          {dsBusyId === sheet.id ? 'Sending…' : 'Send'}
                        </button>
                        <button type="button" onClick={() => deleteDateSheet(sheet.id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 border border-rose-200">
                          Delete
                        </button>
                      </div>
                    </div>
                    {open && (
                      <pre className="mt-2 text-xs whitespace-pre-wrap rounded-lg p-3 bg-slate-50 text-slate-700 max-h-48 overflow-auto">{buildDateSheetText(sheet).text}</pre>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {msg && <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#f0f9ff', color: '#0c4a6e' }}>{msg}</div>}
        <div className="flex flex-wrap gap-2 mb-3">
          {TYPE_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTypeFilter(t.key); setSelected({}) }}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold"
              style={{
                background: typeFilter === t.key ? '#0f172a' : '#fff',
                color: typeFilter === t.key ? '#fff' : '#475569',
                border: '1px solid #e2e8f0',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mb-4">
          {tabs.map((t) => (
            <button key={t} type="button" onClick={() => setStatus(t)} className="px-3 py-1.5 rounded-lg text-sm font-semibold capitalize" style={{ background: status === t ? '#0284c7' : '#fff', color: status === t ? '#fff' : '#475569', border: '1px solid #e2e8f0' }}>{t}</button>
          ))}
          {status === 'pending' && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button type="button" onClick={selectAllPending} className="px-3 py-1.5 rounded-lg text-sm font-semibold" style={{ background: '#f1f5f9', color: '#334155' }}>
                Select all
              </button>
              <button type="button" onClick={clearSelection} className="px-3 py-1.5 rounded-lg text-sm font-semibold" style={{ background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0' }}>
                Clear
              </button>
              <button type="button" disabled={busy} onClick={bulkApprove} className="px-3 py-1.5 rounded-lg text-sm font-bold text-white" style={{ background: '#059669' }}>
                Approve selected
              </button>
            </div>
          )}
        </div>
        <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
          {loading ? <div className="p-8 text-center text-slate-500">Loading…</div>
            : visibleActions.length === 0 ? (
              <div className="p-6">
                {(typeFilter === 'result_card' && resultSendLog.length > 0) ? (
                  <ul className="space-y-2">
                    {resultSendLog.map((row) => (
                      <li key={row.id} className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl border bg-emerald-50" style={{ borderColor: '#a7f3d0' }}>
                        <div>
                          <div className="text-sm font-semibold text-emerald-900">{row.summary}</div>
                          <div className="text-xs text-emerald-700 mt-0.5">
                            Sent {row.sent} · Failed {row.failed || 0} · {row.at ? new Date(row.at).toLocaleString() : ''}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-emerald-600 text-white shrink-0">SENT</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4 text-center text-slate-500">
                    {actions.length === 0
                      ? 'No drafts yet. Use the buttons above: Fee, Absence, Weekly, or Monthly.'
                      : `No ${TYPE_TABS.find((x) => x.key === typeFilter)?.label || 'items'} in this filter. Switch type tab or generate that report.`}
                  </div>
                )}
              </div>
            ) : (
              <ul className="divide-y">
                {visibleActions.map((a) => (
                  <li key={a._id} className="p-4 flex flex-wrap gap-3">
                    {a.status === 'pending' && <input type="checkbox" className="mt-1" checked={!!selected[a._id]} onChange={(e) => setSelected({ ...selected, [a._id]: e.target.checked })} />}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold mb-1"><span className="px-2 py-0.5 rounded-full mr-2" style={{ background: '#e0f2fe', color: '#0369a1' }}>{typeLabel(a.type)}</span>{a.status}</div>
                      <div className="text-sm font-semibold">{a.type === 'teacher_message' ? (a.teacherName || 'Teacher') : a.type === 'event_notice' ? (a.studentName || 'Event / announcement') : (a.studentName || '—')}{a.grade ? ` · Class ${a.grade}` : ''}{a.type === 'teacher_message' ? '' : (a.parentName ? ` → ${a.parentName}` : (a.type === 'event_notice' ? '' : ' → No parent'))}{a.parentPhone ? ` (${a.parentPhone})` : ''}</div>
                      {editId === a._id ? <textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} className="w-full mt-2 p-2 rounded-xl border text-sm" /> : <p className="text-sm mt-1 whitespace-pre-wrap" style={{ color: '#334155' }}>{a.body}</p>}
                      {a.error && <p className="text-xs text-red-600 mt-1">{a.error}</p>}
                      {a.type === 'event_notice' && a.status === 'pending' && (
                        <div className="mt-2">
                          <label className="text-xs text-slate-500 block mb-1">Send event to parents of:</label>
                          <select
                            className="w-full max-w-xs px-3 py-2 rounded-xl border text-sm"
                            value={eventClassById[a._id] || ''}
                            onChange={(e) => setEventClassById((m) => ({ ...m, [a._id]: e.target.value }))}
                          >
                            <option value="">Entire school (all parents with linked students)</option>
                            {classes.map((c) => (
                              <option key={c._id} value={c._id}>{c.name || c.grade || c._id}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                    {a.status === 'pending' && (
                      <div className="flex flex-col gap-2">
                        {editId === a._id ? <button type="button" onClick={() => saveEdit(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ background: '#0284c7' }}>Save</button>
                          : <button type="button" onClick={() => { setEditId(a._id); setEditBody(a.body) }} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#f1f5f9' }}>Edit</button>}
                        {a.status === 'pending' && (
                          <button type="button" disabled={busy} onClick={() => polishOne(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50" style={{ background: '#db2777' }}>AI Polish</button>
                        )}
                        <button type="button" disabled={busy} onClick={() => approve(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ background: '#059669' }}>Approve & send</button>
                        <button type="button" disabled={busy} onClick={() => reject(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#fef2f2', color: '#b91c1c' }}>Reject</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </div>
      </div>
    </PageLayout>
  )
}
