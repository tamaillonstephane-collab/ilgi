// ilgi — journal en coréen : écriture, analyse, cartes, quiz, carnet
(() => {
'use strict';

/* ---------- Utilitaires ---------- */
const $ = (s) => document.querySelector(s);
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
}
const svgNode = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstChild; }; // seulement pour le SVG généré localement
const pad = (n) => String(n).padStart(2, '0');
const isoLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const JOURS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const dateKo = (s) => { const d = parseISO(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${JOURS_KO[d.getDay()]}요일`; };
const dateFr = (s) => parseISO(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('ilgi.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ilgi.' + k, JSON.stringify(v)); } catch {} },
};

/* ---------- Base locale (IndexedDB) ---------- */
let dbp;
function idb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open('ilgi', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('entries', { keyPath: 'date' }); d.createObjectStore('cards', { keyPath: 'ko' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(storeName, mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction(storeName, mode); const s = t.objectStore(storeName);
    const out = fn(s); t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out); t.onerror = () => rej(t.error);
  });
}
const getEntry = (date) => tx('entries', 'readonly', (s) => s.get(date));
const putEntry = (e) => tx('entries', 'readwrite', (s) => s.put(e));
const delEntry = (date) => tx('entries', 'readwrite', (s) => s.delete(date));
const allEntries = () => tx('entries', 'readonly', (s) => s.getAll());
const allCards = () => tx('cards', 'readonly', (s) => s.getAll());
const putCard = (c) => tx('cards', 'readwrite', (s) => s.put(c));

/* ---------- Claude (API Anthropic) ---------- */
const API = 'https://api.anthropic.com/v1/messages';
async function askClaude(content, { system, maxTokens = 4000 } = {}) {
  const key = store.get('key', '');
  if (!key) throw new Error('Ajoute ta clé API Anthropic dans les réglages (roue en haut à droite).');
  let r;
  try {
    r = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: store.get('model', 'claude-sonnet-5-5'), max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }),
    });
  } catch { throw new Error('Pas de connexion internet : l\'analyse a besoin du réseau.'); }
  if (!r.ok) {
    let msg = ''; try { msg = (await r.json()).error?.message || ''; } catch {}
    if (r.status === 401) throw new Error('Clé API refusée : vérifie-la dans les réglages.');
    if (r.status === 429) throw new Error('Trop de demandes d\'un coup : réessaie dans une minute.');
    if (r.status === 400 && /credit|billing/i.test(msg)) throw new Error('Crédit API épuisé sur ton compte Anthropic.');
    throw new Error('Erreur de l\'API (' + r.status + ') ' + msg);
  }
  const j = await r.json();
  return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}
function parseJSON(t) {
  t = t.replace(/```(?:json)?/g, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Réponse illisible : réessaie.');
  return JSON.parse(t.slice(a, b + 1));
}

const SYSTEM_ANALYSE = `Tu es un professeur de coréen bienveillant mais exigeant pour un francophone adulte débutant (niveau A1-A2) qui tient un journal intime en coréen.
Tu analyses sa page et réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec ce format :
{
 "corrige": "texte entier corrigé, naturel, en gardant son style et la forme polie qu'il a choisie",
 "phrases": [{"ko": "phrase corrigée", "fr": "traduction française", "remarques": ["remarque courte en français, seulement si utile"]}],
 "erreurs": [{"avant": "forme écrite", "apres": "forme correcte", "explication": "pourquoi, en une phrase"}],
 "grammaire": [{"forme": "ex. -고 싶다", "sens": "vouloir faire", "explication": "règle de formation claire, 2 phrases max", "exemple_ko": "exemple tiré de sa page", "exemple_fr": "traduction"}],
 "vocabulaire": [{"ko": "mot à la forme du dictionnaire (verbes en -다)", "fr": "traduction courte", "emoji": "un seul emoji qui illustre le mot"}],
 "quiz": [{"question": "question en français sur la grammaire ou le vocabulaire de la page", "choix": ["a", "b", "c", "d"], "reponse": 0, "explication": "courte"}]
}
Règles : n'invente pas d'erreurs ; si tout est juste, "erreurs" est une liste vide. Relève tous les mots utiles (noms, verbes, adverbes, expressions de temps), pas les particules seules. 3 à 6 points de grammaire, 4 questions de quiz avec 4 choix, l'index "reponse" commence à 0. Explications en français simple.`;

const SYSTEM_OCR = `Tu lis la photo d'une page de carnet manuscrit d'un apprenant de coréen. Recopie exactement les phrases écrites en coréen qui forment son journal (le texte rédigé), dans l'ordre, une phrase par ligne, sans corriger les fautes. Ignore les numéros, les notes en français et les listes de vocabulaire. Réponds UNIQUEMENT par un JSON : {"texte": "..."}. Si tu ne lis aucun texte coréen, renvoie {"texte": ""}.`;

/* ---------- Voix ---------- */
function say(text) {
  if (!('speechSynthesis' in window) || !text) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9;
  const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ko')); if (v) u.voice = v;
  speechSynthesis.speak(u); return true;
}
const speaker = (text) => el('button', { class: 'say', type: 'button', 'aria-label': 'Écouter', onclick: (e) => { e.stopPropagation(); say(text); } },
  svgNode('<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>'));

/* ---------- État ---------- */
let current = { date: isoLocal(), text: '', photo: null, analysis: null };
let saveTimer;

function setStatus(id, msg, ok) { const s = $(id); s.textContent = msg || ''; s.classList.toggle('ok', !!ok); }
function busy(btn, on, label) {
  btn.disabled = on;
  if (on) { btn.dataset.l = btn.textContent; btn.replaceChildren(el('span', { class: 'spinner' }), ' ' + label); }
  else if (btn.dataset.l) btn.textContent = btn.dataset.l;
}

function renderHero() {
  const c = window.ilgiCharacter(current.date);
  $('#buddy').replaceChildren(svgNode(c.svg));
  $('#date-ko').textContent = dateKo(current.date);
  $('#date-fr').textContent = dateFr(current.date);
  $('#buddy-name').replaceChildren('오늘의 친구 : ', el('b', { text: c.name }), ` (${c.species.ko} = ${c.species.fr})`);
}

async function loadDate(date) {
  const e = await getEntry(date).catch(() => null);
  current = e ? { analysis: null, photo: null, ...e } : { date, text: '', photo: null, analysis: null };
  $('#entry-date').value = date;
  $('#entry-text').value = current.text || '';
  showPhoto();
  renderHero();
  $('#saved').textContent = e ? 'Page enregistrée' : '';
  setStatus('#status-ecrire', '');
}

async function save() {
  current.text = $('#entry-text').value;
  current.updated = Date.now();
  if (!current.text.trim() && !current.photo && !current.analysis) { await delEntry(current.date).catch(() => {}); $('#saved').textContent = ''; return; }
  await putEntry(current);
  $('#saved').textContent = 'Enregistré ✓';
}
function scheduleSave() { $('#saved').textContent = '…'; clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); }

