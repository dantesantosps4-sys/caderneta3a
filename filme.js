(() => {
const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const filme = $('.filme'), quadro = $('.quadro'), tela = $('canvas'), topo = $('.topo');
const cenas = [...document.querySelectorAll('.cena')];
const avanco = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

/* ---------- câmera: [progresso, largura, x, yFoto, yTela] ---------- */
const LARGO = [[0,1,.5,.3,.7],[.24,1,.5,.56,.57],[.46,.8,.42,.5,.47],[.7,.76,.45,.54,.48],[.84,.7,.47,.57,.47],[1,.045,.572,.665,.5]];
const ALTO  = [[0,.6,.41,.3,.55],[.24,.64,.41,.56,.48],[.46,.6,.4,.52,.46],[.7,.6,.41,.55,.45],[.84,.58,.42,.57,.45],[1,.03,.572,.665,.5]];
const HORA  = [[0,0],[.24,1],[.42,1.35],[.58,2],[.74,3],[1,3]];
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
    gl.uniform1f(U.hora, quadroChave(HORA, p)[0]); gl.uniform1f(U.porta, suave(.87, .985, p));
    gl.uniform1f(U.tempo, t); gl.uniform1f(U.aspecto, asp); gl.uniform2f(U.mouse, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  desenha(calmo ? .62 : atual, 0); quadro.classList.add('gl');
}

let nitidez = 1, lentos = 0, ultimo = 0;
let mx = 0, my = 0, ax = 0, ay = 0, atual = avanco(filme);
if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { ax = e.clientX / innerWidth * 2 - 1; ay = e.clientY / innerHeight * 2 - 1; }, { passive: true });

const FAIXAS = [[-1, -.5, .1, .17], [.2, .26, .37, .43], [.46, .52, .62, .67], [.7, .76, .85, .89]];
const RELOGIO = [[0, 420], [.24, 720], [.58, 1070], [.8, 1255], [.86, 1260], [1, 1260]];
const rel = $('.relogio'), relB = $('b', rel), rios = $('.rios'), ench = $('.enchente'), agua = $('.agua');
function textos(p) {
  let sombra = 0;
  cenas.forEach((c, i) => {
    const [a, b, d, e] = FAIXAS[i], v = suave(a, b, p) * (1 - suave(d, e, p));
    c.style.opacity = v; c.style.visibility = v > .01 ? 'visible' : 'hidden';
    c.style.transform = `translateY(${((1 - suave(a, b, p)) * 34 - suave(d, e, p) * 34).toFixed(1)}px)`;
    if (i) sombra = Math.max(sombra, v);
  });
  quadro.style.setProperty('--sombra', sombra); quadro.style.setProperty('--p', clamp(p / .86));
  const m = Math.round(quadroChave(RELOGIO, p)[0]);
  relB.textContent = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  rel.style.opacity = 1 - suave(.88, .93, p);
}
function onda(t) {
  const p = avanco(ench), W = innerWidth, H = agua.clientHeight, nivel = H * (1.08 - 1.22 * p), amp = Math.min(38, W * .035);
  let d = `M0 ${H}`;
  for (let i = 0; i <= 28; i++) { const x = i / 28 * W; d += `L${x.toFixed(1)} ${(nivel + Math.sin(x / W * 7 + t * 1.5) * amp + Math.sin(x / W * 15 - t * 2.1) * amp * .4).toFixed(1)}`; }
  agua.style.clipPath = `path("${d}L${W} ${H}Z")`;
}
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
  if (perto(rios)) { const r = $('.mapa').getBoundingClientRect(); rios.style.setProperty('--r', innerWidth > 820 ? clamp((innerHeight * .55 - rios.getBoundingClientRect().top) / (rios.offsetHeight * .62)) : clamp((innerHeight * .8 - r.top) / (r.height * .8))); }
  if (perto(ench)) onda(t);
  ultimo = ms;
  if (Math.abs(scrollY - antes) > 8) { topo.classList.toggle('some', scrollY > antes && scrollY > innerHeight * .5); antes = scrollY; }
  requestAnimationFrame(laco);
}
if (calmo) agua.style.clipPath = 'none'; else { textos(atual); requestAnimationFrame(laco); }
liga().catch(e => console.warn('Sem WebGL, fica a foto.', e));

