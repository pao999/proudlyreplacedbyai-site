// 3D 房间：后面一台立体老电视在播 EP01 高光，屏幕的光染到前面的字上，字在地上投影子；滚动一句句点亮
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('c3d');
const SEC = document.getElementById('scene');
const SHOP = document.getElementById('shop');
const mobile = () => innerWidth / innerHeight < 0.9;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030303);
scene.fog = new THREE.Fog(0x030303, 7, 16);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);

scene.add(new THREE.AmbientLight(0xffffff, 0.05));
const key = new THREE.DirectionalLight(0x8fa3c8, 0.55); key.position.set(-4, 5, 4); scene.add(key);      // 冷色月光，让电视壳子看得见
const rim = new THREE.DirectionalLight(0xffb070, 0.45); rim.position.set(4, 3, -6); scene.add(rim);       // 背后暖色轮廓光

// 地板 + 后墙：接电视的光和字的影子
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.84 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.25; floor.receiveShadow = true; scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14),
  new THREE.MeshStandardMaterial({ color: 0x0e0e0e, roughness: 0.9 }));
wall.position.set(0, 4, -5.5); wall.receiveShadow = true; scene.add(wall);

// ---------- 老电视 ----------
const video = document.getElementById('srcvid');
video.play().catch(() => {});
const vtex = new THREE.VideoTexture(video);
vtex.colorSpace = THREE.SRGBColorSpace;

const screenMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: vtex }, uTime: { value: 0 }, uStatic: { value: 0 }, uGlitch: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D map; uniform float uTime,uStatic,uGlitch; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv=vUv-.5; float r=dot(uv,uv); uv*=1.+.12*r; uv+=.5;            // 显像管鼓面
      if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){ gl_FragColor=vec4(0,0,0,1); return; }
      float row=floor(uv.y*60.);
      uv.x+=uGlitch*(h(vec2(row,floor(uTime*20.)))-.5)*.25;                 // 信号撕裂
      vec3 c=vec3(texture2D(map,uv+vec2(.003*uGlitch,0.)).r, texture2D(map,uv).g, texture2D(map,uv-vec2(.003*uGlitch,0.)).b);
      float n=h(uv*vec2(320.,260.)+fract(uTime*7.3)*100.);
      c=mix(c,vec3(n),uStatic*.95)+ (n-.5)*.07;                              // 雪花
      c*=.82+.18*sin(uv.y*900.);                                              // 扫描线
      c+= .06*smoothstep(.0,.02,fract(uv.y*.5-uTime*.15))*(1.-smoothstep(.02,.08,fract(uv.y*.5-uTime*.15)));
      c*=1.-1.1*r;                                                            // 暗角
      gl_FragColor=vec4(c*1.35,1.);
    }`
});

const tv = new THREE.Group(); scene.add(tv);
const plastic = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.55, metalness: 0.05 });
const body = new THREE.Mesh(new RoundedBoxGeometry(2.0, 1.62, 1.5, 5, 0.14), plastic);
body.castShadow = true; tv.add(body);
const bezel = new THREE.Mesh(new RoundedBoxGeometry(1.62, 1.22, 0.06, 4, 0.08),
  new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.4 }));
bezel.position.set(-0.08, 0.1, 0.75); tv.add(bezel);
const sg = new THREE.PlaneGeometry(1.46, 1.08, 40, 30);
const pa = sg.attributes.position;
for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) / 0.73, y = pa.getY(i) / 0.54; pa.setZ(i, 0.07 * (1 - 0.5 * (x * x + y * y))); }
sg.computeVertexNormals();
const screen = new THREE.Mesh(sg, screenMat); screen.position.set(-0.08, 0.1, 0.79); tv.add(screen);
const knobMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.3, metalness: 0.4 });
for (const y of [0.32, -0.02]) {
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 24), knobMat);
  k.rotation.x = Math.PI / 2; k.position.set(0.86, y, 0.76); tv.add(k);
}
const led = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
led.position.set(0.86, -0.36, 0.752); tv.add(led);
const antMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.2, metalness: 0.9 });
for (const a of [-0.45, 0.5]) {
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1.1, 8), antMat);
  rod.position.set(Math.sin(a) * 0.55, 0.81 + Math.cos(a) * 0.55, -0.1); rod.rotation.z = -a; rod.castShadow = true; tv.add(rod);
}
const stand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.7 }));
stand.position.set(0, -1.04, 0); stand.receiveShadow = true; stand.castShadow = true; tv.add(stand);
tv.position.y = 0.43;
// 倒影：地板半透明，下面放一台倒过来的电视（共用屏幕材质，所以画面同步）
const refl = tv.clone(true); refl.traverse(o => { o.castShadow = false; o.receiveShadow = false; }); scene.add(refl);
const FLOOR_Y = -1.25;
function syncRefl() {
  refl.position.set(tv.position.x, 2 * FLOOR_Y - tv.position.y, tv.position.z);
  refl.rotation.copy(tv.rotation); refl.scale.set(tv.scale.x, -tv.scale.y, tv.scale.z);
}

// 屏幕的光：颜色跟着画面走
const tvLight = new THREE.SpotLight(0xffffff, 0, 14, 0.95, 0.85, 1.3);
tvLight.castShadow = true; tvLight.shadow.mapSize.set(mobile() ? 1024 : 2048, mobile() ? 1024 : 2048);
tvLight.shadow.bias = -0.0005; tvLight.shadow.radius = 4;
screen.add(tvLight); tvLight.position.set(0, 0, 0.12);
const tgt = new THREE.Object3D(); tgt.position.set(-0.9, -0.9, 6); screen.add(tgt); tvLight.target = tgt;
const glow = new THREE.PointLight(0xffffff, 0, 5, 2); glow.position.set(0, 0, 0.5); screen.add(glow);
scene.background = new THREE.Color(0x020202);

const samp = document.createElement('canvas'); samp.width = 16; samp.height = 12;
const sctx = samp.getContext('2d', { willReadFrequently: true });
const tvColor = new THREE.Color(0.6, 0.6, 0.7); let tvLum = 0.5;
function sampleVideo() {
  if (video.readyState >= 2) {
    sctx.drawImage(video, 0, 0, 16, 12);
    const d = sctx.getImageData(0, 0, 16, 12).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; const c = new THREE.Color(r / n / 255, g / n / 255, b / n / 255);
    tvLum = 0.35 + 0.65 * (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 2;
    c.offsetHSL(0, 0.25, 0.15); tvColor.lerp(c, 0.5);
  }
}
setInterval(sampleVideo, 120);

// 雪花 / 撕裂：隔几秒随机来一下
let staticUntil = 0, glitchUntil = 0;
(function hit() {
  const now = performance.now();
  if (Math.random() < 0.55) staticUntil = now + 220 + Math.random() * 420; else glitchUntil = now + 150 + Math.random() * 350;
  setTimeout(hit, 2500 + Math.random() * 3500);
})();

// ---------- 字：一行一块板，被电视的光染色 ----------
await document.fonts.load('100px VT');
function textPlane(str, hPx, worldH, align) {
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  ctx.font = `${hPx}px VT`; const w = Math.ceil(ctx.measureText(str).width) + 20;
  c.width = w; c.height = Math.ceil(hPx * 1.15);
  ctx.font = `${hPx}px VT`; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(str, 10, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, roughness: 0.95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.0, side: THREE.DoubleSide });
  const ww = worldH * c.width / c.height;
  const g = new THREE.PlaneGeometry(ww, worldH); if (align === 'left') g.translate(ww / 2, 0, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.userData.w = ww; return m;
}
const title = ['PROUDLY', 'REPLACED', 'BY AI'].map(s => textPlane(s, 200, 0.62, 'center'));
const lines = ['They replaced me with AI.', 'So I built the AI.', 'Now it does my old job.', '"Where\'s your money from?"', '"My replacement sends it."']
  .map(s => textPlane(s, 120, 0.3, 'left'));
lines.forEach(l => { l.material.opacity = 0; l.visible = false; });
const tGroup = new THREE.Group(), lGroup = new THREE.Group(); scene.add(tGroup, lGroup);
title.forEach(m => tGroup.add(m)); lines.forEach(m => lGroup.add(m));

function layout() {
  const m = mobile();
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = m ? 52 : 40; camera.updateProjectionMatrix();
  composer.setSize(innerWidth, innerHeight);
  if (m) {
    tv.position.set(0, 0.13, -4.6); tv.rotation.y = 0; tv.scale.setScalar(1.1);
    title.forEach((t, i) => t.position.set(0, (-0.15 - i * 0.42) / 0.7, 0.4)); tGroup.scale.setScalar(0.7);
    const s = 0.7; lGroup.scale.setScalar(s);
    lines.forEach((l, i) => l.position.set(-l.userData.w / 2, (-0.1 - i * 0.21) / s, 0.6));
  } else {
    tv.position.set(1.1, 0.2, -2.3); tv.rotation.y = -0.22; tv.scale.setScalar(1.2);
    title.forEach((t, i) => t.position.set(-1.25, (0.0 - i * 0.5) / 0.75, 0.2)); tGroup.scale.setScalar(0.75);
    lGroup.scale.setScalar(1);
    lines.forEach((l, i) => l.position.set(-2.75, 0.05 - i * 0.27, 0.3));
  }
  syncRefl();
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.5, 0.8);
composer.addPass(bloom); composer.addPass(new OutputPass());
layout(); addEventListener('resize', layout);

// 点电视 = 弹出看整集（index.html 里的 #ep 弹窗）
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tvHit = (x, y) => { ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObject(tv, true).length > 0; };
const onScene = t => t === canvas || (t.closest && !t.closest('a,button,.card,#ep,nav,#promo,footer'));
// iPhone Safari 上点普通 div 不触发 click，所以用 pointerdown/up 自己判「点了一下」（移动 <10px、<500ms）
let pd = null;
addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, t: performance.now(), tg: e.target }; }, { passive: true });
addEventListener('pointerup', e => {
  if (!pd) return; const d = Math.hypot(e.clientX - pd.x, e.clientY - pd.y), dt = performance.now() - pd.t, tg = pd.tg; pd = null;
  if (d < 10 && dt < 500 && onScene(tg) && tvHit(e.clientX, e.clientY)) window.dispatchEvent(new Event('opentv'));
}, { passive: true });
addEventListener('pointermove', e => { const on = onScene(e.target) && tvHit(e.clientX, e.clientY); document.body.style.cursor = on ? 'pointer' : ''; }, { passive: true });

let mx = 0, my = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = () => { const r = SEC.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const t0 = performance.now();
const sp = () => clamp((innerHeight - SHOP.getBoundingClientRect().top) / innerHeight);
const lerp = (a, b, k) => a + (b - a) * k; const ease = k => k * k * (3 - 2 * k);

function frame(now) {
  const t = (now - t0) / 1000, p = prog(), m = mobile();
  screenMat.uniforms.uTime.value = t;
  const st = now < staticUntil ? 1 : 0, gl = now < glitchUntil ? 1 : 0;
  screenMat.uniforms.uStatic.value = st; screenMat.uniforms.uGlitch.value = gl;
  const col = st ? new THREE.Color(0.85, 0.85, 0.9) : tvColor;
  const flick = 0.92 + 0.08 * Math.sin(t * 53) * Math.sin(t * 7.1);
  tvLight.color.copy(col); tvLight.intensity = (st ? 11 : 9 * tvLum) * flick * (m ? 1 : 2.0);
  glow.color.copy(col); glow.intensity = (st ? 1.4 : 1.0 * tvLum) * flick;

  // 标题：开场打出来，滚到 0.22 前飘走
  const typed = clamp(t / 1.2), out = clamp((p - 0.08) / 0.14);
  title.forEach((s, i) => {
    const a = clamp(typed * 2 - i * 0.4) * (1 - out);
    s.material.opacity = a; s.visible = a > 0.01;
    s.material.emissive.copy(col).lerp(new THREE.Color(1, 1, 1), 0.25);
    s.material.emissiveIntensity = 0.75 * flick;
    s.position.z = (m ? 0.4 : 0.2) + out * 1.2;
  });
  // 台词：一句句点亮，亮过的留半亮
  const k = (p - 0.24) / 0.68 * (lines.length + 0.6);
  lines.forEach((l, i) => {
    const on = clamp(k - i), active = on > 0 && k < i + 1.6;
    const a = p < 0.2 ? 0 : (on > 0 ? (active ? 1 : 0.45) : 0.07);
    const a2 = a * (1 - sp());
    l.material.opacity += (a2 - l.material.opacity) * 0.15;
    l.visible = l.material.opacity > 0.01;
    l.material.emissive.copy(col).lerp(new THREE.Color(1, 1, 1), active ? 0.25 : 0.1);
    l.material.emissiveIntensity = (active ? 0.9 : 0.25) * flick;
  });
  // 镜头：慢慢推近电视，跟鼠标轻微晃
  const push = clamp((p - 0.15) / 0.85);
  // 进入衣服区：镜头往后往左退，电视留在右边继续播、继续照地板
  const s = ease(sp());
  if (m) {
    camera.position.set(mx * 0.3, lerp(1.25, 2.1, s) - my * 0.2, lerp(6.4 - push * 1.0, 8.2, s));
    camera.lookAt(0, lerp(0.05, 0.9, s), -1.6);
  } else {
    camera.position.set(lerp(-0.4, -3.0, s) + mx * 0.6, lerp(1.45, 1.2, s) - my * 0.3, lerp(6.3 - push * 0.9, 6.8, s));
    camera.lookAt(lerp(-0.4, -2.6, s), lerp(-0.35, -0.1, s), -1.0);
  }
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// 用户第一次触碰时补一次 play（iOS 有时不自动播）
addEventListener('touchstart', () => video.play().catch(() => {}), { once: true, passive: true });
