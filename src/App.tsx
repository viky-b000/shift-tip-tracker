import { useEffect, useMemo, useState } from 'react'
import './App.css'

type ShiftKind = 'AM' | 'PM'

interface Shift {
  id: string
  date: string // YYYY-MM-DD
  kind: ShiftKind
  hours: number
  sales: number
  cashTips: number
  cardTips: number
  sample: boolean
}

const STORAGE_KEY = 'shift-tip-tracker:shifts:v1'

const SAMPLE_SHIFTS: Shift[] = [
  { id: 'sample-1', date: '2026-12-16', kind: 'PM', hours: 8, sales: 1240, cashTips: 96, cardTips: 142, sample: true },
  { id: 'sample-2', date: '2026-12-17', kind: 'AM', hours: 7.25, sales: 980, cashTips: 74, cardTips: 118, sample: true },
  { id: 'sample-3', date: '2026-12-18', kind: 'PM', hours: 8, sales: 1510, cashTips: 121, cardTips: 165, sample: true },
]

function loadShifts(): Shift[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Shift[]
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
  const [kind, setKind] = useState<ShiftKind>('PM')
  const [hours, setHours] = useState('8')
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

  function addShift(e: React.FormEvent) {
    e.preventDefault()
    const h = Number(hours)
    const sa = Number(sales)
    const ca = Number(cashTips)
    const cd = Number(cardTips)
    if (!date) return setError('Pick a date for the shift.')
    if (!h || h <= 0 || h > 16) return setError('Hours should be between 0 and 16.')
    if (sa < 0 || ca < 0 || cd < 0 || sales === '' || cashTips === '' || cardTips === '') {
      return setError('Sales and tips need a number — use 0 if there were none.')
    }
    setError('')
    const shift: Shift = {
      id: crypto.randomUUID(),
      date,
      kind,
      hours: h,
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
            Shift
            <select value={kind} onChange={(e) => setKind(e.target.value as ShiftKind)}>
              <option value="AM">AM — 5:45am–1pm</option>
              <option value="PM">PM — 1pm–9pm</option>
            </select>
          </label>
          <label>
            Hours worked
            <input type="number" min="0" max="16" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} required />
          </label>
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
              <tr><th>Date</th><th>Shift</th><th>Hours</th><th>Sales</th><th>Cash</th><th>Card</th><th>Total tips</th><th></th></tr>
            </thead>
            <tbody>
              {weekShifts.map((s) => (
                <tr key={s.id}>
                  <td>{fmtDate(s.date)}{s.sample ? ' *' : ''}</td>
                  <td>{s.kind}</td>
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