/* ---------- Photo ---------- */
function showPhoto() {
  const has = !!current.photo;
  $('#photo-preview').hidden = !has;
  if (has) $('#photo-img').src = current.photo;
}
function shrink(file, max = 1600) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => rej(new Error('Image illisible.')); img.src = url;
  });
}
$('#photo-input').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { current.photo = await shrink(f); showPhoto(); await save(); setStatus('#status-ecrire', 'Photo ajoutée. Touche « Lire la photo » pour recopier le texte.', true); }
  catch (err) { setStatus('#status-ecrire', err.message); }
});
$('#btn-photo-del').addEventListener('click', async () => { current.photo = null; showPhoto(); await save(); });
$('#btn-ocr').addEventListener('click', async () => {
  const btn = $('#btn-ocr'); busy(btn, true, 'Lecture…'); setStatus('#status-ecrire', '');
  try {
    const data = current.photo.split(',')[1];
    const out = parseJSON(await askClaude([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
      { type: 'text', text: 'Recopie le texte coréen de ce journal.' }], { system: SYSTEM_OCR, maxTokens: 1500 }));
    const txt = (out.texte || '').trim();
    if (!txt) { setStatus('#status-ecrire', 'Je n\'ai pas trouvé de texte coréen sur la photo.'); return; }
    const ta = $('#entry-text');
    ta.value = ta.value.trim() ? ta.value.trim() + '\n' + txt : txt;
    await save();
    setStatus('#status-ecrire', 'Texte recopié depuis la photo. Vérifie-le, puis lance l\'analyse.', true);
  } catch (err) { setStatus('#status-ecrire', err.message); }
  finally { busy(btn, false); }
});

