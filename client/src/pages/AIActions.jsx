import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import PageLayout from '../components/PageLayout'
import {
  fetchParentContacts,
  fetchStudents,
  findStudent,
  phonesFromStudent,
  matchParentContact,
  sendToParentContact,
  resolveAndSendToParent,
} from '../utils/seParentMatch'
import { planAllows } from '../utils/planAccess'
import { fetchSchoolInfo } from '../services/schoolApi'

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
  const [teacherSelected, setTeacherSelected] = useState({})
  const [teacherListOpen, setTeacherListOpen] = useState(false)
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
  /** Date sheet recipient picker (classes + teachers + SE counts) */
  const [dsPick, setDsPick] = useState(null) // { action, loading, classRows, teacherRows, sending, result }
  const [planFeatures, setPlanFeatures] = useState(null)
  const [schoolPlan, setSchoolPlan] = useState(null)
  const [planReady, setPlanReady] = useState(false)

  const focusHint =
    focus === 'fee'
      ? 'Opened from Insights: Generate (templates) for fee reminders, then Approve & send.'
      : focus === 'absence'
        ? 'Opened from Insights: Generate (templates) for today absences, then Approve & send.'
        : ''
  const h = () => ({ Authorization: `Bearer ${localStorage.getItem('authToken')}` })

  useEffect(() => {
    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) {
      setPlanReady(true)
      return
    }
    fetchSchoolInfo(schoolId)
      .then((res) => {
        if (res.data?.planFeatures) setPlanFeatures(res.data.planFeatures)
        if (res.data?.school?.plan) setSchoolPlan(res.data.school.plan)
        else if (res.data?.effectivePlan) setSchoolPlan(res.data.effectivePlan)
      })
      .catch(() => {})
      .finally(() => setPlanReady(true))
  }, [])

  const aiActionsAllowed = planFeatures == null
    ? true
    : planAllows(schoolPlan || 'starter', 'ai_actions', planFeatures)


  const load = useCallback(async () => {
    setLoading(true)
    setMsg('')
    try {
      const res = await axios.get(`${API_BASE_URL}/ai/actions`, { params: { status }, headers: h() })
      setActions(res.data.actions || [])
      const u = res.data.usage
      setUsage({
        generates: Number(u?.generates) || 0,
        generateLimit: Number(u?.generateLimit) || 0,
        tokensUsed: Number(u?.tokensUsed) || 0,
        tokenBudget: Number(u?.tokenBudget) || 0,
      })
      setSettings(res.data.settings || {})
      if (res.data.templates) setTemplates({
        absence: res.data.templates.absence || '',
        fee: res.data.templates.fee || '',
        monthly: res.data.templates.monthly || '',
      })
      // Only show upgrade banner when server says locked (CEO matrix off for this plan)
      // Banner only if school planFeatures explicitly deny AI Actions (CEO matrix).
      // Ignore server locked flag when client matrix says allowed (avoids stale/wrong 403 copy).
      const deniedByPlan = planFeatures != null && planFeatures.ai_actions === false
      if (deniedByPlan) {
        setMsg('This feature is not included in your current plan. Upgrade from Subscription.')
      } else {
        setMsg('')
      }
    } catch (err) {
      const data = err.response?.data
      const deniedByPlan = planFeatures != null && planFeatures.ai_actions === false
      if (deniedByPlan) {
        setMsg('This feature is not included in your current plan. Upgrade from Subscription.')
        setActions([])
      } else {
        // Never show "Standard plan or higher" when CEO matrix allows this plan
        setMsg(data?.code === 'PLAN_REQUIRED' ? '' : (data?.error || 'Failed to load drafts. Please try again.'))
      }
      // Keep usage chip usable even if list fails
      setUsage((prev) => prev || { generates: 0, generateLimit: 0, tokensUsed: 0, tokenBudget: 0 })
    } finally {
      setLoading(false)
    }
  }, [status, planFeatures])

  useEffect(() => { load() }, [load])

  // Reliable fallback: school/check embeds aiUsage (templates + token bag)
  useEffect(() => {
    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) return
    fetchSchoolInfo(schoolId)
      .then((res) => {
        const u = res.data?.aiUsage
        if (!u) return
        setUsage((prev) => {
          const need = !prev || (!prev.generateLimit && !prev.tokenBudget)
          if (!need && prev.generateLimit > 0) return prev
          return {
            generates: Number(u.generates) || 0,
            generateLimit: Number(u.generateLimit) || 0,
            tokensUsed: Number(u.tokensUsed) || 0,
            tokenBudget: Number(u.tokenBudget) || 0,
          }
        })
      })
      .catch(() => {})
  }, [])
  useEffect(() => {
    axios.get(`${API_BASE_URL}/ai/usage`, { headers: h() })
      .then((r) => {
        const u = r.data?.usage
        if (!u) return
        setUsage((prev) => ({
          generates: Number(prev?.generates ?? u.generates) || 0,
          generateLimit: Number(u.generateLimit ?? prev?.generateLimit) || 0,
          tokensUsed: Number(u.tokensUsed ?? prev?.tokensUsed) || 0,
          tokenBudget: Number(u.tokenBudget ?? prev?.tokenBudget) || 0,
        }))
      })
      .catch(() => {})
  }, [])
  // Module monthly limits (tests / date sheets / results) are shown on their own pages.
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
    // Do NOT delete from Date Sheet Generator storage (se_datesheet_named).
    // Only hide from this session list. Permanent delete: Date Sheet Generator → Load → manage there.
    if (!window.confirm('Remove this sheet from the AI Actions list only? (Date Sheet Generator copy is kept.)')) return
    const next = dateSheetsList.filter((x) => String(x.id) !== String(id))
    setDateSheetsList(next)
    setDsMsg('Removed from this list only. Generator saved sheets are unchanged.')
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
          targetClassNames = filtered.length ? filtered : [cName]
        }
      }

      const schoolId = localStorage.getItem('schoolId')
      const [contacts, students] = await Promise.all([fetchParentContacts(), fetchStudents(schoolId)])
      let queued = 0
      let skipped = 0
      const seenParents = new Set()

      if (dsAudience === 'parents' || dsAudience === 'both') {
        const classIds = new Set()
        if (dsClassFilter && dsClassFilter !== 'all') {
          classIds.add(String(dsClassFilter))
        } else {
          targetClassNames.forEach((tn) => {
            const hit = classes.find((c) => {
              const cn = String(c.name || '').toLowerCase()
              const tt = tn.toLowerCase()
              return cn === tt || cn.includes(tt) || tt.includes(cn)
            })
            if (hit?._id) classIds.add(String(hit._id))
          })
        }
        const classStudents = students.filter((s) => {
          const cid = String(s.classSectionId?._id || s.classSectionId || '')
          if (classIds.size && cid) return classIds.has(cid)
          if (!classIds.size) return true
          const cname = String(s.classSectionId?.name || s.className || '').toLowerCase()
          return targetClassNames.some((tt) => cname.includes(tt.toLowerCase().split(' ')[0]))
        })
        for (const st of classStudents) {
          const phones = phonesFromStudent(st)
          const contact = matchParentContact(contacts, { studentId: st._id, phones })
          if (!contact) {
            skipped += 1
            continue
          }
          const pid = String(contact.participantId || contact._id || '')
          if (pid && seenParents.has(pid)) continue
          if (pid) seenParents.add(pid)
          const body = [
            msg,
            '',
            `(For parent of ${st.name || 'student'} · Roll ${st.rollNumber || '—'})`,
          ].join('\n')
          try {
            await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
              type: 'date_sheet',
              body,
              studentId: st._id || null,
              studentName: st.name || '',
              grade: st.className || st.classSectionId?.name || '',
              parentId: contact.participantId || contact._id || null,
              parentName: contact.name || '',
              parentPhone: contact.phone || phones[0] || '',
              rollNumber: st.rollNumber || '',
              groupKey: `date_sheet:${sheet.id || sheet.name}:${pid || st._id}`,
              meta: { sheetId: sheet.id, sheetName: sheet.name, rollNo: st.rollNumber || '' },
            })
            queued += 1
          } catch {
            skipped += 1
          }
        }
      }

      if (dsAudience === 'teachers' || dsAudience === 'both') {
        try {
          const { data: tContacts } = await axios.get(`${API_BASE_URL}/community/contacts`, {
            params: { type: 'teacher' },
          })
          const tList = Array.isArray(tContacts) ? tContacts : tContacts?.contacts || []
          const roster = tList.length
            ? tList
            : teachers.map((tt) => ({
                participantType: 'teacher',
                participantId: tt._id,
                name: tt.name,
                phone: tt.phone,
              }))
          for (const contact of roster) {
            const pid = String(contact.participantId || contact._id || '')
            if (!pid || seenParents.has(`t:${pid}`)) continue
            seenParents.add(`t:${pid}`)
            try {
              await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
                type: 'date_sheet',
                body: msg,
                teacherId: pid,
                teacherName: contact.name || '',
                parentId: pid,
                parentName: contact.name || '',
                groupKey: `date_sheet_teacher:${sheet.id}:${pid}`,
                meta: { sheetId: sheet.id, sheetName: sheet.name, audience: 'teacher' },
              })
              queued += 1
            } catch {
              skipped += 1
            }
          }
        } catch (_) {}
      }

      setDsMsg(
        queued
          ? `Date sheet queued: ${queued} draft(s) in AI Actions → Pending. Approve & send. Skipped ${skipped} (no phone/SE link).`
          : `No drafts queued. Skipped ${skipped}. Register parents with student phone + roll, or check class filter.`
      )
      setTypeFilter('date_sheet')
      setStatus('pending')
      await load()
    } catch (err) {
      setDsMsg(err.response?.data?.error || 'Date sheet queue failed')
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
      const allStudents = await fetchStudents(schoolId)
      if (resultRoll.trim()) {
        rolls.push(resultRoll.trim())
      } else if (resultClassId === 'all') {
        allStudents.forEach((s) => {
          if (s.rollNumber) rolls.push(String(s.rollNumber))
        })
      } else if (resultClassId) {
        allStudents
          .filter((s) => String(s.classSectionId?._id || s.classSectionId) === resultClassId)
          .forEach((s) => {
            if (s.rollNumber) rolls.push(String(s.rollNumber))
          })
      }
      if (!rolls.length) {
        setResultMsg('No students found for this selection.')
        setResultBusy(false)
        return
      }
      const contacts = await fetchParentContacts()
      let queued = 0
      let skipped = 0
      for (const roll of rolls) {
        try {
          const { data } = await axios.get(`${API_BASE_URL}/exams/${schoolId}/student-report`, {
            params: { rollNumber: roll },
          })
          const st = data.student || findStudent(allStudents, { roll }) || {}
          const name = st.name || 'student'
          const className = st.className || ''
          const subs = data.subjects || []
          const subjectLines = subs.length
            ? subs.map((s) => `• ${s.subject || 'Subject'}: ${s.obtainedMarks ?? 0}/${s.maximumMarks ?? 100}`)
            : ['• No subject marks found yet.']
          const obtained = subs.reduce((a, s) => a + (Number(s.obtainedMarks) || 0), 0)
          const total = subs.reduce((a, s) => a + (Number(s.maximumMarks) || 0), 0)
          const pct = total > 0 ? ((obtained / total) * 100).toFixed(2) : '0.00'
          const teacherName = teachers.find((tt) => tt._id === resultTeacherId)?.name
          const lines = [
            'Assalam o alaikum dear parents,',
            '',
            `Result card for ${name} (Roll ${roll}).`,
            className ? `Class: ${className}` : '',
            '',
            'Marks:',
            ...subjectLines,
            '',
            `Total: ${obtained}/${total} (${pct}%)`,
            teacherName ? `Class teacher: ${teacherName}` : '',
            '',
            '— School Admin (Synapse EduCore)',
          ]
            .filter((x) => x !== '')
            .join('\n')

          const phones = phonesFromStudent(st)
          const match = matchParentContact(contacts, { studentId: st._id, phones })
          if (!match) {
            skipped += 1
            continue
          }
          await axios.post(`${API_BASE_URL}/ai/actions/queue`, {
            type: 'result_card',
            body: lines,
            studentId: st._id || null,
            studentName: name,
            grade: className,
            parentId: match.participantId || match._id || null,
            parentName: match.name || '',
            parentPhone: match.phone || phones[0] || '',
            rollNumber: roll,
            groupKey: `result_card:${st._id || roll}`,
            meta: { rollNo: roll },
          })
          queued += 1
        } catch {
          skipped += 1
        }
      }
      setResultMsg(
        `Queued ${queued} result draft(s) in AI Actions → Pending. Skipped ${skipped} (no marks or no SE parent phone). Approve & send from the list below.`
      )
      if (queued > 0) {
        setResultSendLog((prev) =>
          [
            {
              id: `local-${Date.now()}`,
              at: new Date().toISOString(),
              summary: resultRoll.trim()
                ? `Result queued for roll ${resultRoll.trim()}`
                : `Result queued for ${queued} student(s)`,
              sent: queued,
              failed: skipped,
              status: 'queued',
            },
            ...prev,
          ].slice(0, 50)
        )
      }
      setTypeFilter('result_card')
      setStatus('pending')
      await load()
    } catch (err) {
      setResultMsg(err.response?.data?.error || 'Result queue failed')
    } finally {
      setResultBusy(false)
    }
  }

  /** Send one pending action to SE chat using parentId first, then phone/studentId */
  const markActionSent = async (action, contact = {}) => {
    const participantId = contact.participantId || contact._id || action.parentId || null
    try {
      await axios.post(
        `${API_BASE_URL}/ai/actions/${action._id}/approve`,
        { participantId, parentId: participantId, skipSend: true, clientDelivered: true },
        { headers: h() }
      )
      return true
    } catch (_) {
      try {
        await axios.patch(
          `${API_BASE_URL}/ai/actions/${action._id}`,
          {
            status: 'sent',
            parentId: participantId,
            parentName: contact.name || action.parentName || '',
            parentPhone: contact.phone || action.parentPhone || '',
          },
          { headers: h() }
        )
        return true
      } catch {
        return false
      }
    }
  }

  const deliverActionToSe = async (action) => {
    if (!action) throw new Error('Draft not found')
    let text = String(action.body || '').trim()
    if (!text) throw new Error('Draft has no message text')
    const schoolId = localStorage.getItem('schoolId')
    const meta = action.meta || {}

    // PDF for date sheet / result / report — attach file instead of long text body
    let media = null
    if (['date_sheet', 'result_card', 'report_message'].includes(action.type)) {
      try {
        let principalSig = meta.principalSig || ''
        let teacherSig = meta.teacherSig || ''
        try {
          const s = JSON.parse(localStorage.getItem('vends_signatures') || '{}')
          if (!principalSig) principalSig = s.principal || ''
          if (!teacherSig) teacherSig = s.teacher || ''
        } catch (_) {}
        const { data: pdf } = await axios.post(
          `${API_BASE_URL}/ai/actions/build-pdf`,
          {
            type: action.type,
            body: text,
            studentName: action.studentName,
            grade: action.grade,
            meta: {
              ...meta,
              studentName: action.studentName || meta.studentName,
              className: action.grade || meta.className,
              sheetName: meta.sheetName || action.studentName,
              fatherName: meta.fatherName || '',
              remarks: meta.remarks || '',
              principalSig,
              teacherSig,
            },
          },
          { headers: h() }
        )
        if (pdf?.dataUrl) {
          media = { mediaType: 'file', mediaData: pdf.dataUrl, fileName: pdf.fileName || 'document.pdf' }
          if (pdf.caption) text = pdf.caption
        }
      } catch (e) {
        const errMsg = e?.response?.data?.error || e.message || 'PDF build failed'
        console.error('PDF build failed', errMsg)
        throw new Error(
          `PDF ban nahi hui: ${errMsg}. Testing backend pe latest dev deploy + pdfkit install check karo. Text-only send band hai is type ke liye.`
        )
      }
      if (!media) {
        throw new Error('PDF response empty — backend /ai/actions/build-pdf check karo (dev branch).')
      }
    }

    if (action.type === 'date_sheet' && (meta.fanOut || !action.parentId)) {
      const audience = meta.audience || 'parents'
      const classNames = Array.isArray(meta.classNames)
        ? meta.classNames
        : String(meta.classScope || action.grade || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
      let sent = 0
      let failed = 0
      const seen = new Set()

      if (audience === 'parents' || audience === 'both') {
        const [contacts, students] = await Promise.all([fetchParentContacts(), fetchStudents(schoolId)])
        const targets = students.filter((s) => {
          if (!classNames.length) return true
          const cname = String(s.classSectionId?.name || s.className || s.grade || '')
            .toLowerCase()
            .trim()
            .replace(/\s*\([^)]*\)\s*$/, '')
          return classNames.some((cn) => {
            const n = String(cn).toLowerCase().trim()
            return (
              cname === n ||
              cname.includes(n) ||
              n.includes(cname) ||
              cname.split(' - ')[0] === n.split(' - ')[0]
            )
          })
        })
        for (const st of targets) {
          const phones = phonesFromStudent(st)
          const contact = matchParentContact(contacts, { studentId: st._id, phones })
          if (!contact) {
            failed += 1
            continue
          }
          const pid = String(contact.participantId || contact._id || '')
          if (pid && seen.has(pid)) continue
          if (pid) seen.add(pid)
          try {
            await sendToParentContact(contact, text, media)
            sent += 1
          } catch {
            failed += 1
          }
        }
      }

      if (audience === 'teachers' || audience === 'both') {
        try {
          const { data: tContacts } = await axios.get(`${API_BASE_URL}/community/contacts`, {
            params: { type: 'teacher' },
          })
          const tList = Array.isArray(tContacts) ? tContacts : tContacts?.contacts || []
          const roster =
            tList.length > 0
              ? tList
              : (teachers || []).map((tt) => ({
                  participantType: 'teacher',
                  participantId: tt._id,
                  name: tt.name,
                }))
          for (const contact of roster) {
            const pid = String(contact.participantId || contact._id || '')
            if (!pid || seen.has(`t:${pid}`)) continue
            seen.add(`t:${pid}`)
            try {
              await sendToParentContact(
                { ...contact, participantType: 'teacher', participantId: pid },
                text,
                media
              )
              sent += 1
            } catch {
              failed += 1
            }
          }
        } catch (_) {}
      }

      if (sent === 0) {
        throw new Error(
          `No recipients reached (${failed} skipped). Link parents on SE with student phone + roll for class: ${classNames.join(', ') || '—'}.`
        )
      }
      await markActionSent(action, {})
      setMsg(`Date sheet sent to ${sent} chat(s). Failed/skipped: ${failed}.`)
      return { ok: true, how: 'date_sheet_fanout', sent, failed }
    }

    // Teacher message → SE teacher chat (never parent matcher)
    if (action.type === 'teacher_message' || action.teacherId || meta.audience === 'teacher') {
      const teacherId = action.teacherId || action.parentId
      if (!teacherId) {
        throw new Error('No teacher linked on this draft. Create the draft again from Teacher message.')
      }
      try {
        await sendToParentContact(
          {
            participantId: teacherId,
            participantType: 'teacher',
            name: action.teacherName || action.parentName || 'Teacher',
            phone: action.parentPhone || '',
          },
          text
        )
      } catch (err) {
        throw new Error(
          err?.response?.data?.error ||
            err.message ||
            'Could not open teacher SE chat. Teacher must exist in Teachers module (phone helps matching).'
        )
      }
      await markActionSent(action, {
        participantId: teacherId,
        name: action.teacherName || action.parentName || '',
        phone: action.parentPhone || '',
      })
      return { ok: true, how: 'teacherId' }
    }

    if (action.parentId) {
      await sendToParentContact(
        {
          participantId: action.parentId,
          participantType: 'parent',
          name: action.parentName,
          phone: action.parentPhone,
        },
        text,
        media
      )
      await markActionSent(action, {
        participantId: action.parentId,
        name: action.parentName,
        phone: action.parentPhone,
      })
      return { ok: true, how: 'parentId' }
    }

    const bodyText = text
    const rollMatch = bodyText.match(/Roll\s*(\d+)/i) || bodyText.match(/\(Roll\s*(\d+)\)/i)
    const roll = String(
      action.rollNumber || action.studentRoll || meta.rollNo || (rollMatch && rollMatch[1]) || ''
    ).trim()
    const result = await resolveAndSendToParent({
      schoolId,
      studentId: action.studentId,
      roll,
      text,
    })
    if (!result.ok) {
      throw new Error(
        'No SE parent chat for this draft. Parent must register with this student phone + roll.'
      )
    }
    await markActionSent(action, result.contact)
    return { ok: true, how: 'resolved' }
  }


  const classNameKey = (s) =>
    String(s.classSectionId?.name || s.className || s.grade || '')
      .trim()
      .replace(/\s*\([^)]*\)\s*$/, '')

  const openDateSheetPicker = async (action) => {
    setDsPick({
      action,
      loading: true,
      classRows: [],
      teacherRows: [],
      sending: false,
      result: null,
      classDropOpen: false,
      teacherDropOpen: false,
    })
    const schoolId = localStorage.getItem('schoolId')
    const meta = action.meta || {}
    const sheetClasses = Array.isArray(meta.classNames)
      ? meta.classNames.map((x) => String(x).trim()).filter(Boolean)
      : String(action.grade || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
    try {
      const [contacts, students, classRes, teacherRes, tContactsRes] = await Promise.all([
        fetchParentContacts(),
        fetchStudents(schoolId),
        axios.get(`${API_BASE_URL}/classes/${schoolId}`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE_URL}/teachers/${schoolId}`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'teacher' } }).catch(() => ({ data: [] })),
      ])
      const moduleClasses = Array.isArray(classRes.data) ? classRes.data : classRes.data?.classes || []
      const moduleTeachers = Array.isArray(teacherRes.data) ? teacherRes.data : teacherRes.data?.teachers || []
      const tContacts = Array.isArray(tContactsRes.data)
        ? tContactsRes.data
        : tContactsRes.data?.contacts || []

      // Always list every class from Classes module (admin can select any)
      const moduleNames = moduleClasses
        .map((c) => String(c.name || c.className || '').trim())
        .filter(Boolean)
      const names = moduleNames.length ? moduleNames : sheetClasses

      const classRows = names.map((name) => {
        const n = name.toLowerCase()
        const inClass = (students || []).filter((s) => {
          const c = classNameKey(s).toLowerCase()
          return c === n || c.includes(n) || n.includes(c)
        })
        let seLinked = 0
        const linkedParentIds = new Set()
        for (const st of inClass) {
          const contact = matchParentContact(contacts, {
            studentId: st._id,
            phones: phonesFromStudent(st),
          })
          if (contact) {
            seLinked += 1
            const pid = String(contact.participantId || contact._id || '')
            if (pid) linkedParentIds.add(pid)
          }
        }
        return {
          name,
          totalStudents: inClass.length,
          seLinkedStudents: seLinked,
          uniqueParents: linkedParentIds.size,
          selected: true,
        }
      })

      // Teachers from Teachers module; SE contact id if available
      const teacherRows = moduleTeachers.map((tt) => {
        const id = String(tt._id)
        const se = tContacts.find(
          (c) =>
            String(c.participantId || c._id || '') === id ||
            (c.phone && tt.phone && String(c.phone).replace(/\D/g, '').endsWith(String(tt.phone).replace(/\D/g, '').slice(-10)))
        )
        return {
          id,
          name: tt.name || 'Teacher',
          phone: tt.phone || se?.phone || '',
          hasSe: !!se,
          seId: se ? String(se.participantId || se._id) : id,
          selected: true,
        }
      })

      setDsPick({
        action,
        loading: false,
        classRows,
        teacherRows,
        sending: false,
        result: null,
        classDropOpen: true,
        teacherDropOpen: false,
      })
    } catch (err) {
      setDsPick(null)
      setMsg(err.response?.data?.error || err.message || 'Could not load recipients')
    }
  }

  const sendDateSheetFromPicker = async () => {
    if (!dsPick?.action) return
    const action = dsPick.action
    let text = String(action.body || '').trim()
    if (!text) {
      setMsg('Draft has no message text')
      return
    }
    const selectedClasses = (dsPick.classRows || []).filter((r) => r.selected).map((r) => r.name)
    const selectedTeachers = (dsPick.teacherRows || []).filter((r) => r.selected && r.id)
    if (!selectedClasses.length && !selectedTeachers.length) {
      setMsg('Select at least one class or teacher.')
      return
    }
    setDsPick((p) => (p ? { ...p, sending: true, result: null } : p))
    const schoolId = localStorage.getItem('schoolId')
    let parentSent = 0
    let parentFail = 0
    let parentNoSe = 0
    let teacherSent = 0
    let teacherFail = 0
    const seen = new Set()

    try {
      // Build PDF once for whole fan-out (same attachment for all recipients)
      let media = null
      try {
        const { data: pdf } = await axios.post(
          `${API_BASE_URL}/ai/actions/build-pdf`,
          {
            type: 'date_sheet',
            body: text,
            studentName: action.studentName,
            grade: action.grade,
            meta: {
              ...(action.meta || {}),
              sheetName: action.meta?.sheetName || action.studentName || 'Date Sheet',
              classNames: selectedClasses,
            },
          },
          { headers: h() }
        )
        if (pdf?.dataUrl) {
          media = { mediaType: 'file', mediaData: pdf.dataUrl, fileName: pdf.fileName || 'DateSheet.pdf' }
          if (pdf.caption) text = pdf.caption
        } else {
          throw new Error('PDF empty')
        }
      } catch (e) {
        throw new Error(
          e?.response?.data?.error || e.message || 'Date sheet PDF ban nahi hui — text-only send band hai'
        )
      }

      if (selectedClasses.length) {
        const [contacts, students] = await Promise.all([fetchParentContacts(), fetchStudents(schoolId)])
        const targets = (students || []).filter((s) => {
          const c = classNameKey(s).toLowerCase()
          return selectedClasses.some((cn) => {
            const n = String(cn).toLowerCase()
            return c === n || c.includes(n) || n.includes(c)
          })
        })
        for (const st of targets) {
          const contact = matchParentContact(contacts, {
            studentId: st._id,
            phones: phonesFromStudent(st),
          })
          if (!contact) {
            parentNoSe += 1
            continue
          }
          const pid = String(contact.participantId || contact._id || '')
          if (pid && seen.has(pid)) continue
          if (pid) seen.add(pid)
          try {
            await sendToParentContact(contact, text, media)
            parentSent += 1
          } catch {
            parentFail += 1
          }
        }
      }

      for (const t of selectedTeachers) {
        const tid = t.seId || t.id
        if (seen.has(`t:${tid}`)) continue
        seen.add(`t:${tid}`)
        try {
          await sendToParentContact(
            {
              participantId: tid,
              participantType: 'teacher',
              name: t.name,
              phone: t.phone,
            },
            text,
            media
          )
          teacherSent += 1
        } catch {
          teacherFail += 1
        }
      }

      const totalSent = parentSent + teacherSent
      if (totalSent > 0) {
        await markActionSent(action, {})
      }

      const result = {
        parentSent,
        parentFail,
        parentNoSe,
        teacherSent,
        teacherFail,
        totalSent,
      }
      setDsPick((p) => (p ? { ...p, sending: false, result } : p))
      setMsg(
        `Date sheet sent: ${totalSent} chat(s). Parents OK ${parentSent}, no SE link ${parentNoSe}, failed ${parentFail}. Teachers OK ${teacherSent}, failed ${teacherFail}.`
      )
      await load()
    } catch (err) {
      setDsPick((p) => (p ? { ...p, sending: false } : p))
      setMsg(err.message || 'Send failed')
    }
  }

  const approve = async (id) => {
    setBusy(true)
    setMsg('')
    try {
      const action = actions.find((a) => String(a._id) === String(id))
      if (!action) {
        setMsg('Draft not found — refresh the list.')
        return
      }
      // Prefer client SE delivery (works for result_card / date_sheet even if backend approve lags)
      try {
        await deliverActionToSe(action)
        setMsg('Sent via SE Community chat.')
        await load()
        return
      } catch (seErr) {
        // Last try: backend-only approve (fee/absence legacy)
        try {
          const body = {}
          const cls = eventClassById[id]
          if (cls) body.classSectionId = cls
          if (action.parentId) body.parentId = action.parentId
          const res = await axios.post(`${API_BASE_URL}/ai/actions/${id}/approve`, body, { headers: h() })
          setMsg(res.data?.message || 'Sent via SE Community')
          await load()
          return
        } catch (apiErr) {
          setMsg(
            seErr.message ||
              apiErr.response?.data?.error ||
              apiErr.response?.data?.message ||
              'Approve & send failed'
          )
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const generateFees = async (useAi = false) => {
    setBusy(true)
    setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/generate`, { types: ['fee_reminder'], useAi }, { headers: h() })
      if (res.data.usage) setUsage(res.data.usage)
      setMsg(`Fee drafts created: ${res.data.created ?? 0}. Skipped ${res.data.skipped || 0} (no parent linked).`)
      setTypeFilter('fee_reminder')
      setStatus('pending')
      setSelected({})
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || 'Fee generate failed')
    } finally {
      setBusy(false)
    }
  }

  const generateAbsences = async (useAi = false) => {
    setBusy(true)
    setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/generate`, { types: ['absence_today'], useAi }, { headers: h() })
      if (res.data.usage) setUsage(res.data.usage)
      setMsg(`Absence drafts created: ${res.data.created ?? 0}. Skipped ${res.data.skipped || 0} (no parent linked).`)
      setTypeFilter('absence_today')
      setStatus('pending')
      setSelected({})
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || 'Absence generate failed')
    } finally {
      setBusy(false)
    }
  }

  const weekly = async () => {
    setBusy(true)
    setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/weekly`, {}, { headers: h() })
      if (res.data.usage) setUsage(res.data.usage)
      const n = Number(res.data.created ?? 0)
      if (n > 0) {
        setMsg(`Weekly summaries: ${n} draft(s) ready under Weekly reports → Pending. Approve to send.`)
      } else {
        setMsg(
          res.data.message && !/created/i.test(String(res.data.message))
            ? res.data.message
            : 'No weekly drafts created. Need: absences in last 7 days + student linked to a parent on SE Community.'
        )
      }
      setTypeFilter('weekly_summary')
      setStatus('pending')
      setSelected({})
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || 'Weekly failed')
    } finally {
      setBusy(false)
    }
  }

  const monthly = async () => {
    setBusy(true)
    setMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/ai/actions/monthly`, {}, { headers: h() })
      if (res.data.usage) setUsage(res.data.usage)
      const n = Number(res.data.created ?? 0)
      if (n > 0) {
        setMsg(`Monthly reports: ${n} draft(s) ready under Monthly reports → Pending. Approve to send.`)
      } else {
        setMsg(
          res.data.message && !/created/i.test(String(res.data.message))
            ? res.data.message
            : 'No monthly drafts created. Need: attendance this month + student linked to a parent on SE Community.'
        )
      }
      setTypeFilter('monthly_attendance')
      setStatus('pending')
      setSelected({})
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || 'Monthly failed')
    } finally {
      setBusy(false)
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
      const res = await axios.post(
        `${API_BASE_URL}/ai/ask`,
        {
          question:
            'You are rewriting a message a school will send to one parent in chat.\n' +
            'Rules:\n' +
            '- Keep every fact (student name, roll, class, subjects, marks, dates, fees, attendance).\n' +
            '- Reply with ONLY the parent message body.\n' +
            '- Do NOT add school statistics, live snapshots, student counts, teacher counts, pending fee totals, or admin notes.\n' +
            '- Do NOT add markdown fences or a title.\n\n' +
            'Message to improve:\n---\n' +
            original +
            '\n---',
          webSearch: false,
        },
        { headers: h() }
      )
      let polished = String(res.data?.answer || res.data?.text || '').trim()
      polished = polished.replace(/^```[\s\S]*?\n/, '').replace(/\n```$/, '').trim()
      polished = polished
        .replace(/\n*Live school snapshot[\s\S]*$/i, '')
        .replace(/\n*[-•]\s*Students:\s*\d+[\s\S]*$/i, '')
        .replace(/\n*Pending fee[\s\S]*$/i, '')
        .trim()
      if (!polished || polished.length < 20) {
        setMsg(res.data?.error || 'AI returned empty text. Check API keys / token budget.')
        return
      }
      await axios.patch(`${API_BASE_URL}/ai/actions/${id}`, { body: polished }, { headers: h() })
      setMsg('AI Polish applied. Review the text, then Approve & send.')
      setEditId(id)
      setEditBody(polished)
      await load()
    } catch (err) {
      setMsg(err.response?.data?.error || err.message || 'AI Polish failed')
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
    if (typeFilter === 'result_card' && (t === 'result' || t === 'result_card')) return true
    if (typeFilter === 'date_sheet' && (t === 'date_sheet' || t === 'datesheet')) return true
    if (typeFilter === 'report_message' && (t === 'report' || t === 'report_message')) return true
    if (typeFilter === 'teacher_message' && (t === 'teacher' || t === 'teacher_message')) return true
    if (typeFilter === 'event_notice' && (t === 'event' || t === 'event_notice')) return true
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
    if (!ids.length) {
      setMsg('Select one or more pending drafts first.')
      return
    }
    setBusy(true)
    setMsg('')
    let sent = 0
    let failed = 0
    for (const id of ids) {
      const action = actions.find((a) => String(a._id) === String(id))
      try {
        await deliverActionToSe(action)
        sent += 1
      } catch {
        failed += 1
      }
    }
    setMsg(`Sent ${sent}, failed ${failed}.`)
    setSelected({})
    await load()
    setBusy(false)
  }


  const draftTeacher = async () => {
    const ids = Object.keys(teacherSelected).filter((id) => teacherSelected[id])
    const single = teacherDraftId ? [teacherDraftId] : []
    const teacherIds = ids.length ? ids : single
    if (!teacherIds.length) {
      setMsg('Select at least one teacher (use Select all teachers or tick names).')
      return
    }
    setBusy(true)
    let created = 0
    let failed = 0
    const errors = []
    try {
      for (const tid of teacherIds) {
        try {
          await axios.post(
            `${API_BASE_URL}/ai/ask/action`,
            {
              action: 'draft_teacher_message',
              teacherId: tid,
              text: teacherDraftText || undefined,
            },
            { headers: h() }
          )
          created += 1
        } catch (err) {
          failed += 1
          errors.push(err.response?.data?.error || err.message)
        }
      }
      setMsg(
        `Teacher drafts: ${created} created, ${failed} failed.` +
          (errors[0] ? ` (${errors[0]})` : '') +
          ' Open Teacher messages → Approve & send.'
      )
      setTypeFilter('teacher_message')
      setStatus('pending')
      await load()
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
      {planReady && !aiActionsAllowed && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>Plan upgrade required.</strong>{' '}
          This feature is not included in your current plan. Upgrade from Subscription.
          <div className="mt-2">
            <a href="/subscription" className="text-sky-700 font-semibold underline">Open Subscription</a>
          </div>
        </div>
      )}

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
        {/* Usage: only AI Actions templates + token bag (other modules show their own limits) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="rounded-xl p-3 border text-sm" style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}>
            <div className="text-xs opacity-60">AI templates today</div>
            <div className="font-bold">{`${usage?.generates ?? 0}/${usage?.generateLimit ?? '—'}`}</div>
            <div className="text-[10px] opacity-50 mt-0.5">Fee · absence · weekly · monthly</div>
          </div>
          <div className="rounded-xl p-3 border text-sm" style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}>
            <div className="text-xs opacity-60">Token bag today</div>
            <div className="font-bold">{`${usage?.tokensUsed ?? 0}/${usage?.tokenBudget ?? '—'}`}</div>
            <div className="text-[10px] opacity-50 mt-0.5">AI Polish · Ask AI · Insights refresh</div>
          </div>
          <div className="rounded-xl p-3 border md:col-span-2 text-sm space-y-2" style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.autoApproveTemplates} onChange={(e) => saveSettings({ autoApproveTemplates: e.target.checked })} /> Auto-approve templates only (no AI)</label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.dailyAbsenceEnabled} onChange={(e) => saveSettings({ dailyAbsenceEnabled: e.target.checked })} /> Daily absence drafts enabled (schedule hour)</label>
            <div className="flex items-center gap-2 text-xs">Hour (0–23): <input type="number" min={0} max={23} value={settings.dailyAbsenceHour ?? 9} onChange={(e) => saveSettings({ dailyAbsenceHour: Number(e.target.value) })} className="w-16 border rounded px-1" style={{ background: 'var(--app-card)', color: 'inherit', borderColor: 'var(--app-border)' }} /></div>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!settings.monthlyReportEnabled} onChange={(e) => saveSettings({ monthlyReportEnabled: e.target.checked })} /> Monthly attendance reports enabled</label>
            <div className="flex flex-wrap gap-2 text-xs">Day of month: <input type="number" min={1} max={28} value={settings.monthlyReportDay ?? 1} onChange={(e) => saveSettings({ monthlyReportDay: Number(e.target.value) })} className="w-16 border rounded px-1" style={{ background: 'var(--app-card)', color: 'inherit', borderColor: 'var(--app-border)' }} /> Hour: <input type="number" min={0} max={23} value={settings.monthlyReportHour ?? 10} onChange={(e) => saveSettings({ monthlyReportHour: Number(e.target.value) })} className="w-16 border rounded px-1" style={{ background: 'var(--app-card)', color: 'inherit', borderColor: 'var(--app-border)' }} /></div>
          </div>
        </div>
        {focusHint && <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#ecfdf5', color: '#065f46' }}>{focusHint}</div>}

        <div className="bg-white rounded-2xl border p-4 mb-4" style={{ borderColor: '#e2e8f0' }}>
          <h2 className="font-bold text-sm mb-2">Teacher message draft</h2>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
              style={{ background: '#7c3aed' }}
              onClick={() => {
                const next = {}
                teachers.forEach((t) => { next[String(t._id)] = true })
                setTeacherSelected(next)
              }}
            >
              Select All Teachers ({teachers.length})
            </button>
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg text-xs font-bold border"
              style={{ borderColor: '#e2e8f0' }}
              onClick={() => setTeacherSelected({})}
            >
              Clear
            </button>
            <button
              type="button"
              className="text-xs font-bold text-violet-700 underline"
              onClick={() => setTeacherListOpen((o) => !o)}
            >
              {teacherListOpen ? 'Hide list ▲' : 'Per teacher ▼'}
            </button>
            <span className="text-xs text-slate-600 ml-auto">
              Selected:{' '}
              <strong>{Object.values(teacherSelected).filter(Boolean).length}</strong>
              {' / '}
              {teachers.length}
            </span>
          </div>
          {teacherListOpen && (
            <div className="mb-3 max-h-40 overflow-y-auto border rounded-lg p-2 bg-slate-50 space-y-1" style={{ borderColor: '#e2e8f0' }}>
              {teachers.length === 0 ? (
                <p className="text-xs text-slate-400 p-2">No teachers in Teachers module.</p>
              ) : (
                teachers.map((t) => (
                  <label key={t._id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!teacherSelected[String(t._id)]}
                      onChange={(e) =>
                        setTeacherSelected((prev) => ({
                          ...prev,
                          [String(t._id)]: e.target.checked,
                        }))
                      }
                    />
                    <span className="text-sm font-semibold text-slate-800">{t.name || 'Teacher'}</span>
                    {t.phone ? <span className="text-[11px] text-slate-400 ml-auto">{t.phone}</span> : null}
                  </label>
                ))
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2 items-start">
            <textarea
              value={teacherDraftText}
              onChange={(e) => setTeacherDraftText(e.target.value)}
              rows={2}
              placeholder="Message text (optional)"
              className="flex-1 min-w-[200px] text-sm p-2 rounded-xl border"
              style={{ borderColor: '#e2e8f0' }}
            />
            <button
              type="button"
              disabled={busy || Object.values(teacherSelected).filter(Boolean).length === 0}
              onClick={draftTeacher}
              className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50"
              style={{ background: '#059669' }}
            >
              Draft for selected ({Object.values(teacherSelected).filter(Boolean).length})
            </button>
          </div>
          <p className="text-xs mt-2 text-slate-500">
            Each selected teacher gets a draft message. Review in Pending, then approve to deliver it in their SE chat.
          </p>
        </div>

        {msg && <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#f0f9ff', color: '#0c4a6e' }}>{msg}</div>}
        <div className="text-xs font-semibold text-slate-500 mb-1">Type filter</div>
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
                      <div className="text-sm font-semibold">{a.type === 'teacher_message'
                        ? (a.teacherName || a.parentName || 'Teacher')
                        : a.type === 'event_notice'
                          ? (a.studentName || 'Event / announcement')
                          : (a.studentName || '—')}
                      {a.grade ? ` · Class ${a.grade}` : ''}
                      {a.type === 'teacher_message'
                        ? (a.parentName ? ` → ${a.parentName}` : '')
                        : a.parentName
                          ? ` → ${a.parentName}`
                          : a.type === 'event_notice'
                            ? ''
                            : a.type === 'date_sheet' && (a.meta?.fanOut || a.meta?.needsRecipientPick || !a.parentId)
                              ? ` → Select classes / teachers to send`
                              : ' → No parent linked'}
                      {a.parentPhone ? ` (${a.parentPhone})` : ''}</div>
                      {['date_sheet','result_card','report_message'].includes(a.type) && (
                        <div className="mt-1 inline-flex items-center gap-2 px-2 py-0.5 rounded-md text-[11px] font-bold" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                          📄 Sends as PDF (not plain text)
                        </div>
                      )}
                      {editId === a._id ? <textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} className="w-full mt-2 p-2 rounded-xl border text-sm" style={{ background: 'var(--app-input-bg)', color: 'var(--app-text)' }} /> : <p className="text-sm mt-1 whitespace-pre-wrap" style={{ color: 'var(--app-muted)' }}>{a.body}</p>}
                      {['date_sheet','result_card','report_message'].includes(a.type) && a.status === 'pending' && (
                        <button
                          type="button"
                          className="mt-2 text-xs font-semibold underline"
                          style={{ color: '#0284c7' }}
                          onClick={async () => {
                            try {
                              let principalSig = a.meta?.principalSig || ''
                              let teacherSig = a.meta?.teacherSig || ''
                              try {
                                const s = JSON.parse(localStorage.getItem('vends_signatures') || '{}')
                                if (!principalSig) principalSig = s.principal || ''
                                if (!teacherSig) teacherSig = s.teacher || ''
                              } catch (_) {}
                              const { data: pdf } = await axios.post(
                                `${API_BASE_URL}/ai/actions/build-pdf`,
                                { type: a.type, body: a.body, studentName: a.studentName, grade: a.grade, meta: { ...(a.meta || {}), studentName: a.studentName, className: a.grade, sheetName: a.meta?.sheetName || a.studentName, fatherName: a.meta?.fatherName || '', remarks: a.meta?.remarks || '', principalSig, teacherSig } },
                                { headers: h() }
                              )
                              if (pdf?.dataUrl) {
                                try {
                                  const raw = String(pdf.dataUrl).split(',')[1] || ''
                                  const bin = atob(raw)
                                  const bytes = new Uint8Array(bin.length)
                                  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
                                  const blob = new Blob([bytes], { type: 'application/pdf' })
                                  const url = URL.createObjectURL(blob)
                                  const w = window.open(url, '_blank')
                                  if (!w) {
                                    const ael = document.createElement('a')
                                    ael.href = url
                                    ael.download = pdf.fileName || 'document.pdf'
                                    ael.click()
                                  }
                                } catch (err) {
                                  setMsg(err.message || 'Could not open PDF preview')
                                }
                              } else setMsg('PDF empty response')
                            } catch (e) {
                              setMsg(e?.response?.data?.error || e.message || 'PDF preview failed — is backend on latest dev?')
                            }
                          }}
                        >
                          Preview PDF
                        </button>
                      )}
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
                          : <button type="button" onClick={() => { setEditId(a._id); setEditBody(a.body) }} className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ background: 'var(--app-card-2)', color: 'var(--app-text)', borderColor: 'var(--app-border)' }}>Edit</button>}
                        {a.status === 'pending' && (
                          <button type="button" disabled={busy} onClick={() => polishOne(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50" style={{ background: '#db2777' }}>AI Polish</button>
                        )}
                        <button type="button" disabled={busy} onClick={() => {
                          if (a.type === 'date_sheet' && (!a.parentId || a.meta?.needsRecipientPick || a.meta?.fanOut)) {
                            openDateSheetPicker(a)
                          } else {
                            approve(a._id)
                          }
                        }} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ background: '#059669' }}>{a.type === 'date_sheet' && (!a.parentId || a.meta?.fanOut) ? 'Select & send' : 'Approve & send'}</button>
                        <button type="button" disabled={busy} onClick={() => reject(a._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#fef2f2', color: '#b91c1c' }}>Reject</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </div>
      </div>
    
      {dsPick && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-xl p-5">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Send date sheet</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {dsPick.action?.meta?.sheetName || dsPick.action?.studentName || 'Date sheet'}
                </p>
              </div>
              <button type="button" className="text-slate-400 text-sm font-semibold" onClick={() => !dsPick.sending && setDsPick(null)}>Close</button>
            </div>

            {dsPick.loading ? (
              <p className="text-sm text-slate-400 py-10 text-center">Loading classes & teachers…</p>
            ) : (
              <>
                {/* CLASSES */}
                <div className="mb-4 rounded-xl border p-3" style={{ borderColor: '#e2e8f0' }}>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                      style={{ background: '#0284c7' }}
                      onClick={() =>
                        setDsPick((p) =>
                          p && {
                            ...p,
                            classRows: p.classRows.map((r) => ({ ...r, selected: true })),
                          }
                        )
                      }
                    >
                      Select All Classes ({dsPick.classRows?.length || 0})
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border"
                      style={{ borderColor: '#e2e8f0' }}
                      onClick={() =>
                        setDsPick((p) =>
                          p && {
                            ...p,
                            classRows: p.classRows.map((r) => ({ ...r, selected: false })),
                          }
                        )
                      }
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      className="ml-auto text-xs font-bold text-sky-700 underline"
                      onClick={() => setDsPick((p) => p && { ...p, classDropOpen: !p.classDropOpen })}
                    >
                      {dsPick.classDropOpen ? 'Hide list ▲' : 'Per class ▼'}
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 mb-2">
                    Selected classes:{' '}
                    <strong>{(dsPick.classRows || []).filter((r) => r.selected).length}</strong>
                    {' / '}
                    {dsPick.classRows?.length || 0}
                  </div>
                  {dsPick.classDropOpen && (
                    <div className="max-h-44 overflow-y-auto space-y-1.5 border rounded-lg p-2 bg-slate-50" style={{ borderColor: '#e2e8f0' }}>
                      {(dsPick.classRows || []).length === 0 ? (
                        <p className="text-xs text-slate-400 p-2">No classes from Classes module.</p>
                      ) : (
                        dsPick.classRows.map((row) => (
                          <label key={row.name} className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-white cursor-pointer">
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={!!row.selected}
                              onChange={(e) =>
                                setDsPick((p) =>
                                  p && {
                                    ...p,
                                    classRows: p.classRows.map((r) =>
                                      r.name === row.name ? { ...r, selected: e.target.checked } : r
                                    ),
                                  }
                                )
                              }
                            />
                            <span className="min-w-0">
                              <span className="text-sm font-semibold text-slate-800 block">{row.name}</span>
                              <span className="text-[11px] text-slate-500">
                                Students {row.totalStudents} · SE linked {row.seLinkedStudents}
                                {row.uniqueParents ? ` · parents ${row.uniqueParents}` : ''}
                              </span>
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* TEACHERS */}
                <div className="mb-4 rounded-xl border p-3" style={{ borderColor: '#e2e8f0' }}>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                      style={{ background: '#7c3aed' }}
                      onClick={() =>
                        setDsPick((p) =>
                          p && {
                            ...p,
                            teacherRows: p.teacherRows.map((r) => ({ ...r, selected: true })),
                          }
                        )
                      }
                    >
                      Select All Teachers ({dsPick.teacherRows?.length || 0})
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border"
                      style={{ borderColor: '#e2e8f0' }}
                      onClick={() =>
                        setDsPick((p) =>
                          p && {
                            ...p,
                            teacherRows: p.teacherRows.map((r) => ({ ...r, selected: false })),
                          }
                        )
                      }
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      className="ml-auto text-xs font-bold text-violet-700 underline"
                      onClick={() => setDsPick((p) => p && { ...p, teacherDropOpen: !p.teacherDropOpen })}
                    >
                      {dsPick.teacherDropOpen ? 'Hide list ▲' : 'Per teacher ▼'}
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 mb-2">
                    Selected teachers:{' '}
                    <strong>{(dsPick.teacherRows || []).filter((r) => r.selected).length}</strong>
                    {' / '}
                    {dsPick.teacherRows?.length || 0}
                  </div>
                  {dsPick.teacherDropOpen && (
                    <div className="max-h-44 overflow-y-auto space-y-1.5 border rounded-lg p-2 bg-slate-50" style={{ borderColor: '#e2e8f0' }}>
                      {(dsPick.teacherRows || []).length === 0 ? (
                        <p className="text-xs text-slate-400 p-2">No teachers from Teachers module.</p>
                      ) : (
                        dsPick.teacherRows.map((row) => (
                          <label key={row.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!row.selected}
                              onChange={(e) =>
                                setDsPick((p) =>
                                  p && {
                                    ...p,
                                    teacherRows: p.teacherRows.map((r) =>
                                      r.id === row.id ? { ...r, selected: e.target.checked } : r
                                    ),
                                  }
                                )
                              }
                            />
                            <span className="text-sm font-semibold text-slate-800 flex-1">{row.name}</span>
                            <span className="text-[11px] text-slate-400">{row.hasSe ? 'SE linked' : 'module only'}</span>
                          </label>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {dsPick.result && (
                  <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                    Sent to <strong>{dsPick.result.totalSent}</strong> chat(s).<br />
                    Parents: {dsPick.result.parentSent} sent · {dsPick.result.parentNoSe} no SE link · {dsPick.result.parentFail} failed<br />
                    Teachers: {dsPick.result.teacherSent} sent · {dsPick.result.teacherFail} failed
                  </div>
                )}

                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    disabled={dsPick.sending}
                    onClick={() => setDsPick(null)}
                    className="px-4 py-2 rounded-xl text-sm font-bold border"
                    style={{ borderColor: '#e2e8f0' }}
                  >
                    {dsPick.result ? 'Close' : 'Cancel'}
                  </button>
                  {!dsPick.result && (
                    <button
                      type="button"
                      disabled={dsPick.sending}
                      onClick={sendDateSheetFromPicker}
                      className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                      style={{ background: '#059669' }}
                    >
                      {dsPick.sending
                        ? 'Sending…'
                        : `Send (${(dsPick.classRows || []).filter((r) => r.selected).length} class · ${(dsPick.teacherRows || []).filter((r) => r.selected).length} teacher)`}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}


</PageLayout>
  )
}
