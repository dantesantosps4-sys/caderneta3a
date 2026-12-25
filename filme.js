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
  desenha = (p, t) => {
    const w = tela.clientWidth, hh = tela.clientHeight, d = Math.min(devicePixelRatio, 1.5) * nitidez, W = w * d | 0, H = hh * d | 0;
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; gl.viewport(0, 0, W, H); }
    const asp = w / hh, mix = clamp((asp - .6) / .75), A = quadroChave(ALTO, p), L = quadroChave(LARGO, p);
    const [z, x, yf, yt] = A.map((v, i) => v + (L[i] - v) * mix);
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
document.querySelectorAll('.riscos,.mapa').forEach(e => olho.observe(e));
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