/* ---------- Analyse ---------- */
async function analyse() {
  const text = $('#entry-text').value.trim();
  if (!text) { setStatus('#status-ecrire', 'Écris d\'abord quelques phrases (ou lis une photo).'); return; }
  const btn = $('#btn-analyse'); busy(btn, true, 'Analyse…'); setStatus('#status-ecrire', '');
  try {
    const out = parseJSON(await askClaude([{ type: 'text', text: 'Voici ma page de journal du ' + dateFr(current.date) + ' :\n\n' + text }], { system: SYSTEM_ANALYSE, maxTokens: 5000 }));
    current.text = text; current.analysis = out; current.analysedText = text;
    await save();
    await addCards(out.vocabulaire || [], current.date);
    location.hash = '#analyse';
  } catch (err) { setStatus('#status-ecrire', err.message); }
  finally { busy(btn, false); }
}
$('#btn-analyse').addEventListener('click', analyse);
$('#btn-listen-text').addEventListener('click', () => { if (!say($('#entry-text').value)) setStatus('#status-ecrire', 'La lecture à voix haute n\'est pas disponible sur ce navigateur.'); });

async function addCards(list, date) {
  const have = new Map((await allCards()).map((c) => [c.ko, c]));
  for (const v of list) {
    const ko = String(v.ko || '').trim(); if (!ko) continue;
    const old = have.get(ko);
    const c = old ? { ...old, fr: String(v.fr || old.fr), emoji: String(v.emoji || old.emoji || '') } : { ko, fr: String(v.fr || ''), emoji: String(v.emoji || ''), box: 0, dates: [] };
    if (!c.dates.includes(date)) c.dates = [...c.dates, date];
    await putCard(c);
  }
}

function renderAnalyse() {
  const out = $('#analyse-out');
  const a = current.analysis;
  if (!a) {
    const c = window.ilgiCharacter(current.date);
    out.replaceChildren(el('div', { class: 'empty' }, el('div', { class: 'buddy-end' }, svgNode(c.svg)),
      el('p', { text: `Pas encore d'analyse pour le ${dateFr(current.date)}.` }),
      el('a', { class: 'btn red', href: '#ecrire', text: 'Écrire ma page' })));
    return;
  }
  const blocks = [];
  if (current.analysedText && current.analysedText !== current.text) blocks.push(el('p', { class: 'status', text: 'Tu as modifié ta page depuis l\'analyse : relance-la pour la mettre à jour.' }));
  blocks.push(el('div', { class: 'block' }, el('h2', {}, '고친 글', el('small', { text: 'texte corrigé' })),
    el('div', { class: 'sent' }, el('div', { class: 'ko' }, el('p', { class: 'big-ko', lang: 'ko', text: a.corrige || '' }), speaker(a.corrige || '')))));
  if (a.phrases?.length) blocks.push(el('div', { class: 'block' }, el('h2', {}, '문장', el('small', { text: 'phrase par phrase' })),
    a.phrases.map((p) => el('div', { class: 'sent' },
      el('div', { class: 'ko', lang: 'ko' }, el('span', { text: p.ko || '' }), speaker(p.ko || '')),
      el('p', { class: 'fr', text: p.fr || '' }),
      p.remarques?.length ? el('ul', {}, p.remarques.map((r) => el('li', { text: r }))) : null))));
  blocks.push(el('div', { class: 'block' }, el('h2', {}, '틀린 곳', el('small', { text: 'corrections' })),
    a.erreurs?.length ? a.erreurs.map((e) => el('div', { class: 'err' },
      el('div', { class: 'ba' }, el('s', { text: e.avant || '' }), ' → ', el('b', { text: e.apres || '' })),
      el('span', { text: e.explication || '' })))
      : el('p', { text: 'Aucune faute : bravo ! 잘했어요!' })));
  if (a.grammaire?.length) blocks.push(el('div', { class: 'block' }, el('h2', {}, '문법', el('small', { text: 'grammaire' })),
    a.grammaire.map((g) => el('div', { class: 'gram' },
      el('div', {}, el('span', { class: 'form', text: g.forme || '' }), el('span', { class: 'sense', text: g.sens ? ' = ' + g.sens : '' })),
      el('div', { text: g.explication || '' }),
      g.exemple_ko ? el('p', { class: 'ex', lang: 'ko', text: g.exemple_ko }) : null,
      g.exemple_fr ? el('p', { class: 'exfr', text: g.exemple_fr }) : null))));
  if (a.vocabulaire?.length) blocks.push(el('div', { class: 'block' }, el('h2', {}, '단어', el('small', { text: 'vocabulaire' })),
    el('ul', { class: 'vocab' }, a.vocabulaire.map((v) => el('li', {}, el('b', { lang: 'ko', text: v.ko || '' }), ' = ' + (v.fr || '')))),
    el('div', { class: 'actions' }, el('a', { class: 'btn', href: '#cartes', onclick: () => setFilter('jour'), text: 'Réviser en cartes' }), el('a', { class: 'btn ghost', href: '#quiz', text: 'Faire le quiz' }))));
  out.replaceChildren(...blocks);
}

