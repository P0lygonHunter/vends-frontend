import { useEffect, useRef, useState } from 'react'
import { Send, Paperclip, Mic, Square, X, Smile, Reply, Copy, Info, Pencil, Trash2 } from 'lucide-react'

const bubbleColors = {
  admin: { bg: '#0284c7', text: '#fff' },
  parent: { bg: '#dcf8c6', text: '#111b21' },
  teacher: { bg: '#dcf8c6', text: '#111b21' },
}

const EMOJI_SET = [
  '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘',
  '👍', '👎', '👏', '🙏', '💪', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
  '🔥', '⭐', '✨', '🎉', '🎊', '✅', '❌', '⚠️', '📌', '📚', '✏️', '💰', '📱', '📷',
]

export function formatLastSeen(lastSeenAt) {
  if (!lastSeenAt) return ''
  const t = new Date(lastSeenAt).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Date.now() - t
  if (diff < 60 * 1000) return 'Online'
  if (diff < 60 * 60 * 1000) {
    const m = Math.floor(diff / 60000)
    return `Last seen ${m} min ago`
  }
  if (diff < 24 * 60 * 60 * 1000) {
    const h = Math.floor(diff / 3600000)
    return `Last seen ${h}h ago`
  }
  return `Last seen ${new Date(lastSeenAt).toLocaleDateString()}`
}

function previewLabel(m) {
  if (!m) return ''
  if (m.mediaType === 'image') return '📷 Photo'
  if (m.mediaType === 'audio') return '🎤 Voice note'
  return (m.text || '').slice(0, 80)
}


function hasArabic(s) {
  return /[\u0600-\u06FF]/.test(String(s || ''))
}

function pdfBlobFromDataUrl(dataUrl) {
  const s = String(dataUrl || '')
  const m = /^data:([^;]+);base64,(.+)$/i.exec(s)
  if (!m) return null
  const bin = atob(m[2])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: m[1] || 'application/pdf' })
}

