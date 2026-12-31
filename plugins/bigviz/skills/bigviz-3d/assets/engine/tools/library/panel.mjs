// The quadruped's flanks carry cut-out lettering. Fit a smooth surface r(angle, x) to the shell
// around it, drop the lettered faces and close the hole with the fitted panel.

const C = { y: 0.02, z: -0.01 }
const X = [-0.112, 0.112], Z = [0.004, 0.0585]
const basis = (a, x) => { const o = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 3; j++) o.push(a ** i * (x * 8) ** j); return o }

function solve(rows, rhs) {
  const n = rows[0].length
  const A = Array.from({ length: n }, () => new Float64Array(n + 1))
  rows.forEach((r, k) => { for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; A[i][n] += r[i] * rhs[k] } })
  for (let i = 0; i < n; i++) {
    A[i][i] += 1e-9
    let p = i
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k
    ;[A[i], A[p]] = [A[p], A[i]]
    for (let k = 0; k < n; k++) { if (k === i) continue; const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j] }
  }
  return A.map((r, i) => r[n] / r[i])
}

/** @param {{position:number[], normal:number[]}} soup triangle soup in MuJoCo axes; returns { shell, panel(nx, na) } */
export function closeFlanks(soup) {
  const P = soup.position, n = P.length / 3
  const polar = (i, s) => { const y = P[i * 3 + 1] * s - C.y, z = P[i * 3 + 2] - C.z; return [Math.atan2(z, y), Math.hypot(y, z)] }
  const inside = (i, s, m = 0) => P[i * 3] > X[0] - m && P[i * 3] < X[1] + m && P[i * 3 + 2] > Z[0] - m && P[i * 3 + 2] < Z[1] + m && P[i * 3 + 1] * s > 0.045
  const fits = {}
  let worst = 0
  for (const s of [1, -1]) {
    let set = []
    for (let i = 0; i < n; i++) if (inside(i, s, 0.012)) { const [a, r] = polar(i, s); if (r > 0.05) set.push([basis(a, P[i * 3]), r]) }
    let k
    for (let it = 0; it < 6; it++) {
      k = solve(set.map((v) => v[0]), set.map((v) => v[1]))
      const tol = [0.004, 0.003, 0.002, 0.0015, 0.001, 0.001][it]
      // letter walls and the inner skin sit below the outer surface: reject those harder
      set = set.filter(([b, r]) => { const e = r - b.reduce((t, v, j) => t + v * k[j], 0); return e > -tol * 0.6 && e < tol })
    }
    for (const [b, r] of set) worst = Math.max(worst, Math.abs(r - b.reduce((t, v, j) => t + v * k[j], 0)))
    fits[s] = k
  }
  const R = (s, a, x) => basis(a, x).reduce((t, v, j) => t + v * fits[s][j], 0)
  const shell = { position: [], normal: [] }
  for (let t = 0; t < n; t += 3) {
    const drop = [1, -1].some((s) => [0, 1, 2].every((c) => inside(t + c, s, 0.001) && polar(t + c, s)[1] > R(s, polar(t + c, s)[0], P[(t + c) * 3]) - 0.012))
    if (!drop) for (const k of ['position', 'normal']) shell[k].push(...soup[k].slice(t * 3, t * 3 + 9))
  }
  const point = (s, a, x, off) => { const r = R(s, a, x) + off; return [x, (C.y + r * Math.cos(a)) * s, C.z + r * Math.sin(a)] }
  const panel = (nx, na) => {
    const out = { position: [], normal: [] }
    for (const s of [1, -1]) {
      // angle range that covers Z at each x
      const angle = (x, z) => { let a = 0.3; for (let i = 0; i < 40; i++) a += (z - point(s, a, x, 0)[2]) * 6; return a }
      const at = (i, j) => {
        const x = X[0] - 0.004 + (X[1] - X[0] + 0.008) * (i / nx)
        const a = angle(x, Z[0] - 0.003) + (angle(x, Z[1] + 0.0005) - angle(x, Z[0] - 0.003)) * (j / na)
        const p = point(s, a, x, 0.0005), u = point(s, a + 0.01, x, 0.0005), v = point(s, a, x + 0.002, 0.0005)
        const e = [u[0] - p[0], u[1] - p[1], u[2] - p[2]], f = [v[0] - p[0], v[1] - p[1], v[2] - p[2]]
        let m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
        const l = Math.hypot(...m) * (m[1] * s < 0 ? -1 : 1)
        return [p, m.map((c) => c / l)]
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) {
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
        const o = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]
        for (const c of o) { out.position.push(...q[c][0]); out.normal.push(...q[c][1]) }
      }
    }
    return out
  }
  return { shell, panel, worst }
}
