import { useEffect, useMemo, useState } from 'react'
import './App.css'

interface Shift {
  id: string
  date: string // YYYY-MM-DD
  startTime: string // "HH:MM", 24-hour
  endTime: string // "HH:MM", 24-hour
  hours: number // computed from start/end at save time
  sales: number
  cashTips: number
  cardTips: number
  sample: boolean
}

const STORAGE_KEY = 'shift-tip-tracker:shifts:v1'

const SAMPLE_SHIFTS: Shift[] = [
  { id: 'sample-1', date: '2026-12-16', startTime: '13:00', endTime: '21:00', hours: 8, sales: 1240, cashTips: 96, cardTips: 142, sample: true },
  { id: 'sample-2', date: '2026-12-17', startTime: '05:45', endTime: '13:00', hours: 7.25, sales: 980, cashTips: 74, cardTips: 118, sample: true },
  { id: 'sample-3', date: '2026-12-18', startTime: '13:00', endTime: '21:00', hours: 8, sales: 1510, cashTips: 121, cardTips: 165, sample: true },
]

// Older saved shifts used kind: 'AM' | 'PM' instead of start/end times.
// AM was 5:45am–1pm, PM was 1pm–9pm.
function migrateShift(s: any): Shift | null {
  if (!s || typeof s.date !== 'string') return null
  if (typeof s.startTime === 'string' && typeof s.endTime === 'string') {
    return { ...s, hours: hoursBetween(s.startTime, s.endTime) }
  }
  if (s.kind === 'AM' || s.kind === 'PM') {
    const startTime = s.kind === 'AM' ? '05:45' : '13:00'
    const endTime = s.kind === 'AM' ? '13:00' : '21:00'
    return { ...s, startTime, endTime, hours: hoursBetween(startTime, endTime) }
  }
  return null
}

function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

// Hours between two "HH:MM" times. An end time at or before the start
// time is read as crossing midnight (e.g. 9pm–2am is 5 hours).
function hoursBetween(start: string, end: string): number {
  let diff = toMinutes(end) - toMinutes(start)
  if (diff <= 0) diff += 24 * 60
  return diff / 60
}

function fmtTime(t: string): string {
  const mins = toMinutes(t)
  const h24 = Math.floor(mins / 60) % 24
  const m = mins % 60
  const ampm = h24 < 12 ? 'am' : 'pm'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return m === 0 ? `${h12}${ampm}` : `${h12}:${String(m).padStart(2, '0')}${ampm}`
}

function loadShifts(): Shift[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as any[]
      const migrated = parsed.map(migrateShift).filter((s): s is Shift => s !== null)
      if (migrated.length) return migrated
    }
  } catch {
    // fall through to sample data
  }
  return SAMPLE_SHIFTS
}

