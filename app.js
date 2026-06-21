/* ====================================================================
   MUSICALA · Escalas menores en guitarra — motor interactivo
   ==================================================================== */
const chromaticSharps = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const noteNamesEs = {C:'Do','C#':'Do#',D:'Re','D#':'Re#',E:'Mi',F:'Fa','F#':'Fa#',G:'Sol','G#':'Sol#',A:'La','A#':'La#',B:'Si'};

// Cuerdas 1 a 6 (de la más aguda a la más grave) y su nota MIDI al aire.
const tuning = ['E','B','G','D','A','E'];
const openMidi = [64,59,55,50,45,40]; // índice 0=cuerda1 ... 5=cuerda6
const FRETS = 15; // trastes mostrados en el mapa del diapasón

const scales = {
  natural:{
    name:'Menor natural',
    intervals:[0,2,3,5,7,8,10], degrees:['1','2','♭3','4','5','♭6','♭7'],
    steps:'T · S · T · T · S · T · T',
    desc:'La escala menor por excelencia. Su sonido es melancólico y profundo, y es la base de gran parte del rock, el pop, el metal y la música latina.'
  },
  harmonic:{
    name:'Menor armónica',
    intervals:[0,2,3,5,7,8,11], degrees:['1','2','♭3','4','5','♭6','7'],
    steps:'T · S · T · T · S · T+S · S',
    desc:'Eleva el séptimo grado a séptima mayor. Esto crea un salto característico entre ♭6 y 7 que le da un color dramático e intenso, muy usado en música clásica y flamenca.'
  },
  melodic:{
    name:'Menor melódica',
    intervals:[0,2,3,5,7,9,11], degrees:['1','2','♭3','4','5','6','7'],
    steps:'T · S · T · T · T · T · S',
    desc:'Sube la sexta y la séptima a mayores, conservando la tercera menor. Suena más suave y elegante; es fundamental en el jazz y la fusión.'
  },
  pentatonic:{
    name:'Pentatónica menor',
    intervals:[0,3,5,7,10], degrees:['1','♭3','4','5','♭7'],
    steps:'T+S · T · T · T+S · T',
    desc:'Solo cinco notas, sin los grados más tensos. Es la escala más usada para improvisar en blues, rock y pop por su sonido siempre seguro.'
  },
  blues:{
    name:'Blues menor',
    intervals:[0,3,5,6,7,10], degrees:['1','♭3','4','♭5','5','♭7'],
    steps:'Pentatónica menor + la "blue note" (♭5)',
    desc:'Añade la "blue note" (♭5) a la pentatónica menor. Esa nota de paso aporta la tensión y el sabor característicos del blues, el rock y el funk.'
  },
  dorian:{
    name:'Modo dórico',
    intervals:[0,2,3,5,7,9,10], degrees:['1','2','♭3','4','5','6','♭7'],
    steps:'T · S · T · T · T · S · T',
    desc:'Un modo menor con la sexta mayor. Suena menos triste y más abierto y rítmico; muy presente en el funk, el jazz y el rock.'
  },
  phrygian:{
    name:'Modo frigio',
    intervals:[0,1,3,5,7,8,10], degrees:['1','♭2','♭3','4','5','♭6','♭7'],
    steps:'S · T · T · T · S · T · T',
    desc:'Un modo menor oscuro y tenso por su segunda menor (♭2). Tiene un color español y flamenco, ideal para riffs de carácter serio.'
  }
};

const $ = s => document.querySelector(s);
const rootSelect = $('#rootSelect');
const scaleSelect = $('#scaleSelect');
const nameMode = $('#nameMode');
const notationMode = $('#notationMode');
const positionSelect = $('#positionSelect');
const recorridoSelect = $('#recorridoSelect');
const mapView = $('#mapView');
const ids = ['heroScaleName','heroFormula','miniFret','scaleTitle','scaleDescription','relativeNote',
  'formulaRow','intervalRow','notesList','tabOutput','numericOutput','numericHint',
  'fretboard','fretHint','scoreSvg','practiceGrid'];
const el = Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));

chromaticSharps.forEach(n=> rootSelect.add(new Option(`${noteNamesEs[n]} / ${n}`, n)));
rootSelect.value='A';
Object.entries(scales).forEach(([k,s])=> scaleSelect.add(new Option(s.name,k)));

/* ---------- helpers ---------- */
function noteName(n){ return nameMode.value==='abc' ? n : noteNamesEs[n]; }
function classOf(midi){ return ((midi%12)+12)%12; }
function pcToName(midi){ return chromaticSharps[classOf(midi)]; }
function transpose(root,semi){ return chromaticSharps[(chromaticSharps.indexOf(root)+semi+120)%12]; }
function curScale(){ return scales[scaleSelect.value]; }
function scaleNotes(){ const root=rootSelect.value; return curScale().intervals.map(i=>transpose(root,i)); }
function rootMidiLow(){ return openMidi[5] + (chromaticSharps.indexOf(rootSelect.value)-4+12)%12; }
function degreeFor(midi){
  const s=curScale();
  const i=s.intervals.indexOf(classOf(midi-rootMidiLow()));
  return i>=0 ? s.degrees[i] : '';
}

