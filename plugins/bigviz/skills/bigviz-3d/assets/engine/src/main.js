// Standalone page: read the URL, mount the scene over the whole window and expose
// window.__diorama for automation (verify / record scripts, other AIs driving the scene).
//
// URL params: scene, day, speed, weather, hour, shot, quality (low|medium|high), fps,
//             style (realistic|diorama), twin (off|mock|ws://...|mqtt:wss://...),
//             ui=0 (immersive), header=0 (dashboard without the title bar), auto=1 (auto director), play=<storyboard id>, record=1

import { mount } from './mount.js'

const q = new URLSearchParams(location.search)
const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined)
const str = (k) => q.get(k) || undefined

/** ?twin=off | mock | ws://host:port/path | mqtt:wss://broker/mqtt (needs global mqtt.js) */
function twinOpts(v) {
  if (v == null) return undefined
  if (v === 'off' || v === '0') return false
  if (/^wss?:\/\//.test(v)) return { adapter: { type: 'ws', url: v } }
  if (v.startsWith('mqtt:')) return { adapter: { type: 'mqtt', url: v.slice(5) } }
  return { adapter: { type: 'mock', seed: Number(v) || undefined } }
}

async function boot() {
  const view = await mount(document.getElementById('app'), {
    scene: str('scene'), day: num('day'), hour: num('hour'), speed: num('speed'), fps: num('fps'),
    weather: str('weather'), shot: str('shot'), quality: str('quality'), style: str('style'),
    twin: twinOpts(q.get('twin')), header: q.get('header') !== '0', hotkeys: 'window'
  })
  if (q.get('ui') === '0') view.ui(false)
  if (q.get('auto') === '1') view.hud.toggleAuto()
  if (q.has('play')) view.engine.scope.after(600, () => view.play(q.get('play'), q.get('record') === '1'))
  window.__diorama = view
}

boot().catch((err) => {
  console.error(err)
  window.__diorama = { ready: false, error: String(err?.stack || err) }
})
