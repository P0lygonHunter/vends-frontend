/**
 * SE Community parent matching — phone + studentId only (never name).
 * Same phone = one parent account (siblings). Message body must carry roll/student.
 */
import axios from 'axios'
import API_BASE_URL from '../config/api'

export function digits(phone) {
  return String(phone || '').replace(/\D/g, '')
}

export function phonesFromStudent(st = {}) {
  const list = [st.parentPhone, st.guardianPhone, st.fatherPhone, st.phone, st.contactPhone]
  const out = []
  for (const p of list) {
    const d = digits(p)
    if (d.length >= 7 && !out.includes(d)) out.push(d)
  }
  return out
}

export function phoneMatch(a, b) {
  if (!a || !b || a.length < 7 || b.length < 7) return false
  return a.endsWith(b) || b.endsWith(a)
}

/** Contact linked student ids */
export function contactLinkedIds(c = {}) {
  return [
    c.studentId,
    c.linkedStudentId,
    ...(Array.isArray(c.studentIds) ? c.studentIds : []),
    ...(Array.isArray(c.linkedStudentIds) ? c.linkedStudentIds : []),
  ]
    .filter(Boolean)
    .map(String)
}

/**
 * Find parent SE contact for one student.
 * Priority: studentId link → phone match. Never name.
 */
export function matchParentContact(contacts, { studentId, phones = [] } = {}) {
  const sid = studentId ? String(studentId) : ''
  const phoneList = (phones || []).map(digits).filter((p) => p.length >= 7)

  if (sid) {
    const byId = contacts.find((c) => contactLinkedIds(c).includes(sid))
    if (byId) return byId
  }
  if (phoneList.length) {
    const byPhone = contacts.find((c) => {
      const cPhone = digits(c.phone)
      return cPhone && phoneList.some((p) => phoneMatch(p, cPhone))
    })
    if (byPhone) return byPhone
  }
  return null
}

export async function fetchParentContacts() {
  const { data } = await axios.get(`${API_BASE_URL}/community/contacts`, { params: { type: 'parent' } })
  return Array.isArray(data) ? data : data?.contacts || data?.data || []
}

export async function fetchStudents(schoolId) {
  if (!schoolId) return []
  const { data } = await axios.get(`${API_BASE_URL}/students/${schoolId}`)
  return Array.isArray(data) ? data : data?.students || []
}

export function findStudent(students, { studentId, roll } = {}) {
  const sid = studentId ? String(studentId) : ''
  const r = String(roll || '').trim()
  return (
    students.find((s) => {
      if (sid && String(s._id) === sid) return true
      if (r && String(s.rollNumber || '') === r) return true
      return false
    }) || null
  )
}

/** Open chat + send text to a parent contact */
export async function sendToParentContact(contact, text, media = null) {
  const participantId = contact?.participantId || contact?._id || contact
  if (!participantId || (typeof participantId === 'object')) {
    const id = contact?.participantId || contact?._id
    if (!id) throw new Error('No parent participantId on contact')
    return sendToParentContact({ ...contact, participantId: id }, text, media)
  }
  const openRes = await axios.post(`${API_BASE_URL}/community/conversations/open`, {
    participantType: (typeof contact === 'object' && contact.participantType) || 'parent',
    participantId,
  })
  const conversationId =
    openRes.data?.conversation?._id || openRes.data?.conversationId || openRes.data?._id
  if (!conversationId) {
    throw new Error(openRes.data?.error || 'Could not open SE conversation')
  }
  const payload = { text: text || '' }
  if (media && media.mediaData) {
    payload.mediaType = media.mediaType || 'file'
    payload.mediaData = media.mediaData
    if (media.fileName) payload.fileName = media.fileName
  }
  await axios.post(`${API_BASE_URL}/community/conversations/${conversationId}/messages`, payload)
  return conversationId
}

/**
 * Resolve student → phones → parent contact, then send.
 * Returns { ok, contact, student } 
 */
export async function resolveAndSendToParent({
  schoolId,
  studentId,
  roll,
  text,
  contacts: contactsIn,
  students: studentsIn,
}) {
  const contacts = contactsIn || (await fetchParentContacts())
  const students = studentsIn || (await fetchStudents(schoolId))
  const st = findStudent(students, { studentId, roll })
  const phones = st ? phonesFromStudent(st) : []
  const sid = st?._id || studentId
  const contact = matchParentContact(contacts, { studentId: sid, phones })
  if (!contact) return { ok: false, contact: null, student: st }
  await sendToParentContact(contact, text)
  return { ok: true, contact, student: st }
}

/** Queue payload fields for AI Actions */
export function queueParentFields(contact, st = {}) {
  return {
    parentId: contact?.participantId || contact?._id || null,
    parentName: contact?.name || '',
    parentPhone: contact?.phone || phonesFromStudent(st)[0] || '',
    studentId: st?._id || null,
    studentName: st?.name || '',
    grade: st?.className || st?.grade || '',
  }
}