/* ---------- Posiciones de la escala en el mástil ----------
   Cada posición arranca en una tónica distinta a lo largo del mástil,
   para poder tocar la escala (de tónica a tónica) en toda la guitarra. */
const SPAN = 4; // ventana de la mano: 5 trastes (b .. b+4), como la primera posición (0–4)
let ANCHORS = [];

function mk(m, si, f){
  const root = rootMidiLow();
  return {string:si+1, fret:f, note:pcToName(m), midi:m, root:classOf(m-root)===0, degree:degreeFor(m)};
}

// ¿Cabe la octava (tónica → tónica) desde 'anchor' dentro de la ventana [b, b+SPAN]?
function runFits(anchor, b){
  const ints = curScale().intervals;
  const targets = [...ints.map(iv=>anchor.m+iv), anchor.m+12];
  let s = anchor.s;
  for(const m of targets){
    let ok = false;
    while(s >= 0){ const f = m - openMidi[s]; if(f>=b && f<=b+SPAN){ ok=true; break; } s--; }
    if(!ok) return false;
  }
  return true;
}
// Tónica más grave que permite tocar la octava completa en la ventana [b, b+SPAN].
function anchorForWindow(b){
  const root = rootMidiLow();
  const cands = [];
  for(let s=5; s>=0; s--) for(let f=b; f<=b+SPAN; f++){
    const m = openMidi[s]+f;
    if(classOf(m-root)===0) cands.push({s, f, m});
  }
  // Prioriza cuerda al aire (traste 0); luego la tónica más grave.
  cands.sort((x,y)=> (x.f===0?0:1)-(y.f===0?0:1) || x.m-y.m || y.s-x.s);
  for(const c of cands) if(runFits(c,b)) return {...c, b};
  return null;
}
function buildPositions(){
  const list = [];
  for(let b=0; b<=12; b++){
    const a = anchorForWindow(b);
    if(a && !list.some(o=>o.s===a.s && o.f===a.f)) list.push(a);
  }
  ANCHORS = list;
  const prev = positionSelect.value;
  positionSelect.innerHTML = '';
  ANCHORS.forEach((a,i)=> positionSelect.add(
    new Option(`Posición ${i+1} · trastes ${a.b}–${a.b+SPAN}${a.b===0?' (abierta)':''}`, String(i))
  ));
  positionSelect.value = (prev!=='' && ANCHORS[+prev]) ? prev : '0';
}
function curAnchor(){ return ANCHORS[parseInt(positionSelect.value,10)] || ANCHORS[0]; }

// Escala de tónica a tónica (1 o 2 octavas) desde la posición elegida.
function octaveRun(anchor, nOct){
  const ints = curScale().intervals;
  const b = anchor.b;
  const targets = [];
  for(let o=0;o<nOct;o++) ints.forEach(iv=> targets.push(anchor.m + o*12 + iv));
  targets.push(anchor.m + nOct*12);
  const seq = []; let s = anchor.s;
  for(const m of targets){
    let placed = false;
    while(s >= 0){ const f = m - openMidi[s]; if(f>=b && f<=b+SPAN){ seq.push(mk(m,s,f)); placed=true; break; } s--; }
    if(!placed){ const f = m - openMidi[0]; seq.push(mk(m,0,Math.max(0,f))); s = 0; }
  }
  return seq;
}
// Todas las notas de la escala dentro de la "caja" de esa posición.
function positionBox(anchor){
  const root = rootMidiLow();
  const ints = curScale().intervals;
  const lo = anchor.b, hi = anchor.b + SPAN;
  const byMidi = new Map();
  for(let s=5; s>=0; s--) for(let f=lo; f<=hi; f++){
    const m = openMidi[s]+f;
    if(ints.includes(classOf(m-root)) && !byMidi.has(m)) byMidi.set(m, mk(m,s,f));
  }
  return [...byMidi.values()].sort((a,b)=>a.midi-b.midi);
}
function currentSeq(){
  const a = curAnchor(); if(!a) return [];
  const r = recorridoSelect.value;
  if(r==='2oct') return octaveRun(a,2);
  if(r==='box')  return positionBox(a);
  return octaveRun(a,1);
}

/* ---------- Tablatura real (secuencia ascendente alineada) ---------- */
function renderTab(){
  const seq = currentSeq();
  const cols = seq.map(n=>{ const c=Array(6).fill('--'); c[n.string-1]=String(n.fret).padStart(2,'-'); return c; });
  const labels = ['e','B','G','D','A','E'];
  el.tabOutput.textContent = labels.map((l,i)=> `${l}|-${cols.map(c=>c[i]).join('-')}-|`).join('\n');
}