/* ---------- Cartes ---------- */
let deck = [], deckIdx = 0, deckFilter = 'all';
function setFilter(f) { deckFilter = f; document.querySelectorAll('#deck-filter .chip').forEach((c) => c.classList.toggle('on', c.dataset.f === f)); }
document.querySelectorAll('#deck-filter .chip').forEach((c) => c.addEventListener('click', () => { setFilter(c.dataset.f); renderCartes(); }));
async function renderCartes() {
  const cards = await allCards();
  deck = cards.filter((c) => deckFilter === 'all' || (deckFilter === 'revoir' && (c.box || 0) === 0) || (deckFilter === 'jour' && c.dates?.includes(current.date)));
  deck.sort((a, b) => (a.box || 0) - (b.box || 0));
  deckIdx = 0;
  const empty = $('#deck-empty');
  if (!deck.length) {
    $('#deck').hidden = true; empty.hidden = false;
    empty.replaceChildren(el('div', { class: 'buddy-end' }, svgNode(window.ilgiCharacter(current.date).svg)),
      el('p', { text: cards.length ? 'Aucune carte dans cette sélection.' : 'Tes cartes apparaîtront ici après ta première analyse.' }));
    return;
  }
  empty.hidden = true; $('#deck').hidden = false; showCard();
}
function showCard() {
  const c = deck[deckIdx]; if (!c) return;
  $('#flip').classList.remove('on');
  $('#card-count').textContent = `${deckIdx + 1} / ${deck.length}` + ((c.box || 0) > 0 ? ' · déjà sue' : '');
  $('#card-ko').textContent = c.ko; $('#card-ko2').textContent = c.ko; $('#card-fr').textContent = c.fr;
  const pic = $('#card-pic');
  if (c.emoji) pic.textContent = c.emoji; else pic.replaceChildren(svgNode(window.ilgiCharacter(c.ko).svg));
}
const flip = () => $('#flip').classList.toggle('on');
$('#flip').addEventListener('click', flip);
$('#flip').addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
const move = (d) => { if (!deck.length) return; deckIdx = (deckIdx + d + deck.length) % deck.length; showCard(); };
$('#card-prev').addEventListener('click', () => move(-1));
$('#card-next').addEventListener('click', () => move(1));
$('#card-shuffle').addEventListener('click', () => { deck = shuffle(deck); deckIdx = 0; showCard(); });
$('#card-say').addEventListener('click', () => say(deck[deckIdx]?.ko));
async function judge(ok) { const c = deck[deckIdx]; if (!c) return; c.box = ok ? Math.min((c.box || 0) + 1, 5) : 0; await putCard(c); move(1); }
$('#card-ok').addEventListener('click', () => judge(true));
$('#card-ko-btn').addEventListener('click', () => judge(false));
document.addEventListener('keydown', (e) => { if (location.hash !== '#cartes' || e.target.matches('input,textarea')) return; if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); });

