(() => {
const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const filme = $('.filme'), quadro = $('.quadro'), tela = $('canvas'), topo = $('.topo');
const cenas = [...document.querySelectorAll('.cena')];
const avanco = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

/* ---------- câmera: [progresso, largura, x, yFoto, yTela] ---------- */
const LARGO = [[0,1,.5,.42,.35],[.3,1,.5,.5,.5],[.6,.82,.46,.55,.46],[.8,.72,.48,.57,.46],[1,.045,.572,.665,.5]];
const ALTO  = [[0,.62,.41,.42,.36],[.3,.66,.42,.5,.48],[.6,.6,.41,.52,.44],[.8,.58,.42,.56,.44],[1,.03,.572,.665,.5]];
const HORA  = [[0,0],[.2,1],[.42,2],[.6,3],[1,3]];
const quadroChave = (k, p) => {
  let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++;
  const t = suave(k[i][0], k[i + 1][0], p);
  return k[i].slice(1).map((v, j) => j === 0 && k[i + 1][1] < .1 ? v * Math.pow(k[i + 1][1] / v, t * t) : v + (k[i + 1][j + 1] - v) * t);
};

const VS = `#version 300 es
in vec2 a;out vec2 q;void main(){q=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}`;
const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;
uniform sampler2D foto,luz,halo;uniform vec4 cam;uniform float hora,porta,tempo,aspecto;uniform vec2 mouse;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float nuv(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 k(vec3 a,vec3 b,vec3 c,vec3 d){return hora<1.?mix(a,b,hora):hora<2.?mix(b,c,hora-1.):mix(c,d,hora-2.);}
void main(){
  vec2 uv=cam.xy+(q-vec2(.5,cam.w))*vec2(cam.z,cam.z/aspecto*1.3333);
  uv+=mouse*.006*(uv.y-.35)*step(.2,cam.z);
  vec2 s=uv;float chao=max(0.,uv.y-.995);
  if(uv.y>.995){float d=mod(uv.y-.995,.1);s.y=.995-(d<.05?d:.1-d);}
  s=clamp(s,.001,.999);
  vec3 f=texture(foto,s).rgb;vec3 m=texture(luz,s).rgb;vec3 g=texture(halo,s).rgb;
  if(uv.y<.004){f=vec3(.74);m=vec3(1,0,0);g=vec3(0);}
  float ceu=m.r;f=mix(f,f*f*(3.-2.*f),.25);
  // luz do dia sobre a fachada
  vec3 dia=k(vec3(1.06,.86,.68),vec3(1.12,1.08,1.),vec3(1.08,.66,.42),vec3(.13,.17,.29));
  float alt=clamp(1.-uv.y,0.,1.);
  dia*=mix(1.,.78+.42*alt,step(1.4,hora)*.7);
  float ac=k(vec3(.12),vec3(0),vec3(.4),vec3(1)).x;
  vec3 c=f*dia;
  c+=f*m.g*ac*vec3(.92,.76,.52)+f*m.b*ac*vec3(.84,.8,.62);
  c+=f*(g.g*vec3(1.3,.86,.45)*(1.-m.g)+g.b*vec3(.9,.55,.18)*(1.-m.b))*ac*.85;
  // reflexo da vitrine no asfalto
  float rua=smoothstep(.78,.84,uv.y)*exp(-chao*4.);
  c+=vec3(1.,.66,.28)*rua*ac*.2*exp(-pow((uv.x-.52)*3.6,2.))*(.6+.4*n(uv*vec2(90,300)));
  // céu
  vec3 a1=k(vec3(.36,.52,.66),vec3(.16,.46,.74),vec3(.13,.2,.32),vec3(.012,.022,.05));
  vec3 a2=k(vec3(1.,.72,.42),vec3(.68,.86,.94),vec3(1.,.43,.12),vec3(.05,.09,.17));
  float y=clamp((uv.y+.55)/.8,0.,1.);
  vec3 cc=mix(a1,a2,pow(y,1.5));
  float nv=nuv(vec2(uv.x*2.6+tempo*.012,uv.y*6.5+uv.x*.8));
  cc+=k(vec3(.42,.22,.08),vec3(.34),vec3(.5,.13,.02),vec3(.03,.04,.06))*smoothstep(.47,.8,nv);
  cc+=k(vec3(.5,.28,.08),vec3(0),vec3(.5,.2,.03),vec3(0))*exp(-length((uv-vec2(.62,.16))*vec2(1.3,2.2))*3.2);
  vec2 e=floor(uv*vec2(420,315));float st=step(.9975,h(e))*smoothstep(2.4,3.,hora)*(.6+.4*sin(tempo*2.+h(e+3.)*40.));
  cc+=st*.75*(1.-y*.6);
  float fio=clamp(dot(f,vec3(.333))/.6,0.,1.);
  c=mix(c,cc*mix(.12,1.,smoothstep(.35,.95,fio)),ceu);
  c+=(g.g*vec3(1.,.72,.4)+g.b*vec3(1.,.6,.15))*ac*.07;
  c*=exp(-chao*2.6);
  // lente
  float v=length((q-.5)*vec2(1.,.85));c*=1.-smoothstep(.42,.95,v)*.55*(1.-porta);
  c*=1.+porta*2.2;
  float pico=max(c.r,max(c.g,c.b));c*=pico>.8?(.8+.2*(1.-exp(-(pico-.8)*3.)))/pico:1.;
  c=mix(c,vec3(1.,.714,.039),smoothstep(.45,1.,porta));
  c+=(h(q*900.+fract(tempo)*60.)-.5)*.035*(1.-porta);
  o=vec4(c,1);
}`;

let desenha = null;
const carrega = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function liga() {
  const gl = tela.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const imgs = await Promise.all([innerWidth * devicePixelRatio < 900 && innerWidth < 700 ? 'assets/fachada-m.webp' : 'assets/fachada.webp', 'assets/luz.webp', 'assets/halo.webp'].map(carrega));
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(x)); return; }
    gl.attachShader(pr, x);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n);
  imgs.forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u(['foto', 'luz', 'halo'][i]), i);
  });
  const U = Object.fromEntries(['cam', 'hora', 'porta', 'tempo', 'aspecto', 'mouse'].map(n => [n, u(n)]));
  tela.addEventListener('webglcontextlost', () => { desenha = null; quadro.classList.remove('gl'); });
  let t0 = null;
  desenha = (p, t) => {
    if (t0 === null && t) t0 = t; const ent = calmo ? 0 : Math.pow(1 - clamp((t - (t0 ?? t)) / 2.2), 3);
    const w = tela.clientWidth, hh = tela.clientHeight, d = Math.min(devicePixelRatio, 1.5) * nitidez, W = w * d | 0, H = hh * d | 0;
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; gl.viewport(0, 0, W, H); }
    const asp = w / hh, mix = clamp((asp - .6) / .75), A = quadroChave(ALTO, p), L = quadroChave(LARGO, p);
    let [z, x, yf, yt] = A.map((v, i) => v + (L[i] - v) * mix); z *= 1 - .3 * ent;
    gl.uniform4f(U.cam, clamp(x, z / 2, 1 - z / 2), yf, z, yt);
    gl.uniform1f(U.hora, quadroChave(HORA, p)[0]); gl.uniform1f(U.porta, suave(.84, .985, p));
    gl.uniform1f(U.tempo, t); gl.uniform1f(U.aspecto, asp); gl.uniform2f(U.mouse, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  desenha(calmo ? 0 : atual, 0); quadro.classList.add('gl');
}

let nitidez = 1, lentos = 0, ultimo = 0;
let mx = 0, my = 0, ax = 0, ay = 0, atual = avanco(filme);
if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { ax = e.clientX / innerWidth * 2 - 1; ay = e.clientY / innerHeight * 2 - 1; }, { passive: true });

const FAIXAS = [[-1, -.5, .1, .2], [.46, .53, .7, .77]];
const RELOGIO = [[0, 420], [.2, 720], [.42, 1065], [.6, 1200], [.8, 1260], [1, 1260]];
const rel = $('.relogio'), relB = $('b', rel), leito = $('.leito'), rio = $('.leito svg'), rioP = $('.leito path');
function textos(p) {
  let sombra = 0;
  cenas.forEach((c, i) => {
    const [a, b, d, e] = FAIXAS[i], v = suave(a, b, p) * (1 - suave(d, e, p));
    c.style.opacity = v; c.style.visibility = v > .01 ? 'visible' : 'hidden';
    c.style.transform = `translateY(${((1 - suave(a, b, p)) * 34 - suave(d, e, p) * 34).toFixed(1)}px)`;
    sombra = Math.max(sombra, v);
  });
  quadro.style.setProperty('--sombra', sombra); quadro.style.setProperty('--p', clamp(p / .8));
  const m = Math.round(quadroChave(RELOGIO, p)[0]);
  relB.textContent = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  rel.style.opacity = 1 - suave(.88, .93, p);
}
// o rio da história: nasce com 3 px e chega largo na seção vermelha
function desenhaRio(desce = 1) {
  const W = leito.clientWidth, H = rio.clientHeight, A = [], B = [], fim = innerWidth > 760 ? W * .74 : W * .62;
  for (let y = 0; y <= H; y += 26) {
    if (y > H * desce) break;
    const k = y / H, ponta = desce < 1 ? Math.sqrt(clamp((H * desce - y) / 170)) : 1, l = (1.5 + Math.pow(k, 1.5) * fim / 2 + clamp((k - .95) / .05) ** 2 * fim * .45) * ponta, folga = Math.max(2, W / 2 - 1.5 - Math.pow(k, 1.5) * fim / 2);
    const x = W / 2 + (Math.sin(y / 210) * .62 + Math.sin(y / 97 + 1) * .3) * folga * Math.min(1, y / 160);
    A.push(`${(x - l).toFixed(1)} ${y}`); B.unshift(`${(x + l).toFixed(1)} ${y}`);
  }
  rioP.setAttribute('d', 'M' + A.join('L') + 'L' + B.join('L') + 'Z');
}
let desceu = calmo ? 1 : 0;
desenhaRio(desceu); new ResizeObserver(() => desenhaRio(desceu)).observe(leito);
const perto = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
let antes = scrollY;
function laco(ms) {
  const t = ms / 1000;
  if (perto(filme)) {
    // aparelho mais simples: baixa a resolução do filme em vez de engasgar
    const dt = ms - ultimo; if (dt > 26 && dt < 200) lentos++; else if (lentos) lentos -= .5;
    if (lentos > 18 && nitidez > .5) { nitidez *= .8; lentos = 0; }
    const alvo = avanco(filme); atual += (alvo - atual) * .2; if (Math.abs(alvo - atual) < .0002) atual = alvo;
    mx += (ax - mx) * .05; my += (ay - my) * .05; textos(atual); desenha && desenha(atual, t);
  }
  if (perto(leito.parentNode)) { const q = rio.getBoundingClientRect(); const d = clamp((innerHeight * .8 - q.top) / q.height); if (Math.abs(d - desceu) > .0005) desenhaRio(desceu = d); }
  ultimo = ms;
  if (Math.abs(scrollY - antes) > 8) {
    topo.classList.toggle('some', scrollY > antes && scrollY > innerHeight * .5 && !topo.contains(document.activeElement));
    topo.classList.toggle('cheio', scrollY > filme.offsetHeight - innerHeight * 1.2); antes = scrollY;
  }
  requestAnimationFrame(laco);
}
if (!calmo) { textos(atual); requestAnimationFrame(laco); }
else addEventListener('scroll', () => topo.classList.toggle('cheio', scrollY > innerHeight * .8), { passive: true });
liga().catch(e => console.warn('Sem WebGL, fica a foto.', e));

/* ---------- entradas ---------- */
const olho = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('ve'); olho.unobserve(e.target); } }), { threshold: .3 });
// títulos sobem palavra por palavra
document.querySelectorAll('h2,.setor h3').forEach(e => {
  e.innerHTML = e.textContent.trim().split(/\s+/).map((p, i) => `<span class="pal" style="--i:${i}"><span>${p}</span></span>`).join(' ');
});
document.querySelectorAll('.larga h3 i').forEach((e, i) => e.style.setProperty('--i', i));
document.querySelectorAll('.linhagem li').forEach((e, i) => e.style.setProperty('--i', i));
document.querySelectorAll('.riscos,.mapa,h2,.setor h3,.larga h3,.linhagem,blockquote.cap,.placa,.noite,[data-ve]').forEach(e => olho.observe(e));

/* ---------- hortifruti: uma enchente de frutas ----------
   cada fruta é um corpo de 1 a 3 bolas presas entre si; a imagem acompanha o ângulo */
const FRUTAS = { // [recorte na folha], largura relativa, bolas [x, y, raio] em larguras da fruta
  abacate: [[414, 517, 231, 279], .68, [[.5, .4, .34], [.5, .73, .46]]],
  abacaxi: [[0, 0, 204, 511], .6, [[.5, .42, .28], [.5, 1.2, .36], [.5, 1.98, .49]]],
  bananas: [[0, 517, 408, 327], 1.2, [[.3, .5, .25], [.72, .42, .28]]],
  brocolis: [[1206, 0, 323, 356], .95, [[.5, .4, .42], [.47, .88, .19]]],
  maca: [[0, 850, 251, 260], .74, [[.5, .55, .48]]],
  mamao: [[210, 0, 210, 489], .62, [[.5, .42, .36], [.5, 1.12, .47], [.5, 1.78, .46]]],
  manga: [[976, 850, 323, 188], .95, [[.27, .28, .26], [.71, .3, .28]]],
  melancia: [[426, 0, 544, 488], 1.6, [[.4, .43, .42], [.72, .66, .23]]],
  tomate: [[528, 850, 442, 210], 1.3, [[.17, .305, .165], [.5, .305, .165], [.835, .3, .165]]],
  tangerina: [[976, 0, 224, 373], .66, [[.46, 1.2, .46]]],
  pim0: [[651, 517, 272, 271], .8, [[.5, .5, .47]]], pim1: [[257, 850, 265, 251], .78, [[.5, .47, .47]]],
  pim2: [[929, 517, 265, 267], .78, [[.5, .5, .47]]], pim3: [[1200, 517, 251, 266], .74, [[.5, .52, .47]]]
};
const FILA = ['melancia', 'bananas', 'pim0', 'abacaxi', 'manga', 'tomate', 'tangerina', 'mamao', 'pim1', 'maca', 'brocolis', 'abacate', 'pim2', 'bananas', 'tangerina', 'manga', 'maca', 'pim3', 'tomate', 'abacaxi', 'melancia', 'tangerina', 'abacate', 'pim0', 'maca', 'brocolis', 'manga', 'mamao', 'tomate', 'tangerina'];
const horti = $('.horti'), banca = $('.banca');
async function enchente() {
  const folha = await carrega('assets/frutas.webp'), c = banca.getContext('2d');
  let W, H, D, U, corpos, P, fila, parado = 0, vivo = false, visto = false, toque = null, relogio = 0, resto = 0, ant = 0;
  const pronta = new Map();
  const sprite = n => { // cada fruta é pintada uma vez, já no tamanho certo e com sombra
    if (!pronta.has(n)) {
      const [[x, y, w, h], t] = FRUTAS[n], L = t * U * D, A = L * h / w, m = 14 * D, k = document.createElement('canvas');
      k.width = L + 2 * m; k.height = A + 2 * m; const g = k.getContext('2d');
      g.shadowColor = '#0c3f2266'; g.shadowBlur = 9 * D; g.shadowOffsetY = 4 * D; g.imageSmoothingQuality = 'high'; g.drawImage(folha, x, y, w, h, m, m, L, A);
      pronta.set(n, { k, m });
    }
    return pronta.get(n);
  };
  const solta = n => {
    const [[, , w, h], t, bolas] = FRUTAS[n], L = t * U, ang = (Math.random() - .5) * 2.4, X = L * .6 + Math.random() * Math.max(1, W - L * 1.2), Y = -L * h / w * .75;
    const cx = bolas.reduce((s, b) => s + b[0], 0) / bolas.length, cy = bolas.reduce((s, b) => s + b[1], 0) / bolas.length, co = Math.cos(ang), si = Math.sin(ang);
    const o = { n, L, cx, cy, ang, ps: [], base: Math.atan2(bolas.at(-1)[1] - bolas[0][1], bolas.at(-1)[0] - bolas[0][0]), lig: [] };
    o.ps = bolas.map(([a, b, r]) => { const dx = (a - cx) * L, dy = (b - cy) * L, x = X + dx * co - dy * si, y = Y + dx * si + dy * co; return { x, y, px: x - (Math.random() - .5) * 2, py: y - 4, r: r * L, o }; });
    for (let i = 0; i < o.ps.length; i++) for (let k = i + 1; k < o.ps.length; k++) o.lig.push([o.ps[i], o.ps[k], Math.hypot(o.ps[i].x - o.ps[k].x, o.ps[i].y - o.ps[k].y)]);
    corpos.push(o); P.push(...o.ps);
  };
  const passo = () => {
    let max = 0;
    for (const p of P) {
      let vx = (p.x - p.px) * .997, vy = (p.y - p.py) * .997 + .19;
      if (toque) { const dx = p.x - toque.x, dy = p.y - toque.y, d = Math.hypot(dx, dy) || 1, R = p.r + toque.r; if (d < R) { const f = (R - d) * .06; vx += dx / d * f + toque.vx * .035; vy += dy / d * f + toque.vy * .035; } }
      const v = Math.hypot(vx, vy); if (v > 16) { vx *= 16 / v; vy *= 16 / v; } if (v > max) max = v;
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy;
    }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i], b = P[j]; if (a.o === b.o) continue;
        const dx = b.x - a.x, R = a.r + b.r; if (dx > R || dx < -R) continue; const dy = b.y - a.y, q = dx * dx + dy * dy; if (q >= R * R || !q) continue;
        const d = Math.sqrt(q), ma = a.r * a.r, mb = b.r * b.r, e = (R - d) / d / (ma + mb) * .8; a.x -= dx * e * mb; a.y -= dy * e * mb; b.x += dx * e * ma; b.y += dy * e * ma;
        // atrito entre as frutas
        const nx = dx / d, ny = dy / d, rv = ((b.x - b.px) - (a.x - a.px)) * -ny + ((b.y - b.py) - (a.y - a.py)) * nx, s = rv * .06; a.px += ny * s; a.py -= nx * s; b.px -= ny * s; b.py += nx * s;
      }
      for (const o of corpos) for (const [a, b, l] of o.lig) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - l) / d / 2; a.x += dx * e; a.y += dy * e; b.x -= dx * e; b.y -= dy * e; }
      for (const p of P) {
        if (p.x < p.r) { p.x = p.r; } else if (p.x > W - p.r) { p.x = W - p.r; }
        if (p.y > H - p.r) { const vy = p.y - p.py; p.y = H - p.r; if (vy > 2 && !k) p.py = p.y + vy * .28; p.px += (p.x - p.px) * .12; }
      }
    }
    for (const o of corpos) if (o.ps.length < 2) o.ang += (o.ps[0].x - o.ps[0].px) / o.ps[0].r; else { const a = o.ps[0], b = o.ps.at(-1); o.ang = Math.atan2(b.y - a.y, b.x - a.x) - o.base; }
    return max;
  };
  const pinta = () => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, banca.width, banca.height);
    for (const o of corpos) {
      const s = sprite(o.n); let x = 0, y = 0; for (const p of o.ps) { x += p.x; y += p.y; } x /= o.ps.length; y /= o.ps.length;
      const co = Math.cos(o.ang), si = Math.sin(o.ang); c.setTransform(co, si, -si, co, x * D, y * D); c.drawImage(s.k, -o.cx * o.L * D - s.m, -o.cy * o.L * D - s.m);
    }
  };
  const quadroFruta = ms => {
    if (!vivo) return;
    const dt = Math.min(ms - ant, 34); ant = ms; relogio += dt; resto += dt;
    if (fila.length && relogio > 75) { solta(fila.shift()); relogio = 0; }
    let max = 0; while (resto >= 8.34) { max = passo(); resto -= 8.34; }
    if (toque) { toque.vx *= .8; toque.vy *= .8; if (ms - toque.t > 160) toque = null; }
    pinta();
    parado = !fila.length && !toque && max < .32 ? parado + 1 : 0;
    if (parado > 45) { vivo = false; return; }
    requestAnimationFrame(quadroFruta);
  };
  const acorda = () => { parado = 0; if (!vivo && visto && !calmo) { vivo = true; ant = performance.now(); requestAnimationFrame(quadroFruta); } };
  const mede = () => {
    const w = banca.clientWidth, h = banca.clientHeight; if (w === W && Math.abs(h - H) < 2) return;
    W = w; H = h; D = Math.min(devicePixelRatio, 2); banca.width = W * D; banca.height = H * D; U = clamp(Math.sqrt(W * H) * .165, 92, 205); pronta.clear(); corpos = []; P = [];
    fila = [...FILA, ...FILA].slice(0, Math.round(clamp(W * H * .47 / (U * U * .72), 14, 38)));
    if (calmo) { fila.forEach(n => { solta(n); for (let i = 0; i < 40; i++) passo(); }); for (let i = 0; i < 500; i++) passo(); fila = []; pinta(); } else acorda();
  };
  mede(); new ResizeObserver(mede).observe(banca);
  new IntersectionObserver(es => { visto = es.at(-1).isIntersecting; if (visto) acorda(); else vivo = false; }, { threshold: .22 }).observe(horti);
  const move = (e, forca) => {
    const q = banca.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top;
    toque = { x, y, vx: toque ? clamp(x - toque.x, -60, 60) : 0, vy: toque ? clamp(y - toque.y, -60, 60) : 0, r: U * forca, t: performance.now() }; acorda();
  };
  banca.addEventListener('pointermove', e => move(e, .42), { passive: true });
  banca.addEventListener('pointerdown', e => { move(e, 1.1); for (const p of P) { const d = Math.hypot(p.x - toque.x, p.y - toque.y); if (d < U * 1.7) p.py += (1 - d / U / 1.7) * 15; } });
}
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); enchente().catch(() => {}); } }, { rootMargin: '900px' }).observe(horti);

/* ---------- açougue: sal grosso e profundidade ---------- */
const acou = $('.acou'), az = (a, b) => a + Math.random() * (b - a);
if (!calmo) $('.sal').innerHTML = Array.from({ length: innerWidth < 760 ? 20 : 34 }, () => `<i style="--x:${az(2, 98).toFixed(1)}%;--t:${az(2.5, 6).toFixed(1)}px;--r:${az(0, 90) | 0}deg;--d:${az(2.2, 4.6).toFixed(2)}s;--a:-${az(0, 4.6).toFixed(2)}s;--v:${az(-50, 50) | 0}px"></i>`).join('');
new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('vivo', e.isIntersecting))).observe(acou);
acou.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const q = acou.getBoundingClientRect(); acou.style.setProperty('--mx', (e.clientX - q.left) / q.width * 2 - 1); acou.style.setProperty('--my', (e.clientY - q.top) / q.height * 2 - 1); }, { passive: true });

/* ---------- corrida: confete na chegada ---------- */
function confete() {
  const t = $('.confete'), c = t.getContext('2d'), W = t.width = t.clientWidth, H = t.height = t.clientHeight, cor = ['#ffb60a', '#d3101c', '#fff', '#ffb60a', '#19c3d8'];
  const ps = Array.from({ length: W < 760 ? 70 : 150 }, (_, i) => { const l = i % 2; return { x: l ? W * .87 : W * .13, y: H * .3, vx: (l ? -1 : 1) * az(40, W * .55), vy: az(-H * .95, -H * .1), a: az(0, 6), va: az(-9, 9), s: az(6, 13), c: cor[i % 5] }; });
  let ant = 0, vida = 0;
  const q = ms => { const dt = ant ? Math.min((ms - ant) / 1000, .05) : 0; ant = ms; vida += dt; c.clearRect(0, 0, W, H); if (vida > 4.2) return;
    for (const p of ps) { p.vy += H * .85 * dt; p.vx *= 1 - 1.1 * dt; p.vy *= 1 - 1.3 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; c.setTransform(Math.cos(p.a), Math.sin(p.a), -Math.sin(p.a), Math.cos(p.a), p.x, p.y); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4 * Math.cos(p.a * 2), p.s, p.s / 2 * Math.cos(p.a * 2)); }
    c.setTransform(1, 0, 0, 1, 0, 0); requestAnimationFrame(q); };
  requestAnimationFrame(q);
}
if (!calmo) new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); confete(); } }, { threshold: .5 }).observe($('.chegada'));
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { $('.cupom').classList.add('ve'); o.disconnect(); } }, { threshold: .2 }).observe($('.visita'));

/* ---------- menu e índice ---------- */
const abre = $('.abre');
const menu = v => { topo.classList.toggle('aberto', v); abre.setAttribute('aria-expanded', v); abre.textContent = v ? 'Fechar' : 'Menu'; };
abre.onclick = () => menu(!topo.classList.contains('aberto'));
topo.addEventListener('click', e => { if (e.target.closest('nav a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && topo.classList.contains('aberto')) { menu(false); abre.focus(); } });
const marcaAtual = (links, margem) => {
  const alvo = new Map(links.filter(l => l.hash).map(l => [document.getElementById(l.hash.slice(1)), l]));
  const o = new IntersectionObserver(es => es.forEach(e => { const l = alvo.get(e.target); if (e.isIntersecting) { alvo.forEach(k => k.removeAttribute('aria-current')); l.setAttribute('aria-current', 'true'); } else l.removeAttribute('aria-current'); }), { rootMargin: margem });
  alvo.forEach((_, el) => o.observe(el));
};
marcaAtual([...document.querySelectorAll('#menu a')], '-45% 0px -54%');
marcaAtual([...document.querySelectorAll('.indice a')], '-35% 0px -60%');

/* ---------- fotos ampliadas ---------- */
const visor = $('.visor'), fotos = [...document.querySelectorAll('[data-foto]')];
let foto = 0;
const mostra = i => {
  foto = (i + fotos.length) % fotos.length; const b = fotos[foto], im = $('img', b);
  $('img', visor).src = b.dataset.foto; $('img', visor).alt = im.alt; $('p', visor).textContent = `${im.alt}. ${foto + 1} de ${fotos.length}`;
};
fotos.forEach((b, i) => { b.onclick = () => { mostra(i); visor.showModal(); }; });
visor.addEventListener('click', e => { const v = e.target.dataset.v; if (v === '0' || e.target === visor) visor.close(); else if (v) mostra(foto + +v); });
visor.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) mostra(foto + d); });
visor.addEventListener('close', () => fotos[foto].focus());

/* ---------- aberto agora? (horário normal, fuso de Fortaleza) ---------- */
const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Fortaleza', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
const dom = f.weekday === 'Sun', min = +f.hour * 60 + +f.minute;
const turnos = dom ? [[420, 780], [900, 1080]] : [[420, 1260]], dentro = turnos.find(([a, b]) => min >= a && min < b), prox = turnos.find(([a]) => min < a);
const hs = m => `${m / 60}h`;
$('.agora').textContent = dentro ? `Aberto agora, até ${hs(dentro[1])}` : prox ? `Fechado agora, abre às ${hs(prox[0])}` : 'Fechado agora, abre amanhã às 7h';
$(`tr[data-d="${dom ? 0 : 1}"]`).classList.add('hoje');
})();
