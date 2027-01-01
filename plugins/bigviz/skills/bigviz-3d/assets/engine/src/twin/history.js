// Alarm counts per hour for today and yesterday (simulated days), plus today's ranking by kind.
// The clock's days start at 06:00, so slot 0 is 06:00 and slot 23 is 05:00 of the next morning.
// Pure logic. A demo adapter may offer backfill(day) -> [{ hour, name }] so charts have a past;
// real adapters start empty and fill up as alarms arrive.

export const DAY_START = 6

/** hours since the day began, 0 <= n < 24 */
export const sinceStart = (hour) => (((hour - DAY_START) % 24) + 24) % 24

export const hhmm = (hour) => `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`

/** local time as { day, hour, text }; the day number changes at 06:00 like the days of a scene */
export function wallTime(d) {
  const hour = d.getHours() + d.getMinutes() / 60
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) - (hour < DAY_START ? 1 : 0)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return { day, hour, text: `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${time}` }
}

const empty = () => ({ hours: new Array(24).fill(0), kinds: new Map() })

export class AlarmHistory {
  /** @param {{ day: number, hour: number, backfill?: (day: number) => { hour: number, name: string }[] }} o */
  constructor({ day, hour, backfill }) {
    this.backfill = backfill || (() => [])
    this._rebuild(day, hour)
  }

  _count(bucket, hour, name) {
    bucket.hours[Math.floor(sinceStart(hour))]++
    bucket.kinds.set(name, (bucket.kinds.get(name) || 0) + 1)
  }

  _rebuild(day, hour) {
    this.day = day
    this.hour = hour
    this.today = empty()
    this.before = empty()
    for (const a of this.backfill(day)) if (sinceStart(a.hour) < sinceStart(hour)) this._count(this.today, a.hour, a.name)
    for (const a of this.backfill(day - 1)) this._count(this.before, a.hour, a.name)
  }

  /**
   * Follow the clock: the next day shifts the buckets, any other jump starts over. So does a
   * clock that falls back within the day; up to two hours are let through for daylight saving.
   */
  sync(day, hour, jumped = false) {
    if (day === this.day && sinceStart(this.hour) - sinceStart(hour) > 2) jumped = true
    this.hour = hour
    if (day === this.day && !jumped) return
    if (day === this.day + 1 && !jumped) {
      this.day = day
      this.before = this.today
      this.today = empty()
    } else this._rebuild(day, hour)
  }

  add(hour, name) {
    this._count(this.today, hour, name)
  }

  get total() {
    return this.today.hours.reduce((a, n) => a + n, 0)
  }

  /** today's alarm kinds, most frequent first */
  ranking(limit = 6) {
    return [...this.today.kinds].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1)).slice(0, limit)
  }
}
