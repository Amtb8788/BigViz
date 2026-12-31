// Scope: owns every listener, timer and frame callback a mounted scene creates, so one
// dispose() call takes all of them down. Embedding pages mount / unmount scenes many times;
// anything registered on window or a timer must go through a scope.

export class Scope {
  constructor() {
    this.ac = new AbortController()
    this.offs = new Set()
  }

  get disposed() {
    return this.ac.signal.aborted
  }

  /** addEventListener that is removed on dispose */
  on(target, type, fn, opts = {}) {
    if (!this.disposed) target.addEventListener(type, fn, { ...opts, signal: this.ac.signal })
  }

  /** setInterval that stops on dispose */
  every(ms, fn) {
    if (this.disposed) return
    const id = setInterval(fn, ms)
    this.offs.add(() => clearInterval(id))
  }

  /** setTimeout that is cancelled on dispose */
  after(ms, fn) {
    if (this.disposed) return
    const off = () => clearTimeout(id)
    const id = setTimeout(() => { this.offs.delete(off); fn() }, ms)
    this.offs.add(off)
  }

  /** requestAnimationFrame that is cancelled on dispose */
  nextFrame(fn) {
    if (this.disposed) return
    const off = () => cancelAnimationFrame(id)
    const id = requestAnimationFrame((t) => { this.offs.delete(off); fn(t) })
    this.offs.add(off)
  }

  /** run `off` on dispose (at once when already disposed) */
  add(off) {
    if (this.disposed) off()
    else this.offs.add(off)
  }

  dispose() {
    if (this.disposed) return
    this.ac.abort()
    const offs = [...this.offs].reverse()
    this.offs.clear()
    for (const off of offs) {
      // one failing cleanup must not leave the rest running
      try { off() } catch (err) { console.warn('[scope] cleanup failed', err) }
    }
  }
}
