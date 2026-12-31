// Hotkeys and their help dialog.

import { h } from './dom.js'
import { iconBtn } from './blocks.js'
import { SPEEDS } from '../core/clock.js'

const HELP = [
  ['1 到 9、0', '切换镜头'], ['空格', '暂停 / 继续'], ['[ ]', '前一天 / 后一天'], ['- =', '减速 / 加速'],
  ['H', '隐藏 / 显示界面'], ['T', '隐藏 / 显示头部'], ['A', '自动巡游'], ['P', '播放分镜短片'], ['R', '录制 / 停止'],
  ['L', '电影遮幅'], ['F', '跟随选中的对象'], ['W A S D', '漫游时走动'], ['Esc', '返回 / 自由视角']
]
const TWIN_HELP = [['M', '显示 / 隐藏设备图标'], ['N', '显示全部图标']]
const FLOOR_HELP = [['点击楼栋', '楼层分开，再点一层进去'], ['I', '进入 / 离开楼内'], [', .', '下一层 / 上一层']]

export class Help {
  constructor(engine, root) {
    const rows = [...HELP, ...(engine.twin ? TWIN_HELP : []), ...(engine.twin?.interior.views.size ? FLOOR_HELP : [])]
    this.close = iconBtn('close', '关闭', () => this.toggle(false))
    this.el = h('div.help', { role: 'dialog', 'aria-modal': 'true', 'aria-label': '快捷键', onclick: (e) => { if (e.target === this.el) this.toggle(false) } },
      h('div.help__card', {}, h('header', {}, h('h2', { text: '快捷键' }), this.close),
        h('dl', {}, ...rows.flatMap(([k, t]) => [h('dt', {}, h('kbd', { text: k })), h('dd', { text: t })]))))
    this.el.hidden = true
    root.append(this.el)
  }

  toggle(on = this.el.hidden) {
    if (on) this.back = document.activeElement
    this.el.hidden = !on
    if (on) this.close.focus()
    else this.back?.focus?.({ preventScroll: true })
  }
}

/** Escape steps back one level at a time: popup, help, short film, floor, walk / shot */
function back(E, hud) {
  if (hud.pops.close(true)) return
  if (!hud.helpBox.el.hidden) return hud.helpBox.toggle(false)
  if (E.director.playing) return E.director.stop()
  E.director.stopAuto()
  if (E.host.classList.contains('immersive')) return hud.leave()
  if (E.twin?.interior.active) return E.twin.back()
  E.camera.free()
}

function stepSpeed(c, dir) {
  const S = SPEEDS.filter((s) => s > 0)
  const i = Math.max(0, S.indexOf(c.speed))
  c.speed = S[Math.max(0, Math.min(S.length - 1, i + dir))]
}

/** key (lower case) -> action; `walk: false` keys are ignored while walking (WASD) */
function actions(E, hud) {
  const T = E.twin
  const I = T?.interior
  const day = (d) => E.jumpTo(Math.max(E.clock.dayStart, Math.floor(E.clock.day) + d + 0.15))
  const board = (rec) => (E.director.playing ? E.director.stop() : hud.playBoard(E.scene.storyboards?.[0], rec))
  const floors = !!T?.interior.views.size
  return {
    ' ': () => hud.nav.togglePlay(),
    '[': () => day(-1),
    ']': () => day(1),
    '-': () => stepSpeed(E.clock, -1),
    '=': () => stepSpeed(E.clock, 1),
    '+': () => stepSpeed(E.clock, 1),
    h: () => hud.immersive(),
    t: () => hud.setHeader(),
    l: () => hud.letterbox(),
    r: () => board(true),
    p: () => board(false),
    f: () => { if (E.picker.selected) { E.director.stopAuto(); E.camera.follow(E.picker.selected) } },
    '?': () => hud.help(),
    a: { walk: false, run: () => hud.toggleAuto() },
    m: T && (() => { T.markers.enabled = !T.markers.enabled }),
    n: T && (() => { T.markers.showAll = !T.markers.showAll }),
    i: floors && { walk: false, run: () => hud.toggleInterior() },
    ',': floors && { walk: false, run: () => { if (I.active) T.step(-1) } },
    '.': floors && { walk: false, run: () => { if (I.active) T.step(1) } },
    escape: () => back(E, hud)
  }
}

/** the rest would steal the camera or the clock from a film that is playing */
const FILM_KEYS = new Set(['escape', 'p', 'r', 't', 'l'])

export function bindKeys(E, hud) {
  const map = actions(E, hud)
  E.scope.on(E.keyTarget, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const field = e.target.closest?.('input,textarea,select,[contenteditable]')
    if (field && e.key !== 'Escape') return
    // Space on a focused button already presses it
    if (e.key === ' ' && e.target.closest?.('button')) return
    // never scroll the page around the scene
    if (e.key === ' ') e.preventDefault()
    const key = e.key.toLowerCase()
    if (E.director.playing && !FILM_KEYS.has(key)) return
    const walking = E.camera.mode === 'walk'
    const act = map[key]
    if (!act) {
      if (!walking) hud.nav.shots.key(e.key)
      return
    }
    if (walking && act.walk === false) return
    if (typeof act === 'function') act()
    else act.run()
    hud.sync()
  })
}