/* ---------- Quiz ---------- */
let quiz = null;
async function buildQuiz() {
  const cards = await allCards();
  const entries = await allEntries();
  const qs = [];
  for (const e of entries) for (const q of e.analysis?.quiz || []) if (Array.isArray(q.choix) && q.choix.length >= 2) qs.push({ text: q.question, choices: q.choix.map(String), answer: Number(q.reponse) || 0, expl: q.explication || '' });
  const gram = shuffle(qs).slice(0, 4);
  const voc = [];
  if (cards.length >= 4) {
    for (const c of shuffle(cards).slice(0, 10 - gram.length)) {
      const toFr = Math.random() < 0.5;
      const others = shuffle(cards.filter((x) => x.ko !== c.ko)).slice(0, 3);
      const opts = shuffle([c, ...others]);
      voc.push({ ko: toFr ? c.ko : null, text: toFr ? 'Que veut dire ce mot ?' : `Comment dit-on « ${c.fr} » ?`, choices: opts.map((o) => (toFr ? o.fr : o.ko)), answer: opts.indexOf(c), expl: `${c.ko} = ${c.fr}`, koChoices: !toFr });
    }
  }
  return shuffle([...voc, ...gram]);
}
async function renderQuiz(start) {
  const box = $('#quiz');
  if (start) { const qs = await buildQuiz(); quiz = qs.length ? { qs, i: 0, score: 0, answered: false } : null; }
  if (!quiz) {
    box.replaceChildren(el('div', { class: 'empty' }, el('div', { class: 'buddy-end' }, svgNode(window.ilgiCharacter(current.date).svg)),
      el('p', { text: 'Le quiz mélange tes mots (dès 4 cartes) et les questions de grammaire de tes analyses.' }),
      el('button', { class: 'btn red', onclick: () => renderQuiz(true), text: 'Commencer un quiz' })));
    return;
  }
  const { qs, i } = quiz;
  if (i >= qs.length) {
    const c = window.ilgiCharacter(isoLocal() + '-' + quiz.score);
    box.replaceChildren(el('div', { class: 'q-end block' }, el('div', { class: 'buddy-end' }, svgNode(c.svg)),
      el('p', { class: 'score', text: `${quiz.score} / ${qs.length}` }),
      el('p', { text: quiz.score === qs.length ? '완벽해요! Parfait !' : quiz.score >= qs.length / 2 ? '잘했어요! Bien joué !' : '화이팅! Courage, on recommence ?' }),
      el('button', { class: 'btn red', onclick: () => renderQuiz(true), text: 'Nouveau quiz' })));
    return;
  }
  const q = qs[i];
  const expl = el('p', { class: 'q-expl', hidden: true });
  const next = el('button', { class: 'btn red', hidden: true, onclick: () => { quiz.i++; quiz.answered = false; renderQuiz(); }, text: i + 1 < qs.length ? 'Question suivante' : 'Voir mon score' });
  const choices = el('div', { class: 'choices' }, q.choices.map((t, k) => el('button', {
    class: 'choice', lang: q.koChoices ? 'ko' : null, text: t,
    onclick: (ev) => {
      if (quiz.answered) return; quiz.answered = true;
      const btns = [...choices.children]; btns[q.answer]?.classList.add('good');
      if (k === q.answer) quiz.score++; else ev.currentTarget.classList.add('bad');
      expl.textContent = q.expl || ''; expl.hidden = !q.expl; next.hidden = false;
    },
  })));
  box.replaceChildren(el('div', { class: 'block' },
    el('div', { class: 'q-head' }, el('span', { text: `Question ${i + 1} / ${qs.length}` }), el('span', { text: `Score : ${quiz.score}` })),
    el('div', { class: 'q-text' }, q.ko ? el('div', {}, el('span', { class: 'ko', lang: 'ko', text: q.ko }), ' ', speaker(q.ko)) : null, el('div', { text: q.text })),
    choices, expl, el('div', { class: 'actions' }, next)));
}