function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`)
  const day = d.getDay() // 0 = Sunday
  const diff = (day + 6) % 7 // days since Monday
  d.setDate(d.getDate() - diff)
  return d.toISOString().slice(0, 10)
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function fmtDate(dateStr: string): string {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function money(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function App() {
  const [shifts, setShifts] = useState<Shift[]>(loadShifts)
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [startTime, setStartTime] = useState('13:00')
  const [endTime, setEndTime] = useState('21:00')
  const [sales, setSales] = useState('')
  const [cashTips, setCashTips] = useState('')
  const [cardTips, setCardTips] = useState('')
  const [error, setError] = useState('')
  const [weekStart, setWeekStart] = useState(() =>
    shifts.length ? mondayOf([...shifts].sort((a, b) => b.date.localeCompare(a.date))[0].date) : mondayOf(new Date().toISOString().slice(0, 10)),
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shifts))
  }, [shifts])

  const weeks = useMemo(() => {
    const set = new Set(shifts.map((s) => mondayOf(s.date)))
    return [...set].sort().reverse()
  }, [shifts])

  const weekShifts = useMemo(
    () => shifts.filter((s) => mondayOf(s.date) === weekStart).sort((a, b) => a.date.localeCompare(b.date)),
    [shifts, weekStart],
  )

  const totals = useMemo(() => {
    const t = { shifts: weekShifts.length, hours: 0, sales: 0, cash: 0, card: 0 }
    for (const s of weekShifts) {
      t.hours += s.hours
      t.sales += s.sales
      t.cash += s.cashTips
      t.card += s.cardTips
    }
    const tips = t.cash + t.card
    return { ...t, tips, tipsPerHour: t.hours > 0 ? tips / t.hours : 0, avgTips: t.shifts > 0 ? tips / t.shifts : 0 }
  }, [weekShifts])

  const hasSample = shifts.some((s) => s.sample)

  const formHours = startTime && endTime ? hoursBetween(startTime, endTime) : 0

  function addShift(e: React.FormEvent) {
    e.preventDefault()
    const sa = Number(sales)
    const ca = Number(cashTips)
    const cd = Number(cardTips)
    if (!date) return setError('Pick a date for the shift.')
    if (!startTime || !endTime) return setError('Pick a start and end time.')
    if (!formHours || formHours > 16) return setError('That shift is longer than 16 hours — check the times.')
    if (sa < 0 || ca < 0 || cd < 0 || sales === '' || cashTips === '' || cardTips === '') {
      return setError('Sales and tips need a number — use 0 if there were none.')
    }
    setError('')
    const shift: Shift = {
      id: crypto.randomUUID(),
      date,
      startTime,
      endTime,
      hours: formHours,
      sales: sa,
      cashTips: ca,
      cardTips: cd,
      sample: false,
    }
    setShifts((prev) => [...prev, shift])
    setWeekStart(mondayOf(date))
    setSales('')
    setCashTips('')
    setCardTips('')
  }

  function removeShift(id: string) {
    setShifts((prev) => prev.filter((s) => s.id !== id))
  }

  function clearSample() {
    setShifts((prev) => prev.filter((s) => !s.sample))
  }

  return (
    <main className="page">
      <header>
        <h1>Shift &amp; Tip Tracker</h1>
        <p className="sub">Log each bartending shift, see the week add up.</p>
      </header>

      <section className="card">
        <h2>Add a shift</h2>
        <form onSubmit={addShift}>
          <label>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label>
            Start time
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </label>
          <label>
            End time
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </label>
          {formHours > 0 && (
            <p className="hint">That's {formHours % 1 === 0 ? formHours : formHours.toFixed(2)} hours.</p>
          )}
          <label>
            Sales ($)
            <input type="number" min="0" step="0.01" value={sales} onChange={(e) => setSales(e.target.value)} placeholder="0.00" required />
          </label>
          <label>
            Cash tips ($)
            <input type="number" min="0" step="0.01" value={cashTips} onChange={(e) => setCashTips(e.target.value)} placeholder="0.00" required />
          </label>
          <label>
            Card tips ($)
            <input type="number" min="0" step="0.01" value={cardTips} onChange={(e) => setCardTips(e.target.value)} placeholder="0.00" required />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit">Save shift</button>
        </form>
      </section>

      <section className="card">
        <h2>Weekly totals</h2>
        <div className="week-nav">
          <button type="button" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">←</button>
          <select
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            aria-label="Week starting"
          >
            {weeks.length === 0 && <option value={weekStart}>Week of {fmtDate(weekStart)}</option>}
            {weeks.map((w) => (
              <option key={w} value={w}>Week of {fmtDate(w)}</option>
            ))}
          </select>
          <button type="button" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">→</button>
        </div>
        <dl className="totals">
          <div><dt>Shifts</dt><dd>{totals.shifts}</dd></div>
          <div><dt>Hours</dt><dd>{totals.hours.toFixed(2)}</dd></div>
          <div><dt>Sales</dt><dd>{money(totals.sales)}</dd></div>
          <div><dt>Cash tips</dt><dd>{money(totals.cash)}</dd></div>
          <div><dt>Card tips</dt><dd>{money(totals.card)}</dd></div>
          <div><dt>Total tips</dt><dd>{money(totals.tips)}</dd></div>
          <div><dt>Tips / hour</dt><dd>{money(totals.tipsPerHour)}</dd></div>
          <div><dt>Avg tips / shift</dt><dd>{money(totals.avgTips)}</dd></div>
        </dl>
      </section>

      <section className="card">
        <h2>Shifts this week</h2>
        {weekShifts.length === 0 ? (
          <p className="empty">No shifts logged this week yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Date</th><th>Time</th><th>Hours</th><th>Sales</th><th>Cash</th><th>Card</th><th>Total tips</th><th></th></tr>
            </thead>
            <tbody>
              {weekShifts.map((s) => (
                <tr key={s.id}>
                  <td>{fmtDate(s.date)}{s.sample ? ' *' : ''}</td>
                  <td>{fmtTime(s.startTime)}–{fmtTime(s.endTime)}</td>
                  <td>{s.hours}</td>
                  <td>{money(s.sales)}</td>
                  <td>{money(s.cashTips)}</td>
                  <td>{money(s.cardTips)}</td>
                  <td>{money(s.cashTips + s.cardTips)}</td>
                  <td><button type="button" className="delete" onClick={() => removeShift(s.id)} aria-label={`Delete shift on ${s.date}`}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {hasSample && (
          <p className="sample-note">
            * Sample data, shown so you can see how the tracker works — not real shifts.
            <button type="button" className="link-button" onClick={clearSample}>Clear sample data</button>
          </p>
        )}
      </section>

      <footer>
        <p>Entries are saved in your browser, so they are still here when you come back.</p>
      </footer>
    </main>
  )
}