function openPdfAttachment(dataUrl, fileName = 'document.pdf') {
  try {
    const blob = pdfBlobFromDataUrl(dataUrl)
    if (blob) {
      const url = URL.createObjectURL(blob)
      const w = window.open(url, '_blank')
      if (!w) {
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      return
    }
  } catch (_) {}
  // fallback
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = fileName
  a.target = '_blank'
  a.click()
}

function downloadPdfAttachment(dataUrl, fileName = 'document.pdf') {
  try {
    const blob = pdfBlobFromDataUrl(dataUrl)
    if (blob) {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      return
    }
  } catch (_) {}
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = fileName
  a.click()
}

export default function ChatWindow({
  messages = [],
  me = 'admin',
  mySenderType,
  onSend,
  sending = false,
  emptyText = 'No messages yet. Say hello!',
  capabilities = {},
  chatCaps,
  initialText = '',
  onDeleteMessage,
  onEditMessage,
}) {
  const [text, setText] = useState('')
  const [pendingImage, setPendingImage] = useState(null)
  const [recording, setRecording] = useState(false)
  const [recordError, setRecordError] = useState('')
  const [showEmoji, setShowEmoji] = useState(false)
  const [lightbox, setLightbox] = useState(null)
  const [replyTo, setReplyTo] = useState(null)
  const [msgMenu, setMsgMenu] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')
  const longPressTimer = useRef(null)
  const bottomRef = useRef(null)
  const fileRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const touchStartX = useRef(0)
  const touchStartY = useRef(0)
  const initialApplied = useRef(false)

  const myRole = mySenderType || me
  const featureCaps = chatCaps || capabilities || {}
  const caps = {
    image: featureCaps.image !== false && featureCaps.chatEnabled !== false,
    audio: featureCaps.audio !== false && featureCaps.chatEnabled !== false,
    emoji: featureCaps.emoji !== false,
  }

  useEffect(() => {
    if (initialText && !initialApplied.current) {
      setText(initialText)
      initialApplied.current = true
    }
  }, [initialText])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, sending])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const insertEmoji = (em) => {
    setText((t) => t + em)
    setShowEmoji(false)
  }

  const handleSend = async (e) => {
    e?.preventDefault?.()
    const trimmed = text.trim()
    if (!trimmed && !pendingImage) return
    // Edit existing message (never fall through to send-as-new)
    if (editingId) {
      if (onEditMessage) {
        try {
          await onEditMessage(editingId, trimmed)
        } catch (err) {
          window.alert(err?.response?.data?.error || err?.message || 'Could not edit message')
          return
        }
      } else {
        window.alert('Edit is not available in this chat view.')
        return
      }
      setEditingId(null)
      setEditText('')
      setText('')
      setShowEmoji(false)
      return
    }
    const payload = {
      text: trimmed,
      mediaType: pendingImage ? 'image' : 'none',
      mediaData: pendingImage || '',
    }
    if (replyTo) {
      payload.replyTo = {
        messageId: replyTo._id,
        text: previewLabel(replyTo),
        mediaType: replyTo.mediaType || 'none',
        senderType: replyTo.senderType || '',
      }
    }
    onSend(payload)
    setText('')
    setPendingImage(null)
    setReplyTo(null)
    setShowEmoji(false)
  }

  const onPickImage = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !file.type.startsWith('image/')) {
      setRecordError('Please choose a JPEG, PNG or WebP image.')
      return
    }
    if (file.size > 900 * 1024) {
      setRecordError('Image is too large. Keep under ~900KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setPendingImage(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  const startRecording = async () => {
    setRecordError('')
    if (!caps.audio) {
      setRecordError('Voice notes require Standard plan or higher.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunksRef.current = []
      mr.ondataavailable = (ev) => {
        if (ev.data.size) chunksRef.current.push(ev.data)
      }
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        const reader = new FileReader()
        reader.onload = () => {
          const dataUrl = String(reader.result || '')
          const payload = { text: '', mediaType: 'audio', mediaData: dataUrl }
          if (replyTo) {
            payload.replyTo = {
              messageId: replyTo._id,
              text: previewLabel(replyTo),
              mediaType: replyTo.mediaType || 'none',
              senderType: replyTo.senderType || '',
            }
          }
          onSend(payload)
          setReplyTo(null)
        }
        reader.readAsDataURL(blob)
      }
      mediaRecorderRef.current = mr
      mr.start()
      setRecording(true)
    } catch {
      setRecordError('Microphone permission denied or unavailable.')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  return (
    <div className="flex flex-col h-full bg-[#efeae2]">
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {messages.length === 0 && (
          <p className="text-center text-sm text-slate-500 mt-8">{emptyText}</p>
        )}
        {messages.map((m) => {
          const stype = String(m.senderType || '').toLowerCase()
          // Only compare against active role — never OR with default "admin" (broke parent app: all bubbles on right)
          const role = String(mySenderType || myRole || me || 'admin').toLowerCase()
          const mine = stype === role
          const colors = bubbleColors[stype] || (mine ? (bubbleColors[role] || bubbleColors.parent) : bubbleColors.admin)
          const quote = m.replyTo && (m.replyTo.text || m.replyTo.mediaType !== 'none') ? m.replyTo : null
          const openMenu = (e) => {
            e.preventDefault()
            e.stopPropagation()
            const x = e.clientX ?? e.touches?.[0]?.clientX ?? 80
            const y = e.clientY ?? e.touches?.[0]?.clientY ?? 120
            setMsgMenu({ id: m._id, mine, x, y, text: m.text || '', msg: m })
          }
          return (
            <div
              key={m._id || `${m.createdAt}-${m.text}`}
              className={`w-full flex ${mine ? 'justify-end' : 'justify-start'} mb-1 group`}
              onContextMenu={openMenu}
              onTouchStart={(e) => {
                const t0 = e.touches?.[0]
                touchStartX.current = t0?.clientX || 0
                touchStartY.current = t0?.clientY || 0
                longPressTimer.current = setTimeout(() => openMenu(e), 480)
              }}
              onTouchEnd={(e) => {
                clearTimeout(longPressTimer.current)
                const t0 = e.changedTouches?.[0]
                if (!t0) return
                const dx = t0.clientX - touchStartX.current
                const dy = t0.clientY - touchStartY.current
                // Swipe right → reply (mobile)
                if (dx > 56 && Math.abs(dy) < 40) {
                  setReplyTo(m)
                  setMsgMenu(null)
                }
              }}
              onTouchMove={() => clearTimeout(longPressTimer.current)}
            >
              <div className="relative max-w-[78%] min-w-[48px]">
                <div
                  className="rounded-2xl px-3 py-2 shadow-sm"
                  style={{
                    background: colors.bg,
                    color: colors.text,
                    borderTopRightRadius: mine ? 6 : 16,
                    borderTopLeftRadius: mine ? 16 : 6,
                  }}
                >
                  {quote && (
                    <div className="mb-1.5 px-2 py-1 rounded-lg text-xs border-l-4" style={{ borderColor: '#0284c7', background: 'rgba(0,0,0,0.06)' }}>
                      <div className="truncate">{quote.text || (quote.mediaType === 'image' ? '📷 Photo' : '')}</div>
                    </div>
                  )}
                  {m.mediaType === 'image' && m.mediaData && (
                    <button type="button" className="block w-full text-left" onClick={() => setLightbox(m.mediaData)}>
                      <img src={m.mediaData} alt="" className="rounded-lg max-h-48 object-cover" />
                    </button>
                  )}
                  {m.mediaType === 'audio' && m.mediaData && (
                    <audio controls src={m.mediaData} className="max-w-full mt-1" />
                  )}
                  {m.mediaType === 'file' && m.mediaData && (
                    <div
                      className="mt-1 mb-1 rounded-xl border overflow-hidden"
                      style={{ borderColor: 'rgba(255,255,255,0.25)', background: mine ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.04)', minWidth: 220 }}
                    >
                      <button
                        type="button"
                        onClick={() => openPdfAttachment(m.mediaData, m.mediaFileName || 'document.pdf')}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
                      >
                        <div
                          className="shrink-0 w-11 h-11 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-bold"
                          style={{ background: '#dc2626' }}
                        >
                          <span className="text-base leading-none">PDF</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{m.mediaFileName || 'Document.pdf'}</div>
                          <div className="text-[11px] opacity-70">
                            {m.mediaSize ? `${Math.max(1, Math.round(m.mediaSize / 1024))} KB · ` : ''}PDF · Tap to open
                          </div>
                        </div>
                      </button>
                      <div className="flex border-t" style={{ borderColor: 'rgba(255,255,255,0.15)' }}>
                        <button
                          type="button"
                          className="flex-1 py-1.5 text-xs font-semibold"
                          onClick={() => openPdfAttachment(m.mediaData, m.mediaFileName || 'document.pdf')}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="flex-1 py-1.5 text-xs font-semibold border-l"
                          style={{ borderColor: 'rgba(255,255,255,0.15)' }}
                          onClick={() => downloadPdfAttachment(m.mediaData, m.mediaFileName || 'document.pdf')}
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  )}
                  {m.text && m.text !== '📷 Photo' && m.text !== '🎤 Voice note' && m.text !== '📄 PDF document' && (
                    <div
                      className="whitespace-pre-wrap break-words text-[14.5px] leading-snug"
                      dir={hasArabic(m.text) ? 'rtl' : 'auto'}
                      style={hasArabic(m.text) ? { textAlign: 'right' } : undefined}
                    >
                      {m.text}
                    </div>
                  )}
                  <div className={`text-[10px] mt-1 flex items-center gap-1 ${mine ? 'justify-end' : 'justify-start'}`} style={{ opacity: 0.7 }}>
                    {(m.editedAt || m.edited) ? 'edited · ' : ''}{m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className={`absolute top-1 ${mine ? 'left-0 -translate-x-full' : 'right-0 translate-x-full'} opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-sky-600`}
                  onClick={() => setReplyTo(m)}
                  title="Reply"
                >
                  <Reply size={14} />
                </button>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {recordError && (
        <div className="px-3 py-1 text-xs text-red-600 bg-red-50 flex justify-between">
          <span>{recordError}</span>
          <button type="button" onClick={() => setRecordError('')}>×</button>
        </div>
      )}

      {pendingImage && (
        <div className="px-3 py-2 bg-white border-t flex items-center gap-2">
          <img src={pendingImage} alt="" className="h-12 w-12 object-cover rounded" />
          <span className="text-xs text-slate-500 flex-1">Photo ready to send</span>
          <button type="button" onClick={() => setPendingImage(null)} className="p-1 text-slate-400"><X size={16} /></button>
        </div>
      )}

      {replyTo && (
        <div className="px-3 py-2 bg-sky-50 border-t flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-sky-600">Replying to {replyTo.senderType || 'message'}</div>
            <div className="text-xs text-slate-500 truncate">{previewLabel(replyTo)}</div>
          </div>
          <button type="button" onClick={() => setReplyTo(null)} className="p-1 text-slate-400"><X size={16} /></button>
        </div>
      )}

      {showEmoji && (
        <div className="px-2 py-2 bg-white border-t flex flex-wrap gap-1 max-h-28 overflow-y-auto">
          {EMOJI_SET.map((em) => (
            <button key={em} type="button" className="text-xl leading-none p-1 hover:bg-slate-100 rounded" onClick={() => insertEmoji(em)}>
              {em}
            </button>
          ))}
        </div>
      )}

      {editingId && (
        <div className="px-3 py-1.5 bg-amber-50 border-t text-xs text-amber-800 flex justify-between items-center">
          <span>Editing message</span>
          <button type="button" className="font-bold underline" onClick={() => { setEditingId(null); setEditText(''); setText('') }}>Cancel</button>
        </div>
      )}
      <form onSubmit={handleSend} className="flex items-end gap-1 p-2 bg-white border-t">
        <button type="button" onClick={() => setShowEmoji((v) => !v)} className="p-2 text-slate-500 hover:text-sky-600" title="Emoji">
          <Smile size={20} />
        </button>
        {caps.image && (
          <>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            <button type="button" onClick={() => fileRef.current?.click()} className="p-2 text-slate-500 hover:text-sky-600" title="Photo">
              <Paperclip size={20} />
            </button>
          </>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={Math.min(8, Math.max(3, (text.match(/\n/g) || []).length + 2))}
          placeholder={editingId ? "Edit message… (Enter to save)" : "Type a message…"}
          className="flex-1 resize-y px-3 py-2 rounded-2xl border text-sm outline-none focus:border-sky-400"
          style={{ borderColor: '#e2e8f0', minHeight: 72, maxHeight: 220 }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSend(e)
            }
          }}
        />
        {caps.audio && (
          recording ? (
            <button type="button" onClick={stopRecording} className="p-2 text-red-600" title="Stop">
              <Square size={20} />
            </button>
          ) : (
            <button type="button" onClick={startRecording} className="p-2 text-slate-500 hover:text-sky-600" title="Voice">
              <Mic size={20} />
            </button>
          )
        )}
        <button type="submit" disabled={sending} className="p-2 rounded-full text-white disabled:opacity-50" style={{ background: '#0284c7' }} title="Send">
          <Send size={18} />
        </button>
      </form>

      
      {msgMenu && (
        <div className="fixed inset-0 z-[90]" onClick={() => setMsgMenu(null)}>
          <div
            className="absolute bg-[#1f2c34] text-white rounded-2xl shadow-2xl overflow-hidden min-w-[220px] text-sm"
            style={{
              left: Math.min(msgMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 400) - 240),
              top: Math.min(msgMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 600) - 320),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* React row */}
            <div className="flex items-center justify-between gap-1 px-3 py-2 border-b border-white/10 bg-[#2a3942]">
              {['👍', '❤️', '😂', '😮', '😢', '🙏'].map((em) => (
                <button
                  key={em}
                  type="button"
                  className="text-xl leading-none p-1 hover:scale-110 transition"
                  onClick={() => {
                    // Local react: append emoji as quick reply / reaction note
                    if (onSend) {
                      onSend({ text: em, mediaType: 'none', mediaData: '', replyTo: msgMenu.msg ? {
                        messageId: msgMenu.id,
                        text: previewLabel(msgMenu.msg),
                        mediaType: msgMenu.msg.mediaType || 'none',
                        senderType: msgMenu.msg.senderType || '',
                      } : undefined })
                    }
                    setMsgMenu(null)
                  }}
                >
                  {em}
                </button>
              ))}
              {msgMenu.mine && onDeleteMessage && (
                <button
                  type="button"
                  className="p-1.5 rounded-full text-rose-400 hover:bg-white/10 ml-1"
                  title="Delete"
                  onClick={async () => {
                    try {
                      await onDeleteMessage(msgMenu.id, 'everyone')
                    } catch (_) {
                      try { await onDeleteMessage(msgMenu.id, 'me') } catch (__) {}
                    }
                    setMsgMenu(null)
                  }}
                >
                  <Trash2 size={18} />
                </button>
              )}
              {!msgMenu.mine && onDeleteMessage && (
                <button
                  type="button"
                  className="p-1.5 rounded-full text-slate-300 hover:bg-white/10 ml-1"
                  title="Delete for me"
                  onClick={async () => {
                    try { await onDeleteMessage(msgMenu.id, 'me') } catch (_) {}
                    setMsgMenu(null)
                  }}
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3"
              onClick={() => {
                const info = [
                  msgMenu.mine ? 'You' : (msgMenu.msg?.senderType || 'Sender'),
                  msgMenu.text ? ('"' + String(msgMenu.text).slice(0, 80) + '"') : '(media)',
                  msgMenu.msg?.createdAt ? new Date(msgMenu.msg.createdAt).toLocaleString() : '',
                ].filter(Boolean).join('\n')
                window.alert(info || 'Message info')
                setMsgMenu(null)
              }}
            >
              <Info size={16} className="opacity-80" /> Message info
            </button>
            <button
              type="button"
              className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3"
              onClick={() => {
                if (msgMenu.msg) setReplyTo(msgMenu.msg)
                setMsgMenu(null)
              }}
            >
              <Reply size={16} className="opacity-80" /> Reply
            </button>
            <button
              type="button"
              className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3"
              onClick={async () => {
                const txt = msgMenu.text || ''
                try {
                  await navigator.clipboard.writeText(txt)
                } catch {
                  window.prompt('Copy:', txt)
                }
                setMsgMenu(null)
              }}
            >
              <Copy size={16} className="opacity-80" /> Copy
            </button>
            {msgMenu.mine && (
              <button
                type="button"
                className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3"
                onClick={() => {
                  setEditingId(msgMenu.id)
                  setEditText(msgMenu.text || '')
                  setText(msgMenu.text || '')
                  setMsgMenu(null)
                }}
              >
                <Pencil size={16} className="opacity-80" /> Edit
              </button>
            )}
            {msgMenu.mine && (
              <button
                type="button"
                className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 text-rose-400"
                onClick={async () => {
                  if (onDeleteMessage && msgMenu.id) {
                    try {
                      await onDeleteMessage(msgMenu.id, 'everyone')
                    } catch (_) {
                      try { await onDeleteMessage(msgMenu.id, 'me') } catch (__) {}
                    }
                  }
                  setMsgMenu(null)
                }}
              >
                <Trash2 size={16} /> Delete for everyone
              </button>
            )}
            <button
              type="button"
              className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 text-slate-200"
              onClick={async () => {
                if (onDeleteMessage && msgMenu.id) {
                  try { await onDeleteMessage(msgMenu.id, 'me') } catch (_) {}
                }
                setMsgMenu(null)
              }}
            >
              <Trash2 size={16} className="opacity-70" /> Delete for me
            </button>
            <button
              type="button"
              className="w-full text-left px-4 py-2.5 hover:bg-white/10 text-slate-400"
              onClick={() => setMsgMenu(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-lg" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  )
}