/* ---------- Notación numérica ---------- */
function renderNumeric(){
  const seq = currentSeq();
  const mode = notationMode.value;
  let out;
  if(mode==='degree') out = seq.map(x=>x.degree).join('  ·  ');
  else if(mode==='dash') out = seq.map(x=>`${x.string}-${x.fret}`).join('  ·  ');
  else out = seq.map(x=>`${x.string}${x.fret}`).join('  ·  ');
  el.numericOutput.textContent = out;
  el.numericHint.textContent =
    mode==='stringfret' ? 'Lectura: el primer dígito es la cuerda y el resto el traste. Ej.: 65 = cuerda 6, traste 5.' :
    mode==='dash' ? 'Lectura: 6-5 significa cuerda 6, traste 5. Más claro cuando el traste tiene dos dígitos.' :
    'Cada número es el grado (función) de la nota dentro de la escala.';
}

/* ---------- Mapa del diapasón ---------- */
function renderFretboard(){
  const root = rootSelect.value;
  const notes = scaleNotes();
  let allowed = null;
  if(mapView.value==='recorrido') allowed = new Set(currentSeq().map(p=>`${p.string}:${p.fret}`));
  let html = '<div class="cell fret-number"></div>';
  for(let f=0; f<=FRETS; f++) html += `<div class="cell fret-number">${f}</div>`;
  tuning.forEach((open,i)=>{
    html += `<div class="cell string-label">${i+1}<small>${open}</small></div>`;
    for(let f=0; f<=FRETS; f++){
      const n = transpose(open,f);
      const show = notes.includes(n) && (!allowed || allowed.has(`${i+1}:${f}`));
      const isRoot = n===root;
      html += `<div class="cell">${show?`<div class="dot ${isRoot?'root':''}" title="${noteName(n)} · traste ${f}">${noteName(n)}</div>`:''}</div>`;
    }
  });
  el.fretboard.innerHTML = html;
  el.fretHint.textContent = mapView.value==='recorrido'
    ? 'Estás viendo en el mapa solo el recorrido elegido (la posición y el tipo de recorrido del panel). Cambia de posición para tocar la misma escala en distintas zonas del mástil.'
    : 'Mapa completo: todas las notas que pertenecen a la escala a lo largo de todo el mástil, empiecen o no en la tónica. Útil para ver el panorama general y conectar las posiciones.';
}

function renderMini(){
  // Tónicas a lo largo del mástil (mini-mapa del diapasón).
  const root = rootSelect.value;
  el.miniFret.innerHTML = tuning.map((open,i)=>{
    let dots = '';
    for(let f=0; f<=12; f++) if(transpose(open,f)===root) dots += `<span class="mini-dot" style="left:${6+f*7.3}%"></span>`;
    return `<div class="mini-string">${dots}</div>`;
  }).join('');
}

/* ---------- Partitura (clave de sol) — sigue el mismo recorrido que la tab ---------- */
function renderScore(){
  const letters = 'CDEFGAB';
  const seq = currentSeq();
  const placed = seq.map(p=>{
    const name = pcToName(p.midi);
    const li = letters.indexOf(name[0]);
    const oct = Math.floor(p.midi/12) - 1;           // MIDI 60 = Do4
    return { n:name, d: li + 7*oct, sharp:name.includes('#'), root:p.root };
  });

  const W = 980, top = 78, gap = 14;                 // 5 líneas
  const lineY = i => top + i*gap;                    // 78,92,106,120,134
  const yOf = d => lineY(4) - (d-30)*(gap/2);         // E4 (d30) = línea inferior
  const x0 = 196, x1 = W-70, dx = (x1-x0)/Math.max(1, placed.length-1);

  // Etiquetas siempre por debajo de la nota más grave, sin chocar con las figuras.
  const lowestY = placed.length ? Math.max(...placed.map(p=>yOf(p.d))) : lineY(4);
  const labelY = Math.max(lineY(4) + 34, lowestY + 34);
  const H = labelY + 18;

  let svg = `<rect width="${W}" height="${H}" fill="#F9F9F9" rx="14"/>`;
  for(let i=0;i<5;i++) svg += `<line x1="120" x2="${W-40}" y1="${lineY(i)}" y2="${lineY(i)}" stroke="#220A63" stroke-width="1.4" opacity=".85"/>`;
  svg += `<line x1="120" x2="120" y1="${lineY(0)}" y2="${lineY(4)}" stroke="#220A63" stroke-width="2.4"/>`;
  svg += `<line x1="${W-40}" x2="${W-40}" y1="${lineY(0)}" y2="${lineY(4)}" stroke="#220A63" stroke-width="2.4"/>`;
  svg += `<text x="64" y="${lineY(4)+12}" font-size="120" fill="#220A63" font-family="Georgia,'Times New Roman',serif">𝄞</text>`;

  placed.forEach((p,i)=>{
    const x = x0 + i*dx, y = yOf(p.d);
    for(let d=40; d<=p.d; d+=2) svg += `<line x1="${x-22}" x2="${x+22}" y1="${yOf(d)}" y2="${yOf(d)}" stroke="#220A63" stroke-width="1.4"/>`;
    for(let d=28; d>=p.d; d-=2) svg += `<line x1="${x-22}" x2="${x+22}" y1="${yOf(d)}" y2="${yOf(d)}" stroke="#220A63" stroke-width="1.4"/>`;
    const color = p.root ? '#CE0071' : '#680DBF';
    if(p.sharp) svg += `<text x="${x-34}" y="${y+8}" font-size="26" fill="#220A63" font-family="serif">♯</text>`;
    svg += `<ellipse cx="${x}" cy="${y}" rx="11.5" ry="8.4" fill="${color}" transform="rotate(-20 ${x} ${y})"/>`;
    svg += `<line x1="${x+10.5}" y1="${y-1}" x2="${x+10.5}" y2="${y-56}" stroke="${color}" stroke-width="3"/>`;
    svg += `<text x="${x}" y="${labelY}" font-size="18" text-anchor="middle" font-family="Roboto,sans-serif" font-weight="700" fill="#232323">${noteName(p.n)}</text>`;
  });
  el.scoreSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.scoreSvg.innerHTML = svg;
}

