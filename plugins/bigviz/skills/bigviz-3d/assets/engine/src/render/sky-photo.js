// Photographed sky dome drawn over the Preetham sky. The panorama is turned to the current sun
// bearing and stretched in elevation so its sun glow sits where the light comes from. Clouds are
// procedural (cover follows the weather). Around sunrise / sunset the dome fades out and the
// Preetham gradient shows; at night a star panorama takes over.

import * as THREE from 'three'
import { libraryTexture, libraryFailed } from './library.js'

/** sun position in the day panorama: u (0..1 from the left), elevation in radians */
const PHOTO = { sunU: 0.6008, sunEl: 0.5077, keep: 0.53 }

const vertexShader = `varying vec3 vDir;
void main() {
  vDir = (modelMatrix * vec4(position, 0.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w * 0.999999;
}`

const fragmentShader = `varying vec3 vDir;
uniform sampler2D uDay, uNight;
uniform vec3 uSun, uHaze;
uniform vec4 uPhoto; // sunU, sunEl, keep, gain
uniform float uDayK, uNightK, uCover, uTime, uDisc;
const float HP = 1.5707963, TAU = 6.2831853;
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}
vec3 pano(sampler2D t, float u, float el) { return texture2D(t, vec2(fract(u), 1.0 - (HP - el) / (2.0 * HP * uPhoto.z))).rgb; }
void main() {
  vec3 d = normalize(vDir);
  float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.z, d.x);
  float sunEl = max(asin(clamp(uSun.y, -1.0, 1.0)), 0.12);
  float pe = el < sunEl ? el * uPhoto.y / sunEl : uPhoto.y + (el - sunEl) * (HP - uPhoto.y) / (HP - sunEl);
  vec3 day = pano(uDay, (az - atan(uSun.z, uSun.x)) / TAU + uPhoto.x, max(pe, 0.035));
  float s = max(dot(d, normalize(uSun)), 0.0);
  day *= uPhoto.w * (1.0 + 1.4 * pow(s, 60.0));
  day += vec3(1.0, 0.94, 0.84) * smoothstep(0.99985, 0.99995, s) * 14.0 * uDisc * (1.0 - uCover);

  // cumulus layer on a plane above the city, thinning toward the horizon
  vec2 q = d.xz / (max(d.y, 0.0) + 0.16);
  vec2 drift = vec2(uTime * 0.0035, uTime * 0.0012);
  float warp = fbm(q * 0.9 + drift + 4.0);
  float n = fbm(q * 1.25 + drift + warp * 0.9);
  float edge = mix(0.56, 0.22, uCover);
  float dens = smoothstep(edge, edge + 0.24, n);
  float lit = smoothstep(edge + 0.02, edge + 0.42, fbm(q * 1.25 + drift + warp * 0.9 + normalize(uSun.xz + 1e-4) * 0.12));
  vec3 cloud = mix(vec3(1.02, 1.0, 0.97), vec3(0.42, 0.46, 0.53), lit * 0.75) * mix(1.15, 0.5, uCover);
  cloud += vec3(1.0, 0.9, 0.75) * pow(s, 8.0) * (1.0 - dens) * 0.5;
  day = mix(day, cloud, dens * smoothstep(0.02, 0.2, d.y) * mix(0.8, 0.97, uCover));

  vec3 st = pano(uNight, az / TAU + 0.1, max(el, 0.35));
  float l = dot(st, vec3(0.3, 0.6, 0.1));
  vec3 night = mix(vec3(l), st, 0.35) * vec3(0.62, 0.74, 1.05) * (0.05 + 0.5 * pow(l, 2.2)) * (1.0 - uCover * 0.85);
  night += vec3(0.05, 0.045, 0.05) * exp(-max(el, 0.0) * 6.0); // city glow

  float a = max(uDayK, uNightK);
  vec3 c = mix(night, day, uDayK / max(1e-4, uDayK + uNightK));
  c = mix(c, uHaze, (1.0 - smoothstep(0.0, 0.11, el)) * mix(0.9, 1.0, uCover));
  c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(max(c, 0.0), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Dome material; the same instance is used for the background and for the environment bake */
export class PhotoSky {
  constructor() {
    const pano = (f) => libraryTexture(f, { srgb: true, wrap: 'x', mips: false })
    this.material = new THREE.ShaderMaterial({
      name: 'sky.photo', vertexShader, fragmentShader, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: {
        uDay: { value: pano('sky/day.webp') }, uNight: { value: pano('sky/night.webp') },
        uSun: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: new THREE.Color('#bcc8d4') },
        uPhoto: { value: new THREE.Vector4(PHOTO.sunU, PHOTO.sunEl, PHOTO.keep, 1.15) },
        uDayK: { value: 1 }, uNightK: { value: 0 }, uCover: { value: 0 }, uTime: { value: 0 }, uDisc: { value: 1 }
      }
    })
    this.geometry = new THREE.SphereGeometry(1, 48, 24)
  }

  /** false when the day panorama could not be loaded: the computed sky shows instead */
  get ready() {
    return !libraryFailed('sky/day.webp')
  }

  mesh(radius) {
    const m = new THREE.Mesh(this.geometry, this.material)
    m.name = 'sky.photo'
    m.scale.setScalar(radius)
    m.frustumCulled = false
    m.renderOrder = -10
    m.raycast = () => {}
    return m
  }

  update(sun, cover, time) {
    const u = this.material.uniforms
    u.uSun.value.copy(sun)
    u.uCover.value = cover
    u.uTime.value = time
    u.uDayK.value = !this.ready ? 0 : THREE.MathUtils.smoothstep(sun.y, 0.05, 0.24)
    u.uNightK.value = libraryFailed('sky/night.webp') ? 0 : 1 - THREE.MathUtils.smoothstep(sun.y, -0.2, -0.04)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
