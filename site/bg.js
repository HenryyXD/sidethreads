/* The aurora behind the hero, the privacy section and the closing block: a small fragment shader per section,
   drawn at half resolution and capped at 30 fps. It draws only while its section is on screen and the page's
   motion is on. Under prefers-reduced-motion it draws one frame. Without WebGL the CSS gradients in st.css stay. */
import { theme, motionOn } from './i18n.js?v=21';

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision mediump float;
uniform vec2 r;uniform float t;uniform float k;uniform vec3 a;uniform vec3 b;
float h(vec2 s){return fract(sin(dot(s,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 s){vec2 i=floor(s),f=fract(s);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 u=gl_FragCoord.xy/r;u.x*=r.x/r.y;
  float q=n(u*1.6+vec2(t*.05,-t*.03));
  float w=n(u*2.4+q*2.+vec2(-t*.04,t*.06));
  float m=smoothstep(.25,.85,w);
  float band=smoothstep(.0,.9,1.-abs(u.y-.35-.25*q));
  vec3 c=mix(a,b,smoothstep(.2,.9,n(u*1.2+q+t*.03)));
  float g=h(gl_FragCoord.xy+t)*.02;
  gl_FragColor=vec4(c*(m*band*k+g),1.);
}`;
const COL = {
  dark:  { a: [0.23, 0.51, 0.96], b: [0.13, 0.83, 0.93], k: 0.5 },
  light: { a: [0.23, 0.51, 0.96], b: [0.40, 0.80, 0.95], k: 0.4 },
};

window.__stBg = { frames: 0, active: 0, contexts: 0 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const count = () => { window.__stBg.active = document.querySelectorAll('.aurora[data-run="1"]').length; };

function mount(host) {
  const cv = document.createElement('canvas');
  cv.className = 'aurora';
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', depth: false, stencil: false });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const uR = U('r'), uT = U('t'), uK = U('k'), uA = U('a'), uB = U('b');
  host.prepend(cv);
  window.__stBg.contexts++;

  let vis = false, raf = 0, last = 0, still = 0;
  const t0 = performance.now() - Math.random() * 20000;
  const size = () => {
    const w = Math.max(2, Math.round(host.clientWidth / 2)), h = Math.max(2, Math.round(host.clientHeight / 2));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  };
  const draw = now => {
    size();
    const c = COL[theme()];
    gl.uniform2f(uR, cv.width, cv.height);
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform1f(uK, c.k);
    gl.uniform3fv(uA, c.a);
    gl.uniform3fv(uB, c.b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    window.__stBg.frames++;
    cv.classList.add('is-on');
  };
  const running = () => vis && motionOn() && !document.hidden && !reduced;
  const loop = now => {
    raf = 0;
    if (!running()) return;
    if (now - last >= 33) { last = now; draw(now); }
    raf = requestAnimationFrame(loop);
  };
  const redraw = () => {
    if (!vis || running() || still) return;
    still = requestAnimationFrame(now => { still = 0; draw(now); });
  };
  const sync = () => {
    const run = running();
    if (run && !raf) raf = requestAnimationFrame(loop);
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    cv.dataset.run = run ? '1' : '0';
    count();
    redraw();
  };
  new IntersectionObserver(es => { vis = es.some(e => e.isIntersecting); sync(); }, { rootMargin: '60px' }).observe(host);
  new ResizeObserver(redraw).observe(host);
  document.addEventListener('st:motion', sync);
  document.addEventListener('st:theme', redraw);
  document.addEventListener('visibilitychange', sync);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.remove(); });
}

export function mountAurora() {
  document.querySelectorAll('[data-aurora]').forEach(mount);
}
