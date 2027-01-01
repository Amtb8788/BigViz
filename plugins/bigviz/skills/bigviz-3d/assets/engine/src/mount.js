// Embed a scene in any page or framework:
//
//   import { mount } from './mount.js'
//   const view = await mount(document.querySelector('#map'), { scene: 'park' })
//   view.shot('lake')          // same API as window.__diorama
//   await view.remount({ scene: 'factory' })   // `view` now drives the factory
//   view.dispose()             // removes DOM, listeners, timers and GPU memory
//
// A component that may unmount while the scene is loading passes `signal` (AbortController)
// and aborts it on unmount; mount() then resolves to null.
//
// The container needs a size of its own; the scene fills it and follows its resizes.
// One mounted scene at a time per page is the supported case: the material palette and night
// lights are shared by module, so two live scenes would have to use the same style and hour.

import './ui/style.css'
import { Engine } from './engine.js'
import { createApi } from './api.js'
import { HUD } from './ui/hud.js'
import { h } from './ui/dom.js'
import { SCENES } from './scenes/index.js'
import { loadAssets } from './render/assets.js'
import { loadLibrary, libraryReady } from './render/library.js'
import { resolveStyle } from './render/style.js'

export function webglOK() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

function buildDom(host, label) {
  const canvas = h('canvas.bv-stage', { 'aria-label': label, role: 'img' })
  const text = h('div.loading__text', { text: '正在搭建场景…' })
  const loading = h('div.bv-loading', { role: 'status' }, h('div.loading__title', { text: 'BIGVIZ 3D' }), h('div.loading__bar', {}, h('i')), text)
  const ui = h('div.bv-ui')
  const parts = [canvas, h('div.bv-tilt', { 'aria-hidden': 'true' }, h('i'), h('i')), ui, loading]
  host.classList.add('bigviz')
  host.append(...parts)
  const remove = () => {
    parts.forEach((p) => p.remove())
    host.classList.remove('bigviz', 'immersive', 'directing', 'letterboxed', 'css-tilt')
  }
  return { canvas, ui, loading, text, remove }
}

/** which element hears the hotkeys: the whole window, only the focused scene, or nobody */
function keyTarget(host, hotkeys, scope) {
  if (hotkeys === false) return new EventTarget()
  if (hotkeys === 'window') return window
  if (!host.hasAttribute('tabindex')) {
    host.tabIndex = -1
    scope.add(() => host.removeAttribute('tabindex'))
  }
  scope.on(host, 'pointerdown', (e) => { if (!e.target.closest?.('button,input,select,textarea')) host.focus({ preventScroll: true }) })
  return host
}

/**
 * @param {HTMLElement} host sized container
 * @param {object} [opts]
 * @param {string|object} [opts.scene] scene id (scenes/index.js) or a scene pack object
 * @param {boolean} [opts.ui] false = canvas only, bring your own controls
 * @param {boolean} [opts.header] false = dashboard without its title bar, for pages that have one
 * @param {boolean|'window'} [opts.hotkeys] true = while the scene has focus (default)
 * @param {string} [opts.assetBase] URL prefix of the models / textures folder
 * @param {number} [opts.day] @param {number} [opts.hour] @param {number} [opts.speed]
 * @param {string} [opts.weather] @param {string} [opts.shot]
 * @param {'low'|'medium'|'high'} [opts.quality] fixed tier; omit for automatic
 * @param {string} [opts.style] @param {number} [opts.fps] @param {object|false} [opts.twin]
 * @param {AbortSignal} [opts.signal] abort = dispose, also while the scene is still loading
 * @returns {Promise<object|null>} automation API + { hud, dispose(), remount(next) }; null when
 *   it was disposed, aborted or replaced by another mount() before it was ready
 */
export function mount(host, opts = {}) {
  return start(host, opts, { stop: () => {} })
}

/** host -> session that owns it: a second mount() on the same element replaces the first */
const owners = new WeakMap()

/** @param {{ stop: () => void }} session shared by a view and its remounts; stop() ends the current one */
async function start(host, opts, session) {
  session.stop()
  owners.get(host)?.stop()
  owners.set(host, session)
  const dom = buildDom(host, opts.label || '三维场景')
  let engine = null
  let gone = false
  const stop = () => {
    if (gone) return
    gone = true
    opts.signal?.removeEventListener('abort', stop)
    try { engine?.dispose() } finally { dom.remove() }
  }
  session.stop = stop
  if (opts.signal?.aborted) stop()
  opts.signal?.addEventListener('abort', stop)
  try {
    if (!webglOK()) throw new Error('此浏览器未启用 WebGL（硬件加速）。请在设置中开启图形加速后刷新。')
    const pack = typeof opts.scene === 'object' ? opts.scene : (await (SCENES[opts.scene] || SCENES.construction)()).default
    if (gone) return null
    const base = opts.assetBase ?? import.meta.env?.BASE_URL ?? '/'
    if (resolveStyle({ opt: opts.style, scene: pack.style }) === 'realistic') await loadLibrary({ base })
    if (gone) return null
    engine = new Engine(dom.canvas, { host, day: opts.day, quality: opts.quality || 'medium', autoQuality: !opts.quality, fps: opts.fps, style: opts.style, twin: opts.twin })
    engine.keyTarget = keyTarget(host, opts.hotkeys, engine.scope)
    // your own models listed in public/models/index.json; procedural ones otherwise
    await loadAssets({ renderer: engine.stage.renderer, base: opts.assetBase })
    if (gone) return null
    engine.load(pack)
    await libraryReady()
    if (gone) return null
    return present(host, opts, session, engine, dom)
  } catch (err) {
    if (gone) return null
    // keep the loading card up with the reason; the caller decides whether to dispose
    dom.text.textContent = `加载失败：${err.message}`
    engine?.dispose()
    throw Object.assign(err, { dispose: stop })
  }
}

/** scene is built: size it, apply the start options, show it and hand out the view */
function present(host, opts, session, engine, dom) {
  const fit = () => engine.resize(host.clientWidth, host.clientHeight)
  const ro = new ResizeObserver(fit)
  ro.observe(host)
  engine.scope.add(() => ro.disconnect())
  fit()
  if (opts.speed != null) engine.clock.speed = opts.speed
  if (opts.weather) engine.weather.set(opts.weather)
  if (opts.hour != null) engine.clock.lockHour = opts.hour
  const hud = opts.ui === false ? null : new HUD(engine, dom.ui, { header: opts.header })
  const api = createApi(engine, hud)
  if (opts.shot) api.shot(opts.shot, 0)
  engine.start()
  engine.scope.nextFrame(() => dom.loading.classList.add('is-done'))
  // one view object per session, refilled on every remount, so callers can keep the first one
  const view = (session.view ??= {})
  Object.defineProperties(view, Object.getOwnPropertyDescriptors(Object.assign(api, {
    hud,
    dispose: () => session.stop(),
    /** start again in the same container (switch scene, style ...); this view drives the new scene */
    remount: (next = {}) => start(host, { ...opts, ...next }, session)
  })))
  return view
}