/* ---------- Ejercicios ---------- */
function renderPractice(){
  const notes = scaleNotes(); const deg = curScale().degrees; const root = rootSelect.value;
  const nm = n => noteName(n);
  const patterns = [
    ['Ascendente', notes.map(nm).join(' → ')],
    ['Descendente', [...notes].reverse().map(nm).join(' → ')],
    ['Por terceras', notes.map((n,i)=>`${nm(n)}-${nm(notes[(i+2)%notes.length])}`).join('   ')],
    ['Secuencia 1-2-3', notes.map((_,i)=>[0,1,2].map(j=>nm(notes[(i+j)%notes.length])).join('-')).join('   ')],
    ['Grados', deg.join(' · ')],
    ['Reconoce la tónica', `Toca y memoriza la tónica: ${nm(root)}.\nLuego ubica la ♭3 y la ♭7.`],
    ['Improvisa', `Usa ${notes.slice(0,5).map(nm).join(', ')} sobre un acompañamiento menor.`],
    ['Compón una frase', `Crea una melodía corta que empiece y termine en ${nm(root)}.`]
  ];
  el.practiceGrid.innerHTML = patterns.map(p=>`<div class="practice-card"><h4>${p[0]}</h4><code>${p[1]}</code></div>`).join('');
}

/* ---------- Render principal ---------- */
function render(){
  buildPositions();
  const s = curScale(); const root = rootSelect.value; const notes = scaleNotes();
  el.heroScaleName.textContent = `${noteName(root)} ${s.name.toLowerCase()}`;
  el.heroFormula.textContent = s.degrees.join(' · ');
  el.scaleTitle.textContent = `${noteName(root)} · ${s.name}`;
  el.scaleDescription.textContent = s.desc;

  if(scaleSelect.value==='natural'){
    el.relativeNote.textContent = `Relativa mayor: ${noteName(transpose(root,3))} mayor (comparten las mismas notas).`;
    el.relativeNote.style.display = '';
  } else { el.relativeNote.style.display = 'none'; }

  el.formulaRow.innerHTML = s.degrees.map(d=>`<span class="pill">${d}</span>`).join('');
  el.intervalRow.innerHTML = `<span class="pill mono">${s.steps}</span>`;
  el.notesList.innerHTML = notes.map((n,i)=>`<span class="note-pill ${i===0?'root':''}">${noteName(n)}</span>`).join('');

  renderTab(); renderNumeric(); renderFretboard(); renderScore(); renderPractice(); renderMini();
}

[rootSelect,scaleSelect,nameMode,notationMode,positionSelect,recorridoSelect,mapView].forEach(x=>x.addEventListener('change',render));

$('#themeBtn').addEventListener('click',()=>{
  document.body.classList.toggle('light');
  $('#themeBtn').textContent = document.body.classList.contains('light') ? '☀️ Modo' : '🌙 Modo';
});

$('#randomBtn').addEventListener('click',()=>{
  rootSelect.value = chromaticSharps[Math.floor(Math.random()*12)];
  const keys = Object.keys(scales); scaleSelect.value = keys[Math.floor(Math.random()*keys.length)];
  render();
});

render();
