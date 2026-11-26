// Petits personnages du jour : générés à partir de la date (un différent chaque jour, toujours le même pour une date donnée)
(function () {
  function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  const COLORS = [
    ['#ffb3c7', '#ffe4ec'], ['#a9d6ff', '#e3f2ff'], ['#b8f0a8', '#e9fbe2'], ['#fff0a0', '#fffbe0'],
    ['#ffc994', '#fff0e0'], ['#cdb4f0', '#f1e8ff'], ['#9fe6e0', '#e2faf7'], ['#ff9f9f', '#ffe3e3'],
    ['#f6c1ec', '#fdeafa'], ['#c8e7a0', '#f0fae2'], ['#ffd27a', '#fff3d6'], ['#b5c7ff', '#e8edff'],
  ];
  const INK = '#2a1c14';
  const SPECIES = [
    { id: 'chat', ko: '고양이', fr: 'chat' }, { id: 'ours', ko: '곰', fr: 'ours' }, { id: 'lapin', ko: '토끼', fr: 'lapin' },
    { id: 'grenouille', ko: '개구리', fr: 'grenouille' }, { id: 'poussin', ko: '병아리', fr: 'poussin' }, { id: 'renard', ko: '여우', fr: 'renard' },
    { id: 'dragon', ko: '용', fr: 'dragon' }, { id: 'licorne', ko: '유니콘', fr: 'licorne' }, { id: 'champignon', ko: '버섯', fr: 'champignon' },
    { id: 'pingouin', ko: '펭귄', fr: 'pingouin' }, { id: 'axolotl', ko: '우파루파', fr: 'axolotl' }, { id: 'mouton', ko: '양', fr: 'mouton' },
    { id: 'panda', ko: '판다', fr: 'panda' }, { id: 'souris', ko: '쥐', fr: 'souris' },
  ];
  const NAMES = ['콩이', '별이', '몽이', '두부', '꿀이', '보리', '모찌', '호두', '감자', '구름이', '방울이', '떡이', '밤이', '쿠키', '단추', '사랑이', '초코', '복실이', '누리', '하루', '솜이', '토리', '망고', '찹쌀이'];

  const BODY = 'M100 34 C148 34 170 78 170 124 C170 164 140 182 100 182 C60 182 30 164 30 124 C30 78 52 34 100 34Z';

  function ears(sp, c, r) {
    const s = `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`;
    switch (sp) {
      case 'chat': case 'renard':
        return `<path d="M48 70 L44 22 L84 46Z" fill="${c}" ${s}/><path d="M152 70 L156 22 L116 46Z" fill="${c}" ${s}/>` +
          (sp === 'renard' ? `<path d="M47 34 L45 22 L58 30Z" fill="#fff"/><path d="M153 34 L155 22 L142 30Z" fill="#fff"/>` : '');
      case 'ours': case 'panda':
        return `<circle cx="54" cy="48" r="18" fill="${sp === 'panda' ? INK : c}" ${s}/><circle cx="146" cy="48" r="18" fill="${sp === 'panda' ? INK : c}" ${s}/>`;
      case 'souris':
        return `<circle cx="46" cy="52" r="26" fill="${c}" ${s}/><circle cx="154" cy="52" r="26" fill="${c}" ${s}/><circle cx="46" cy="52" r="13" fill="#ffd0dc"/><circle cx="154" cy="52" r="13" fill="#ffd0dc"/>`;
      case 'lapin':
        return `<path d="M70 52 C56 10 64 -6 76 -2 C88 2 90 26 88 46Z" fill="${c}" ${s}/><path d="M130 52 C144 10 136 -6 124 -2 C112 2 110 26 112 46Z" fill="${c}" ${s}/>`;
      case 'grenouille':
        return `<circle cx="66" cy="44" r="20" fill="${c}" ${s}/><circle cx="134" cy="44" r="20" fill="${c}" ${s}/>`;
      case 'poussin':
        return `<path d="M100 36 C94 18 102 10 108 16 C104 22 108 28 106 36Z" fill="${c}" ${s}/>`;
      case 'dragon':
        return `<path d="M66 46 L58 18 L84 38Z" fill="#fff6c8" ${s}/><path d="M134 46 L142 18 L116 38Z" fill="#fff6c8" ${s}/>`;
      case 'licorne':
        return `<path d="M52 62 L50 34 L76 44Z" fill="${c}" ${s}/><path d="M148 62 L150 34 L124 44Z" fill="${c}" ${s}/><path d="M92 38 L100 0 L108 38Z" fill="#fff3a8" ${s}/><path d="M95 26 L105 22 M97 14 L103 12" stroke="${INK}" stroke-width="3"/>`;
      case 'axolotl':
        return `<g fill="#ff8fb1" ${s}><path d="M34 92 L6 76 L30 104Z"/><path d="M32 112 L2 112 L32 124Z"/><path d="M166 92 L194 76 L170 104Z"/><path d="M168 112 L198 112 L168 124Z"/></g>`;
      case 'mouton':
        return [0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI * (0.95 + i * 0.185); return `<circle cx="${100 + Math.cos(a) * 62}" cy="${92 + Math.sin(a) * 52}" r="20" fill="#fffdf6" ${s}/>`; }).join('');
      default: return '';
    }
  }
  function top(sp, c, light) {
    if (sp === 'champignon') {
      return `<path d="M24 92 C24 38 60 16 100 16 C140 16 176 38 176 92 C150 100 50 100 24 92Z" fill="#e8443a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="64" cy="58" r="11" fill="#fff"/><circle cx="104" cy="38" r="9" fill="#fff"/><circle cx="140" cy="62" r="12" fill="#fff"/><circle cx="96" cy="74" r="7" fill="#fff"/>`;
    }
    if (sp === 'grenouille') return `<circle cx="66" cy="44" r="11" fill="#fff"/><circle cx="134" cy="44" r="11" fill="#fff"/><circle cx="68" cy="45" r="6" fill="${INK}"/><circle cx="132" cy="45" r="6" fill="${INK}"/><circle cx="70" cy="42" r="2" fill="#fff"/><circle cx="134" cy="42" r="2" fill="#fff"/>`;
    if (sp === 'pingouin') return `<path d="M100 60 C130 60 146 84 146 116 C146 150 126 170 100 170 C74 170 54 150 54 116 C54 84 70 60 100 60Z" fill="#fffdf6"/>`;
    if (sp === 'dragon') return `<g fill="#fff6c8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M164 100 L184 92 L172 112Z"/><path d="M168 128 L188 126 L170 142Z"/></g>`;
    return '';
  }
  function eyes(kind) {
    const L = 76, R = 124, Y = 112;
    switch (kind) {
      case 0: return `<circle cx="${L}" cy="${Y}" r="7" fill="${INK}"/><circle cx="${R}" cy="${Y}" r="7" fill="${INK}"/><circle cx="${L + 2}" cy="${Y - 3}" r="2.4" fill="#fff"/><circle cx="${R + 2}" cy="${Y - 3}" r="2.4" fill="#fff"/>`;
      case 1: return `<path d="M${L - 9} ${Y + 3} Q${L} ${Y - 9} ${L + 9} ${Y + 3}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M${R - 9} ${Y + 3} Q${R} ${Y - 9} ${R + 9} ${Y + 3}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
      case 2: return `<path d="M${L - 9} ${Y - 2} Q${L} ${Y + 8} ${L + 9} ${Y - 2}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M${R - 9} ${Y - 2} Q${R} ${Y + 8} ${R + 9} ${Y - 2}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
      case 3: return `<ellipse cx="${L}" cy="${Y}" rx="9" ry="12" fill="${INK}"/><ellipse cx="${R}" cy="${Y}" rx="9" ry="12" fill="${INK}"/><circle cx="${L + 3}" cy="${Y - 5}" r="3.5" fill="#fff"/><circle cx="${R + 3}" cy="${Y - 5}" r="3.5" fill="#fff"/><circle cx="${L - 3}" cy="${Y + 5}" r="1.6" fill="#fff"/><circle cx="${R - 3}" cy="${Y + 5}" r="1.6" fill="#fff"/>`;
      default: return `<circle cx="${L}" cy="${Y}" r="6" fill="${INK}"/><path d="M${R - 9} ${Y} Q${R} ${Y - 9} ${R + 9} ${Y}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    }
  }
  function mouth(kind, sp) {
    const Y = 130;
    if (sp === 'poussin' || sp === 'pingouin') return `<path d="M90 ${Y - 4} L110 ${Y - 4} L100 ${Y + 8}Z" fill="#ffa53a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
    switch (kind) {
      case 0: return `<path d="M88 ${Y} Q94 ${Y + 8} 100 ${Y} Q106 ${Y + 8} 112 ${Y}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
      case 1: return `<path d="M90 ${Y} Q100 ${Y + 12} 110 ${Y}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
      case 2: return `<ellipse cx="100" cy="${Y + 3}" rx="5" ry="6" fill="${INK}"/>`;
      default: return `<path d="M89 ${Y} Q100 ${Y + 16} 111 ${Y}Z" fill="#c9343c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M95 ${Y + 6} Q100 ${Y + 12} 105 ${Y + 6}" fill="#ff8a95"/>`;
    }
  }
  function accessory(kind) {
    const s = `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
    switch (kind) {
      case 1: return `<path d="M100 36 C100 24 102 16 106 10" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M106 12 C118 2 132 6 130 16 C122 22 110 20 106 12Z" fill="#7ccf5a" ${s}/>`;
      case 2: return `<g transform="translate(140 66) rotate(18)"><path d="M0 0 L-18 -12 L-18 12Z" fill="#ff6b8a" ${s}/><path d="M0 0 L18 -12 L18 12Z" fill="#ff6b8a" ${s}/><circle r="6" fill="#ff6b8a" ${s}/></g>`;
      case 3: return `<g transform="translate(58 70)">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="7" ry="11" transform="rotate(${a}) translate(0 -10)" fill="#fff" ${s.replace('4', '3')}/>`).join('')}<circle r="6" fill="#ffcf3a" ${s.replace('4', '3')}/></g>`;
      case 4: return `<path d="M146 60 l5 10 11 2 -8 8 2 11 -10 -5 -10 5 2 -11 -8 -8 11 -2Z" fill="#ffd93a" ${s}/>`;
      case 5: return `<path d="M44 150 Q100 172 156 150 L156 162 Q100 184 44 162Z" fill="#5aa9e6" ${s}/><path d="M126 162 L132 190 L146 186 L140 160Z" fill="#5aa9e6" ${s}/>`;
      default: return '';
    }
  }

  function character(dateStr) {
    const r = rng(hash('ilgi-' + dateStr));
    const sp = pick(r, SPECIES);
    let [c, light] = pick(r, COLORS);
    if (sp.id === 'pingouin') { c = '#3d4a66'; light = '#fffdf6'; }
    if (sp.id === 'panda' || sp.id === 'mouton') { c = '#fffdf6'; light = '#ffffff'; }
    if (sp.id === 'champignon') { c = '#fff1dc'; light = '#fffaf0'; }
    const eye = Math.floor(r() * 5), mo = Math.floor(r() * 4), acc = sp.id === 'champignon' ? 0 : Math.floor(r() * 6);
    const name = pick(r, NAMES);
    const panda = sp.id === 'panda' ? `<ellipse cx="74" cy="112" rx="18" ry="14" fill="${INK}" transform="rotate(-25 74 112)"/><ellipse cx="126" cy="112" rx="18" ry="14" fill="${INK}" transform="rotate(25 126 112)"/>` : '';
    const eyeSvg = sp.id === 'panda' ? `<circle cx="78" cy="110" r="5" fill="#fff"/><circle cx="122" cy="110" r="5" fill="#fff"/>` : sp.id === 'grenouille' ? '' : eyes(eye);
    const svg = `<svg viewBox="-10 -12 220 214" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${name}, ${sp.fr}">
      <ellipse cx="100" cy="190" rx="58" ry="8" fill="${INK}" opacity=".12"/>
      ${ears(sp.id, c, r)}
      <path d="${BODY}" fill="${c}" stroke="${INK}" stroke-width="5"/>
      ${top(sp.id, c, light)}
      <ellipse cx="100" cy="154" rx="38" ry="22" fill="${light}" opacity="${sp.id === 'pingouin' ? 0 : .9}"/>
      <ellipse cx="44" cy="140" rx="10" ry="14" fill="${c}" stroke="${INK}" stroke-width="4" transform="rotate(20 44 140)"/>
      <ellipse cx="156" cy="140" rx="10" ry="14" fill="${c}" stroke="${INK}" stroke-width="4" transform="rotate(-20 156 140)"/>
      ${panda}${eyeSvg}
      <ellipse cx="62" cy="128" rx="10" ry="6" fill="#ff7f9a" opacity=".55"/><ellipse cx="138" cy="128" rx="10" ry="6" fill="#ff7f9a" opacity=".55"/>
      ${mouth(mo, sp.id)}
      ${accessory(acc)}
    </svg>`;
    return { svg, name, species: sp };
  }
  window.ilgiCharacter = character;
})();