/* ---------- Carnet ---------- */
async function renderCarnet() {
  const list = (await allEntries()).sort((a, b) => b.date.localeCompare(a.date));
  const box = $('#carnet');
  if (!list.length) { box.replaceChildren(el('div', { class: 'empty' }, el('div', { class: 'buddy-end' }, svgNode(window.ilgiCharacter(current.date).svg)), el('p', { text: 'Ton carnet est encore vide. Écris ta première page !' }))); return; }
  box.replaceChildren(
    el('p', { class: 'counter', text: `${list.length} page${list.length > 1 ? 's' : ''} · ${(await allCards()).length} mots` }),
    ...list.map((e) => el('button', { class: 'entry', type: 'button', onclick: async () => { await loadDate(e.date); location.hash = e.analysis ? '#analyse' : '#ecrire'; } },
      el('div', { class: 'mini' }, svgNode(window.ilgiCharacter(e.date).svg)),
      el('div', {}, el('div', { class: 'd' }, dateKo(e.date), e.analysis ? el('span', { class: 'badge', text: 'analysée' }) : null),
        el('div', { class: 'x', lang: 'ko', text: (e.text || '').split('\n')[0] || '(photo seulement)' })),
      e.photo ? el('img', { src: e.photo, alt: '' }) : el('span'))));
}

/* ---------- Navigation ---------- */
const VIEWS = ['ecrire', 'analyse', 'cartes', 'quiz', 'carnet'];
async function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'ecrire';
  VIEWS.forEach((x) => { $('#v-' + x).hidden = x !== v; });
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.v === v));
  if (v !== 'ecrire') { clearTimeout(saveTimer); if ($('#entry-text').value !== (current.text || '')) await save(); }
  if (v === 'analyse') renderAnalyse();
  if (v === 'cartes') renderCartes();
  if (v === 'quiz') renderQuiz(false);
  if (v === 'carnet') renderCarnet();
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', route);

$('#entry-text').addEventListener('input', scheduleSave);
$('#entry-date').addEventListener('change', async (e) => { if (!e.target.value) return; clearTimeout(saveTimer); await save(); await loadDate(e.target.value); });

/* ---------- Réglages ---------- */
const dlg = $('#settings');
$('#btn-settings').addEventListener('click', () => { $('#api-key').value = store.get('key', ''); $('#api-model').value = store.get('model', 'claude-sonnet-5-5'); setStatus('#status-key', ''); setStatus('#status-backup', ''); dlg.showModal(); });
$('#api-key').addEventListener('change', (e) => store.set('key', e.target.value.trim()));
$('#api-model').addEventListener('change', (e) => store.set('model', e.target.value));
$('#btn-test-key').addEventListener('click', async () => {
  store.set('key', $('#api-key').value.trim()); const b = $('#btn-test-key'); busy(b, true, 'Test…');
  try { await askClaude([{ type: 'text', text: 'Réponds juste : 안녕하세요' }], { maxTokens: 20 }); setStatus('#status-key', 'La clé fonctionne.', true); }
  catch (err) { setStatus('#status-key', err.message); } finally { busy(b, false); }
});
$('#btn-export').addEventListener('click', async () => {
  const data = { app: 'ilgi', version: 1, exported: new Date().toISOString(), entries: await allEntries(), cards: await allCards() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const a = el('a', { href: url, download: `ilgi-sauvegarde-${isoLocal()}.json` }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  setStatus('#status-backup', 'Sauvegarde téléchargée.', true);
});
$('#import-input').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (data.app !== 'ilgi') throw new Error();
    for (const en of data.entries || []) if (/^\d{4}-\d{2}-\d{2}$/.test(en.date)) await putEntry(en);
    for (const c of data.cards || []) if (c.ko) await putCard(c);
    setStatus('#status-backup', `${(data.entries || []).length} pages importées.`, true);
    await loadDate(current.date);
  } catch { setStatus('#status-backup', 'Ce fichier n\'est pas une sauvegarde ilgi.'); }
});

/* ---------- Démarrage ---------- */
(async () => {
  try { await idb(); } catch { setStatus('#status-ecrire', 'Ce navigateur bloque l\'enregistrement local : tes pages ne seront pas gardées.'); }
  await loadDate(isoLocal());
  route();
  if (!store.get('key', '')) setStatus('#status-ecrire', 'Pour l\'analyse et la lecture des photos, ajoute ta clé API dans les réglages.');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
})();
})();