/* ---------- entradas ---------- */
document.querySelectorAll('h2').forEach(h => {
  // o título vira palavras que sobem uma a uma
  h.dataset.l = ''; const t = h.textContent; h.setAttribute('aria-label', t); h.textContent = '';
  t.split(' ').forEach((p, i) => {
    const f = document.createElement('span'), d = document.createElement('span');
    f.className = 'ln'; f.style.cssText = `display:inline-block;vertical-align:top;--i:${i}`; f.setAttribute('aria-hidden', 'true');
    d.textContent = p; f.append(d); h.append(f, ' ');
  });
});
const olho = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('ve'); olho.unobserve(e.target);
  if (e.target.matches('.setor')) setTimeout(() => e.target.classList.add('pronto'), 1300);
}), { threshold: .18 });
document.querySelectorAll('h2,.setor,.atalhos a').forEach(e => olho.observe(e));
const bloco = (pai, filhos) => new IntersectionObserver((es, o) => {
  if (es.some(e => e.isIntersecting)) { document.querySelectorAll(filhos).forEach(e => e.classList.add('ve')); o.disconnect(); }
}, { threshold: .15 }).observe($(pai));
bloco('.corrida', '.corrida img'); bloco('.visita', '.cupom');

/* ---------- história ---------- */
const caps = $('.caps'), cards = [...caps.children], abas = [...document.querySelectorAll('[data-cap]')], [ant, prx] = document.querySelectorAll('[data-ir]');
let cap = -1, visto = false;
const fim = () => caps.scrollWidth - caps.clientWidth;
const px = i => Math.min(cards[i].offsetLeft - cards[0].offsetLeft, fim());
const vai = i => caps.scrollTo({ left: px(clamp(i, 0, cards.length - 1)), behavior: calmo ? 'auto' : 'smooth' });
function marca() {
  const x = caps.scrollLeft; let i = 0;
  cards.forEach((_, k) => { if (Math.abs(px(k) - x) < Math.abs(px(i) - x)) i = k; });
  $('.historia').style.setProperty('--h', clamp(1 / 12 + x / Math.max(1, fim()) * 11 / 12));
  if (visto) cards[i].classList.add('on');
  if (i === cap) return;
  cap = i;
  abas.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
  const nav = $('.hist-nav'); if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: abas[i].offsetLeft - 20, behavior: 'smooth' });
  ant.disabled = i === 0; prx.disabled = i === cards.length - 1;
}
caps.addEventListener('scroll', marca, { passive: true }); addEventListener('resize', marca);
abas.forEach((a, i) => { a.onclick = () => vai(i); }); ant.onclick = () => vai(cap - 1); prx.onclick = () => vai(cap + 1);
caps.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); vai(cap + d); } });
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { visto = true; marca(); o.disconnect(); } }, { threshold: .3 }).observe(caps);
// arrastar com o mouse (no celular, o dedo já faz isso sozinho)
let pega = null;
caps.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button) return;
  pega = { x: e.clientX, s: caps.scrollLeft, c: cap }; caps.classList.add('pega'); caps.setPointerCapture(e.pointerId);
});
caps.addEventListener('pointermove', e => { if (pega) caps.scrollLeft = pega.s - (e.clientX - pega.x) * 1.15; });
const solta = e => {
  if (!pega) return;
  const d = e.clientX - pega.x, c = pega.c; pega = null;
  vai(Math.abs(d) > 60 ? c - Math.sign(d) : c); setTimeout(() => caps.classList.remove('pega'), 600);
};
caps.addEventListener('pointerup', solta); caps.addEventListener('pointercancel', solta);
marca();

/* ---------- aberto agora? (horário normal, fuso de Fortaleza) ---------- */
const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Fortaleza', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
const dom = f.weekday === 'Sun', min = +f.hour * 60 + +f.minute;
const turnos = dom ? [[420, 780], [900, 1080]] : [[420, 1260]], dentro = turnos.find(([a, b]) => min >= a && min < b), prox = turnos.find(([a]) => min < a);
const ag = $('.agora'); ag.hidden = false;
ag.textContent = dentro ? `Aberto agora, até as ${dentro[1] / 60}h. Em feriado, confirme no WhatsApp.` : prox ? `Fechado agora. Abre hoje às ${prox[0] / 60}h. Em feriado, confirme no WhatsApp.` : 'Fechado agora. Abre amanhã às 7h. Em feriado, confirme no WhatsApp.';
$(`tr[data-d="${dom ? 0 : 1}"]`).classList.add('hoje');
})();
