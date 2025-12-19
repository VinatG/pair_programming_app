// frontend/src/pages/Room.tsx
import React from 'react'
import { useParams, Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import type { RootState, AppDispatch } from '../store/store'
import { setCode, setSuggestion, setWsStatus } from '../store/editorSlice'
import { apiBase } from '../lib/config'

function useDebouncedEffect(effect: () => void, deps: any[], delayMs: number) {
  React.useEffect(() => {
    const h = window.setTimeout(effect, delayMs)
    return () => window.clearTimeout(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

function getOrCreateClientId(): string {
  const k = 'pp_client_id'
  const existing = localStorage.getItem(k)
  if (existing) return existing
  const id = (crypto?.randomUUID?.() ?? `client_${Math.random().toString(16).slice(2)}`)
  localStorage.setItem(k, id)
  return id
}

const monoFont =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"

export default function Room() {
  const { roomId } = useParams()
  const dispatch = useDispatch<AppDispatch>()
  const { code, suggestion, wsStatus } = useSelector((s: RootState) => s.editor)

  const wsRef = React.useRef<WebSocket | null>(null)
  const reconnectTimerRef = React.useRef<number | null>(null)
  const pingTimerRef = React.useRef<number | null>(null)
  const sendTimerRef = React.useRef<number | null>(null)
  const pendingCodeRef = React.useRef<string | null>(null)
  const lastLocalEditAtRef = React.useRef<number>(0)

  // Remote update anti-flicker (queue while typing)
  const pendingRemoteRef = React.useRef<string | null>(null)
  const applyRemoteTimerRef = React.useRef<number | null>(null)
  const [incomingQueued, setIncomingQueued] = React.useState(false)

  const [autoLoading, setAutoLoading] = React.useState(false)
  const [autoErr, setAutoErr] = React.useState<string | null>(null)
  const [remotePulse, setRemotePulse] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [reconnectAttempt, setReconnectAttempt] = React.useState(0)

  const clientId = React.useMemo(() => getOrCreateClientId(), [])

  const wsUrl = React.useMemo(() => {
    if (!roomId) return ''
    const base = apiBase.replace('https://', 'wss://').replace('http://', 'ws://')
    return `${base}/ws/${roomId}`
  }, [roomId])

  const clearTimers = () => {
    if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current)
    if (pingTimerRef.current) window.clearInterval(pingTimerRef.current)
    if (sendTimerRef.current) window.clearTimeout(sendTimerRef.current)
    if (applyRemoteTimerRef.current) window.clearTimeout(applyRemoteTimerRef.current)
    reconnectTimerRef.current = null
    pingTimerRef.current = null
    sendTimerRef.current = null
    applyRemoteTimerRef.current = null
  }

  const scheduleReconnect = React.useCallback(() => {
    // exponential backoff: 0.5s, 1s, 2s, 4s, 5s...
    const ms = Math.min(5000, 500 * Math.pow(2, reconnectAttempt))
    reconnectTimerRef.current = window.setTimeout(() => {
      setReconnectAttempt((n) => n + 1)
    }, ms)
  }, [reconnectAttempt])

  // --- Remote apply queue helpers (anti-flicker) ---
  const clearApplyRemoteTimer = () => {
    if (applyRemoteTimerRef.current) window.clearTimeout(applyRemoteTimerRef.current)
    applyRemoteTimerRef.current = null
  }

  const scheduleApplyRemoteWhenIdle = React.useCallback(() => {
    clearApplyRemoteTimer()
    applyRemoteTimerRef.current = window.setTimeout(() => {
      const now = Date.now()
      const recentlyTyped = now - lastLocalEditAtRef.current < 400
      if (recentlyTyped) {
        scheduleApplyRemoteWhenIdle()
        return
      }

      const queued = pendingRemoteRef.current
      if (queued != null && queued !== code) {
        dispatch(setCode(queued))
      }

      pendingRemoteRef.current = null
      setIncomingQueued(false)
      clearApplyRemoteTimer()
    }, 450)
  }, [code, dispatch])

  const connect = React.useCallback(() => {
    if (!wsUrl) return
    dispatch(setWsStatus('connecting'))

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      dispatch(setWsStatus('connected'))
      setReconnectAttempt(0)

      // Keep-alive ping every 20s
      pingTimerRef.current = window.setInterval(() => {
        try {
          ws.send(JSON.stringify({ type: 'ping', clientId }))
        } catch {
          // ignore
        }
      }, 20000)
    }

    ws.onclose = () => {
      dispatch(setWsStatus('disconnected'))
      clearTimers()
      scheduleReconnect()
    }

    ws.onerror = () => {
      dispatch(setWsStatus('disconnected'))
      clearTimers()
      scheduleReconnect()
    }

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data)

        if (msg.type === 'sync' || msg.type === 'code_update') {
          const incoming = (msg.code ?? '') as string
          if (incoming === code) return // no-op

          const now = Date.now()
          const recentlyTyped = now - lastLocalEditAtRef.current < 400

          if (recentlyTyped) {
            // Queue remote updates while local user is typing to avoid "comes and goes"
            pendingRemoteRef.current = incoming
            setIncomingQueued(true)
            scheduleApplyRemoteWhenIdle()
          } else {
            dispatch(setCode(incoming))
            pendingRemoteRef.current = null
            setIncomingQueued(false)

            setRemotePulse(true)
            window.setTimeout(() => setRemotePulse(false), 700)
          }
        }
      } catch {
        // ignore
      }
    }
  }, [wsUrl, dispatch, scheduleReconnect, clientId, code, scheduleApplyRemoteWhenIdle])

  // Reconnect loop: incrementing reconnectAttempt triggers re-connect
  React.useEffect(() => {
    if (!roomId) return
    clearTimers()
    try {
      wsRef.current?.close()
    } catch {
      // ignore
    }
    connect()
    return () => {
      clearTimers()
      try {
        wsRef.current?.close()
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, reconnectAttempt])

  // Throttled WS sending
  const flushSend = React.useCallback(() => {
    const ws = wsRef.current
    const next = pendingCodeRef.current
    if (!next) return
    pendingCodeRef.current = null
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'code_update', code: next, clientId }))
    }
  }, [clientId])

  const scheduleSend = React.useCallback(
    (next: string) => {
      pendingCodeRef.current = next
      if (sendTimerRef.current) return
      sendTimerRef.current = window.setTimeout(() => {
        sendTimerRef.current = null
        flushSend()
      }, 80) // throttle to ~12.5 msgs/sec
    },
    [flushSend],
  )

  // Debounced autocomplete (600ms)
  useDebouncedEffect(() => {
    const run = async () => {
      if (!roomId) return
      if (!code.trim()) {
        dispatch(setSuggestion(''))
        return
      }

      setAutoErr(null)
      setAutoLoading(true)
      try {
        const cursorPosition = code.length
        const res = await fetch(`${apiBase}/autocomplete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, cursorPosition, language: 'python' }),
        })
        if (!res.ok) throw new Error(`Autocomplete failed (${res.status})`)
        const data = await res.json()
        dispatch(setSuggestion(data.suggestion ?? ''))
      } catch (e: any) {
        setAutoErr(e?.message ?? 'Autocomplete failed')
        dispatch(setSuggestion(''))
      } finally {
        setAutoLoading(false)
      }
    }
    run()
  }, [code], 600)

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value
    lastLocalEditAtRef.current = Date.now()

    dispatch(setCode(next))
    dispatch(setSuggestion(''))

    scheduleSend(next)
  }

  const applySuggestion = () => {
    if (!suggestion) return
    const next = code + suggestion
    lastLocalEditAtRef.current = Date.now()
    dispatch(setCode(next))
    dispatch(setSuggestion(''))
    scheduleSend(next)
  }

  const copyRoomId = async () => {
    if (!roomId) return
    try {
      await navigator.clipboard.writeText(roomId)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 900)
    } catch {
      // ignore
    }
  }

  const statusPill = (status: string) => {
    const bg =
      status === 'connected'
        ? 'rgba(0, 150, 50, 0.12)'
        : status === 'connecting'
          ? 'rgba(255, 170, 0, 0.14)'
          : 'rgba(200, 0, 0, 0.10)'

    const fg =
      status === 'connected' ? '#0a6a2a' : status === 'connecting' ? '#8a5a00' : '#8a0000'

    return (
      <span
        style={{
          padding: '4px 8px',
          borderRadius: 999,
          background: bg,
          color: fg,
          fontSize: 12,
          fontWeight: 650,
        }}
      >
        {status}
      </span>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f6f7fb', fontFamily: 'system-ui', color: '#111' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Room</h2>
              {statusPill(wsStatus)}
              {remotePulse ? <span style={{ fontSize: 12, opacity: 0.8 }}>Partner updated</span> : null}
              {incomingQueued ? <span style={{ fontSize: 12, opacity: 0.8 }}>Incoming update queued…</span> : null}
            </div>

            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75, wordBreak: 'break-all' }}>{roomId}</div>

            <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={copyRoomId}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: '1px solid rgba(0,0,0,0.14)',
                  background: 'white',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                {copied ? 'Copied!' : 'Copy room ID'}
              </button>

              <Link to="/" style={{ fontSize: 13 }}>
                Home
              </Link>
            </div>
          </div>


        </div>

        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 360px', gap: 14 }}>
          <div
            style={{
              background: 'white',
              border: '1px solid rgba(0,0,0,0.12)',
              borderRadius: 12,
              boxShadow: '0 6px 24px rgba(0,0,0,0.06)',
            }}
          >
            <div
              style={{
                padding: '10px 12px',
                borderBottom: '1px solid rgba(0,0,0,0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ fontWeight: 650, fontSize: 13 }}>Editor</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Tab = accept suggestion</div>
            </div>

            <textarea
              value={code}
              onChange={onChange}
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && suggestion) {
                  e.preventDefault()
                  applySuggestion()
                }
              }}
              style={{
                width: '100%',
                height: 520,
                padding: 12,
                border: 'none',
                outline: 'none',
                resize: 'vertical',
                fontFamily: monoFont,
                fontSize: 14,
                lineHeight: 1.4,
                borderRadius: 12,
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                background: 'white',
                border: '1px solid rgba(0,0,0,0.12)',
                borderRadius: 12,
                padding: 12,
                boxShadow: '0 6px 24px rgba(0,0,0,0.06)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontWeight: 650, fontSize: 13 }}>Autocomplete</div>
                <div style={{ fontSize: 12, opacity: 0.7 }}>{autoLoading ? 'thinking…' : ''}</div>
              </div>

              <div style={{ marginTop: 8, fontSize: 12, opacity: 0.72 }}>
                Mock suggestion for demo that comes after 0.6 seconds of idleness
              </div>

              <div
                style={{
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid rgba(0,0,0,0.10)',
                  background: suggestion ? 'rgba(0,0,0,0.02)' : 'rgba(0,0,0,0.01)',
                  minHeight: 120,
                  overflow: 'auto',
                }}
              >
                <pre
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontFamily: monoFont,
                    fontSize: 12,
                    opacity: suggestion ? 1 : 0.55,
                  }}
                >
                  {suggestion || '(waiting…)'}
                </pre>
              </div>

              {autoErr ? <div style={{ marginTop: 8, fontSize: 12, color: '#b00020' }}>{autoErr}</div> : null}

              <div style={{ marginTop: 10, display: 'flex', gap: 10 }}>
                <button
                  onClick={applySuggestion}
                  disabled={!suggestion}
                  style={{
                    flex: 1,
                    padding: '9px 10px',
                    borderRadius: 10,
                    border: '1px solid rgba(0,0,0,0.12)',
                    background: suggestion ? '#111' : '#f0f0f0',
                    color: suggestion ? 'white' : '#666',
                    cursor: suggestion ? 'pointer' : 'not-allowed',
                    fontWeight: 650,
                    fontSize: 13,
                  }}
                >
                  Insert (Tab)
                </button>

                <button
                  onClick={() => dispatch(setSuggestion(''))}
                  disabled={!suggestion}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 10,
                    border: '1px solid rgba(0,0,0,0.12)',
                    background: 'white',
                    cursor: suggestion ? 'pointer' : 'not-allowed',
                    fontWeight: 650,
                    fontSize: 13,
                    opacity: suggestion ? 1 : 0.5,
                  }}
                >
                  Clear
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
