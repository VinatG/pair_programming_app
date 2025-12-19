import React from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import Room from './pages/Room'
import { apiBase } from './lib/config'

const card: React.CSSProperties = {
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 12,
  padding: 16,
  background: 'white',
  boxShadow: '0 6px 24px rgba(0,0,0,0.06)',
}

const input: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid rgba(0,0,0,0.18)',
  outline: 'none',
  fontSize: 14,
}

function Home() {
  const [creating, setCreating] = React.useState(false)
  const [roomId, setRoomId] = React.useState('')
  const [err, setErr] = React.useState<string | null>(null)
  const nav = useNavigate()

  const createRoom = async () => {
    setErr(null)
    setCreating(true)
    try {
      const res = await fetch(`${apiBase}/rooms`, { method: 'POST' })
      if (!res.ok) throw new Error(`Create room failed (${res.status})`)
      const data = await res.json()
      nav(`/room/${data.roomId}`)
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to create room')
    } finally {
      setCreating(false)
    }
  }

  const joinRoom = () => {
    setErr(null)
    const v = roomId.trim()
    if (!v) return setErr('Enter a room id (UUID).')
    nav(`/room/${v}`)
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f6f7fb', fontFamily: 'system-ui', color: '#111' }}>
      <div style={{ maxWidth: 980, margin: '0 auto', padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>Pair Programming Assesment</h1>
            <div style={{ marginTop: 6, opacity: 0.8, fontSize: 13 }}>
              Real-time code with mock autocomplete.
            </div>
          </div>


        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 18 }}>
          <div style={card}>
            <div style={{ fontWeight: 650 }}>Create a new room</div>

            <button
              onClick={createRoom}
              disabled={creating}
              style={{
                marginTop: 12,
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(0,0,0,0.12)',
                background: creating ? '#f0f0f0' : '#111',
                color: creating ? '#555' : 'white',
                cursor: creating ? 'not-allowed' : 'pointer',
                fontWeight: 600,
              }}
            >
              {creating ? 'Creating…' : 'Create room'}
            </button>
          </div>

          <div style={card}>
            <div style={{ fontWeight: 650 }}>Join an existing room</div>
            <div style={{ fontSize: 13, opacity: 0.75, marginTop: 6 }}>
              Paste the room id (UUID) to join.
            </div>

            <div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
              <input
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') joinRoom()
                }}
                placeholder="e.g. 0d4d7f8a-6b2d-4b33-bb33-8e3e9d0a0b6b"
                style={{ ...input, flex: 1 }}
              />
              <button
                onClick={joinRoom}
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid rgba(0,0,0,0.12)',
                  background: 'white',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Join
              </button>
            </div>

            {err ? (
              <div style={{ marginTop: 10, fontSize: 13, color: '#b00020' }}>
                {err}
              </div>
            ) : null}
          </div>
        </div>

      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/room/:roomId" element={<Room />} />
    </Routes>
  )
}
