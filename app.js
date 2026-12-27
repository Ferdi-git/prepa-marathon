// Écrans et sauvegarde.
{
const $ = (i) => document.getElementById(i), CLE = 'prepa-marathon-1';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vide = () => ({ v: 1, uid: null, mot: '', cacheScore: false, maj: 0, profil: null, fc: 195, ressenti: {}, renfo: {}, gels: [], prep: {}, suppr: [] });
let E = vide(), C = [], ui = { tab: 'jour', sub: {}, sem: null, sel: null, form: null, heure: 2, vol: null, lon: null, regle: false }, base = null, brouillon = null, potes = null, compte = null, dernier = '';
const jour = () => aujourdhui();
const MOIS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const joli = (d, an) => LONGS[rang(d)] + ' ' + versDate(d).getUTCDate() + ' ' + MOIS[versDate(d).getUTCMonth()] + (an ? ' ' + d.slice(0, 4) : '');

/* ---- Sauvegarde : ce téléphone d'abord, puis l'espace privé du compte ---- */
const local = () => { try { localStorage.setItem(CLE, JSON.stringify({ E, C })); } catch (e) {} };
try { const m = JSON.parse(localStorage.getItem(CLE)); if (m && m.E) { E = { ...vide(), ...m.E }; C = m.C || []; } } catch (e) {}
const file = {}; // une écriture à la fois par document
function ecrit(id, donnees) {
  if (!base) return;
  const f = file[id] || (file[id] = { cours: false, suite: undefined });
  f.suite = donnees; if (f.cours) return;
  f.cours = true;
  (async () => {
    while (f.suite !== undefined) { const d = f.suite; f.suite = undefined; try { await (d === null ? base.doc(id).delete() : base.doc(id).set(JSON.parse(JSON.stringify(d)))); } catch (e) { dit('Sauvegarde en ligne impossible pour le moment. Tes données restent sur cet appareil.'); } }
    f.cours = false;
  })();
}
function garde() { E.maj = Date.now(); local(); ecrit('etat', E); dessine(); partage(); }
function gardeCourse(c) { C = C.filter((x) => x.id !== c.id).concat(c).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.t0 || 0) - (a.t0 || 0))); ecrit(c.id, c); }
function fusionne(loin, courses) {
  const suppr = [...new Set([...(E.suppr || []), ...((loin && loin.suppr) || [])])];
  if (loin && loin.maj > E.maj) E = { ...vide(), ...loin }; else if (E.maj && (!loin || loin.maj < E.maj)) { E.suppr = suppr; ecrit('etat', E); }
  E.suppr = suppr;
  const ici = C; C = [];
  courses.forEach((c) => { if (suppr.includes(c.id)) ecrit(c.id, null); else C.push(c); });
  ici.filter((c) => !suppr.includes(c.id) && !C.some((x) => x.id === c.id)).forEach((c) => { C.push(c); ecrit(c.id, c); });
  C.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : (y.t0 || 0) - (x.t0 || 0)));
}
let liaison = false;
async function relie() {
  if (!NUAGE || !NUAGE.id() || liaison) return;
  liaison = true;
  try {
    if (E.uid && E.uid !== NUAGE.id()) { E = vide(); C = []; }
    E.uid = NUAGE.id();
    const [d, b] = await Promise.all([NUAGE.lit(), NUAGE.bande()]);
    const moi = b.find((x) => x.id === E.uid); if (!moi) { compte = { vue: 'code', prenom: '', code: '' }; dessine(); return; }
    base = NUAGE; potes = b; fusionne(d.etat, d.courses); E.uid = NUAGE.id(); compte = null; local();
    if (!E.profil && !brouillon) brouillon = { nom: moi.prenom, but: 'finir', n: 3, jour: 1, longMax: 6, kmSem: 10, objMin: 270 };
    partage(); if (!(document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) dessine();
  } catch (e) { if (!NUAGE.id()) { compte = { vue: 'entre', email: '', mdp: '' }; dessine(); dit('Reconnecte-toi pour continuer.'); } else if (e.code) dit('Le service en ligne ne répond pas. Tes données restent sur cet appareil.'); }
  finally { liaison = false; }
}
// Ce que la bande voit : jamais le pouls, les douleurs ni les réglages.
function monPartage() { const c = C[0]; return { km: Math.round(C.reduce((a, x) => a + x.km, 0) * 10) / 10, sem: Math.round(kmSemaines(C, jour(), 1)[0] * 10) / 10, dern: c ? { km: c.km, date: c.date } : null, score: E.cacheScore ? null : score(E, C, plan(), jour()).total, mot: (E.mot || '').slice(0, 140), course: Object.keys(COURSES).find((k) => COURSES[k] === course()) }; }
async function partage() {
  if (!base || !E.profil) return; const p = monPartage(), t = JSON.stringify(p); if (t === dernier) return; dernier = t;
  try { await NUAGE.partage(p); const m = potes && potes.find((x) => x.id === E.uid); if (m) m.data = p; } catch (e) { dernier = ''; }
}
async function rafraichit() { if (!base) return; try { potes = await NUAGE.bande(); if (ui.tab === 'bande' && !(document.activeElement && document.activeElement.id === 'mot')) dessine(); } catch (e) {} }
let tm; function dit(t) { $('msg').textContent = t; clearTimeout(tm); tm = setTimeout(() => { $('msg').textContent = ''; }, 5000); }

/* ---- Petits morceaux ---- */
const seg = (a, l, v, cls = '') => `<div class="seg ${cls}">${l.map(([k, t]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${String(k) === String(v)}">${t}</button>`).join('')}</div>`;
const COUL = { cool: '#57c79a', long: '#5fd0e0', cotes: '#ff8c42', allure: '#ff8c42', croise: '#b79cf0', course: '#ffb84d' };
const kmT = (s) => (s.type === 'croise' ? s.min + ' min' : nb(s.km) + ' km');
const ICO = { jour: 'M13 3l-1 7h6l-8 11 1-8H5z', plan: 'M3 20l6-10 4 6 3-4 5 8zM16 4v5M16 4l4 1.5-4 1.5', courses: 'M4 18c5 0 3-6 8-6s3-6 8-6M4 18h.01M20 6h.01', progres: 'M4 20V13M10 20V9M16 20V12M21 20V4', bande: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.500a3.500 3.500 0 010 6M18 14.500c2 .8 3.200 2.700 3.500 5.500' };
const TABS = [['jour', 'Aujourd’hui', [['seance', 'Séance'], ['manger', 'Manger'], ['corps', 'Corps']]], ['plan', 'Plan', [['semaine', 'Semaine'], ['prep', 'Préparatifs']]], ['courses', 'Courses', [['analyse', 'Mes courses'], ['zones', 'Zones']]], ['progres', 'Progrès', [['score', 'Score'], ['temps', 'Temps'], ['etsi', 'Et si']]], ['bande', 'La bande', []]];
const plan = () => faitPlan(E.profil), course = () => laCourse(E.profil);
// Tranches des réglages : la plus haute qui ne dépasse pas la valeur réelle.
const LONGUES = [[4, 'Moins de 5 km', 0], [6, '5 à 7 km', 5], [8, '8 à 9 km', 8], [10, '10 à 11 km', 10], [12, '12 à 14 km', 12], [15, '15 à 17 km', 15], [18, '18 à 20 km', 18], [21, '21 km ou plus', 21]];
const VOLUMES = [[5, 'Moins de 10 km', 0], [10, '10 à 14 km', 10], [15, '15 à 19 km', 15], [20, '20 à 29 km', 20], [30, '30 à 39 km', 30], [40, '40 km ou plus', 40]];
const tranche = (l, x) => l.filter((t) => x >= t[2]).pop()[0];
const mesure = () => { const r = reel(C, jour()); return r && { ...r, longMax: tranche(LONGUES, r.long), kmSem: tranche(VOLUMES, r.sem) }; };
// Le relief : une barre par semaine, haute comme sa sortie longue. La dernière est la course.
function relief(P, i, choix) {
  const n = P.W, L = 343 / n, e = n > 30 ? 1.5 : 3, y = (k) => 8 + k / KM * 82;
  return `<svg class="relief" viewBox="0 0 343 92" ${choix ? 'data-relief="1" style="cursor:pointer"' : ''} role="img" aria-label="Tes sorties longues semaine par semaine, jusqu’à ${nb(P.pic)} km, puis la course">${P.semaines.map((s, k) => `<rect x="${(k * L).toFixed(1)}" y="${(92 - y(s.long)).toFixed(1)}" width="${(L - e).toFixed(1)}" height="${y(s.long).toFixed(1)}" rx="${Math.min(3, L / 4).toFixed(1)}" fill="${k === i ? '#ffb84d' : k === n - 1 ? '#e8f1f2' : k < i ? '#5fd0e0' : '#2f6273'}"/>`).join('')}</svg>`;
}
const allure = (s) => duree(s) + ' au km';
const cool = () => { const l = C.filter((c) => ecart(c.date, jour()) < 60); return l.length ? l.reduce((a, c) => a + c.sec, 0) / l.reduce((a, c) => a + c.km, 0) * 1.05 : 405; };
function detail(s, P) {
  const t = (km, p) => 'environ ' + (km * p >= 3600 ? enHeures(km * p / 60) : Math.round(km * p / 60) + ' min'), z = bornes(E.fc), soir = s.soir ? ' Fais-la vers 20 h, à la frontale : ton marathon part à cette heure-là.' : '';
  if (s.type === 'cotes') return { d: t(s.km, cool()), t: `Échauffement, ${s.rep} montées d’une minute, retour cool`, p: 'Monte à un rythme soutenu mais régulier, redescends en marchant. ' + (course().cote || 'Tes jambes deviennent plus solides.') + soir, b: [[2, 0], ...Array.from({ length: s.rep }, () => [0.35, 1]), [1.4, 0]] };
  if (s.type === 'allure') { const c = Math.max(3, s.km - 3); return { d: t(1, 3 * cool() + c * P.allure), t: `2 km cool, ${nb(c)} km à ${duree(P.allure)}, 1 km cool`, p: 'Tu apprends l’allure de ton objectif. Elle doit te paraître tenable.' + soir, b: [[2, 0], [c, 1], [1, 0]] }; }
  if (s.type === 'croise') return { d: '45 min', t: 'Vélo ou natation, en douceur', p: 'Le cœur travaille, les jambes se reposent des chocs.', b: [[1, 0]] };
  if (s.type === 'long') return { d: t(s.km, cool()), t: 'Tout en zone 2', p: `Reste sous ${z[2]} battements, ou à un rythme où tu peux discuter. ${s.km >= 14 ? 'Emporte un ou deux gels pour entraîner ton ventre.' : 'De l’eau suffit.'}`, b: [[1, 0]] };
  if (s.type === 'course') return { d: course().heure ? 'départ ' + course().heure : 'le jour J', t: course().nuit ? 'C’est le grand soir' : 'C’est le grand jour', p: 'Pars doucement, garde des forces pour la fin, et profite.', b: [[1, 1]] };
  return { d: t(s.km, cool()), t: 'En douceur', p: 'Tu dois pouvoir discuter tout du long. C’est ce qui construit ton endurance.' + soir, b: [[1, 0]] };
}
function carteSeance(s, P, allege) {
  const x = allege ? { ...s, type: 'cool', km: Math.max(3, Math.round(s.km * 0.6)) } : s, d = detail(x, P);
  return `<div class="carte"><div class="ligne"><span style="font-size:42px;line-height:1;font-weight:900">${kmT(x)}</span><b style="font-size:15px;text-align:right">${esc(d.d)}</b></div>
  <div aria-hidden="true" style="display:flex;gap:4px;align-items:flex-end">${d.b.map(([f, h]) => `<div style="flex:${f};height:${h ? 44 : 20}px;border-radius:5px;background:${h ? '#ff8c42' : COUL[x.type] === '#ff8c42' ? '#57c79a' : COUL[x.type]}"></div>`).join('')}</div>
  <h2>${esc(allege ? 'On allège' : x.titre)}</h2><p style="font-size:15px">${allege ? 'Tu es fatigué, donc on raccourcit et on reste en douceur. Pas besoin de rattraper.' : `<b>${esc(d.t)}.</b> ${esc(d.p)}`}</p></div>`;
}

/* ---- Écrans ---- */
function reglages() {
  const p = brouillon || (brouillon = { nom: '', but: 'finir', n: 3, jour: 1, longMax: 6, kmSem: 10, objMin: 270, ...(E.profil || {}) });
  const essai = faitPlan({ ...p, debut: jour() }), X = laCourse(p), M = mesure(), pareil = M && M.longMax === p.longMax && M.kmSem === p.kmSem;
  return `<h1>${E.profil ? 'Change ton plan' : 'Réglons ton plan'}</h1>
  <label class="champ">Ton prénom<input id="r-nom" data-r="nom" maxlength="30" autocomplete="given-name" value="${esc(p.nom)}"></label>
  <div class="pile"><b>Mon marathon</b><div role="group" aria-label="Mon marathon" class="choix">${Object.entries(COURSES).filter(([, c]) => ecart(jour(), c.date) >= 28).map(([k, c]) => { const e = faitPlan({ ...p, course: k, debut: jour() }); return `<button data-a="r-course" data-v="${k}" aria-pressed="${c === X}"><span><b>${c.nom}</b><span>${c.sur ? joli(c.date) : 'vers le ' + joli(c.date).replace(/^\S+ /, '')}</span></span><span class="fin"><b>${e.W} semaines</b><span>sortie max ${nb(e.pic)} km</span></span></button>`; }).join('')}</div>${X.sur ? '' : '<p class="petit">La date 2027 n’est pas encore publiée. Le plan se cale sur la date probable.</p>'}</div>
  <div class="pile"><b>Mon but</b>${seg('r-but', [['finir', 'Finir'], ['temps', 'Un temps'], ['menager', 'Ménager']], p.but)}<p class="petit">${{ finir: 'Tout se court en douceur, avec quelques côtes. Idéal pour un premier marathon.', temps: 'Une séance par semaine plus soutenue, le reste en douceur.', menager: 'Une course remplacée par du vélo ou de la natation.' }[p.but]}</p></div>
  ${p.but === 'temps' ? `<label class="champ">Temps visé<select id="r-obj" data-r="objMin">${[210, 225, 240, 255, 270, 285, 300].map((m) => `<option value="${m}" ${m == p.objMin ? 'selected' : ''}>${enHeures(m)}, soit ${allure(m * 60 / KM)}</option>`).join('')}</select></label>` : ''}
  <div class="pile"><b>Séances par semaine</b>${seg('r-n', [[3, '3'], [4, '4'], [5, '5']], p.n)}</div>
  <div class="pile"><b>Jour de la sortie longue</b>${seg('r-jour', [[0, 'Samedi'], [1, 'Dimanche']], p.jour)}</div>
  <div class="pile"><h2>Où tu en es</h2><p class="petit">${M ? `Tes courses du mois : ${nb(M.long)} km au plus long, ${nb(M.sem)} km par semaine.` : 'Réponds avec ce que tu cours en ce moment, pas avec ton record.'}</p>${M && !pareil ? '<button class="gros second" data-a="r-mesure">Utiliser mes courses</button>' : ''}</div>
  <label class="champ">Ta plus longue course ce dernier mois<select id="r-long" data-r="longMax">${LONGUES.map(([v, t]) => `<option value="${v}" ${v == p.longMax ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <label class="champ">Kilomètres par semaine en ce moment<select id="r-km" data-r="kmSem">${VOLUMES.map(([v, t]) => `<option value="${v}" ${v == p.kmSem ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="carte ${essai.pic < 24 ? 'ambre' : ''}"><h2>${essai.W} semaines, jusqu’à une sortie de ${nb(essai.pic)} km</h2><p style="font-size:15px">${essai.pic < 24 ? 'C’est court pour un marathon : en gardant la limite de +10 % par sortie, tu n’as pas le temps de monter plus haut. Choisis une course plus tardive, ou prévois de marcher par moments le jour J.' : 'La sortie longue monte de 10 % au maximum, avec une semaine légère toutes les quatre semaines, et trois semaines pour arriver frais.'}</p></div>
  <button class="gros" data-a="r-ok">${E.profil ? 'Enregistrer' : 'Créer mon plan'}</button>${E.profil ? '<button class="lien" data-a="r-non">Annuler</button>' : '<p class="petit">Une douleur, un souci de santé ou une longue pause ? Vois un médecin avant de commencer.</p>'}`;
}
function seance() {
  const P = plan(), d = jour(), tout = P.semaines.flatMap((s) => s.seances), s = tout.find((x) => x.date === d), suite = tout.find((x) => x.date > d), X = course(), reste = ecart(d, X.date), f = E.ressenti[d] ?? 0, fait = C.find((c) => c.date === d);
  if (reste < 0) return `<h1>Le marathon est passé. Bravo !</h1><p>Repose-toi au moins une semaine avant de recourir.</p><button class="gros" data-a="regle">Choisir le prochain</button>`;
  const i = P.semaines.findIndex((x) => d >= x.lundi && d <= plus(x.lundi, 6)), but = { finir: 'But : finir', temps: 'But : ' + enHeures(E.profil.objMin), menager: 'But : finir en forme' }[E.profil.but];
  let c;
  if (f === 2) c = `<div class="carte ambre"><h2>Pas de course pour l’instant</h2><p style="font-size:15px">Regarde où tu en es, le feu tricolore te dit quoi faire.</p><button class="gros" style="background:#2a1900;color:#fff" data-a="sub" data-v="corps">Voir le feu tricolore</button></div>`;
  else if (fait) c = `<div class="carte turq"><h2>C’est fait : ${nb(fait.km)} km</h2><p style="font-size:15px">Beau travail. Mange dans l’heure, puis repos.</p><button class="gros" style="background:var(--nuit);color:#fff" data-a="voir" data-v="${esc(fait.id)}">Voir l’analyse</button></div>`;
  else if (s) c = carteSeance(s, P, f === 1 && s.type !== 'course');
  else c = `<div class="carte"><h2>${i < 0 ? 'Le plan démarre ' + joli(P.debut) : 'Repos aujourd’hui'}</h2><p style="font-size:15px">${i < 0 ? 'D’ici là, cours comme d’habitude.' : 'Le repos fait partie du plan : c’est là que tu progresses.'}</p></div>`;
  const M = mesure(), recale = M && ecart(E.profil.debut, d) < 21 && (M.longMax !== E.profil.longMax || M.kmSem !== E.profil.kmSem) && f !== 2;
  const pic = recale && faitPlan({ ...E.profil, longMax: M.longMax, kmSem: M.kmSem, debut: d }).pic;
  return `<div><div class="ligne" style="align-items:flex-end"><div class="jj">J-${reste}</div><div style="text-align:right;font-size:15px"><button class="lien" data-a="regle" style="text-align:right;line-height:1.2" aria-label="${X.nom}, changer de course ou de plan">${X.nom}</button><br>${i < 0 ? 'Départ lundi' : `Semaine ${i + 1} sur ${P.W}`}<br>${but}</div></div>${relief(P, Math.max(0, i))}</div>
  ${c}${!s && suite && f !== 2 ? `<div class="pile"><h2>Prochaine séance, ${joli(suite.date)}</h2>${carteSeance(suite, P)}</div>` : ''}<div class="pile"><h2>Comment tu te sens ?</h2>${seg('forme', [[0, 'En forme'], [1, 'Fatigué'], [2, 'J’ai mal']], f)}</div>
  ${recale ? `<div class="carte"><h2>Ton plan peut coller à tes courses</h2><p style="font-size:15px">Ce mois-ci : ${nb(M.long)} km au plus long, ${nb(M.sem)} km par semaine. En partant de là, ta sortie la plus longue irait jusqu’à ${nb(pic)} km, au lieu de ${nb(P.pic)}.</p><button class="gros second" data-a="recale">Recaler mon plan</button></div>` : ''}
`;
}
const REPAS = [['7 h', [['La veille', 'Un bon dîner', 'Pâtes ou riz, une protéine, des légumes.'], ['6 h 15', 'Très léger', 'Une demi-banane et un verre d’eau.'], ['7 h', 0], ['8 h 30', 'Vrai petit-déjeuner', 'Pain, œufs, fruit.']]], ['12 h 30', [['8 h', 'Petit-déjeuner complet', 'Flocons d’avoine, fruit, yaourt.'], ['10 h 30', 'Un en-cas facile', 'Une banane.'], ['12 h 30', 0], ['13 h 45', 'Déjeuner', 'Riz, poulet ou tofu, légumes.']]], ['19 h', [['12 h 30', 'Un vrai déjeuner', 'Pâtes, riz ou semoule, légumes, œufs.'], ['17 h', 'Un en-cas facile', 'Une banane et du pain-confiture.'], ['19 h', 0], ['20 h 30', 'Tu recharges', 'Riz, saumon, légumes.']]]];
function manger() {
  const n = E.gels.length, g = [25, 25, 30, 35, 40, 45][Math.min(n, 5)], min = Math.round(25 / g * 60 / 5) * 5;
  return `<h1>Quoi manger, selon ton heure</h1>${seg('heure', REPAS.map((x, i) => [i, x[0]]), ui.heure)}<div class="pile">${REPAS[ui.heure][1].map(([h, t, s]) => `<div class="carte ${t ? '' : 'turq'}" style="flex-direction:row;gap:12px;padding:12px 14px"><b style="width:66px;flex:none;font-size:15px">${h}</b><div><b>${t || 'Tu cours'}</b><div style="font-size:14px;line-height:1.35">${s || 'Moins d’une heure : de l’eau suffit. Plus longtemps : emporte à boire et de quoi manger.'}</div></div></div>`).join('')}</div>
  <div class="carte"><h2>Entraîner ton ventre</h2><div class="ligne"><div><span style="font-size:40px;line-height:1;font-weight:900;color:var(--ambre)">${g} g</span><div class="petit">de glucides par heure, à ta prochaine sortie longue</div></div><div style="text-align:right;flex:none"><b style="font-size:24px">45 g</b><div class="petit">le jour J</div></div></div>
  <div role="img" aria-label="${n} essais sur 6" style="display:flex;gap:5px">${[0, 1, 2, 3, 4, 5].map((i) => `<div style="flex:1;height:10px;border-radius:5px;background:${i < n ? 'var(--ambre)' : '#2a5665'}"></div>`).join('')}</div>
  <p style="font-size:15px">Un gel de 25 g toutes les ${min >= 60 ? 'heures' : min + ' min'}, avec quelques gorgées d’eau. Commence quand tes sorties dépassent 1 h 15.</p>
  <button class="gros second" data-a="gel">J’ai testé pendant ma sortie</button>${n ? '<button class="lien" data-a="gel-non">Annuler le dernier essai</button>' : ''}</div>`;
}
const RENFO = [['Mollets sur une marche', '3 × 12'], ['Planche', '3 × 30 s'], ['Fentes', '2 × 10 par jambe'], ['Équilibre', '1 min par pied']];
function corps() {
  const r = E.renfo[jour()] || [];
  return `<h1>Une douleur ? Le feu décide.</h1><div class="pile">${[['#57c79a', 'Ça gêne, puis ça passe', 'Tu cours cool et tu surveilles demain.'], ['#ffd166', 'Ça reste pendant la course', 'Tu arrêtes. Deux jours sans courir.'], ['#ff6b78', 'Tu boites, ou ça dure', 'Stop. Tu vas voir un médecin ou un kiné.']].map(([c, t, s]) => `<div class="carte" style="flex-direction:row;gap:14px;align-items:center;padding:14px"><span style="width:30px;height:30px;border-radius:50%;background:${c};flex:none"></span><div><b>${t}</b><div style="font-size:14px">${s}</div></div></div>`).join('')}</div>
  <p class="petit">Douleur dans la poitrine, malaise ou essoufflement anormal : arrête-toi et appelle le 15 ou le 112.</p>
  <div class="carte"><h2>Renfo du soir, 8 minutes</h2><div>${RENFO.map(([t, s], i) => `<label class="case"><input type="checkbox" id="renfo${i}" data-c="renfo" data-v="${i}" ${r.includes(i) ? 'checked' : ''}><b style="flex:1">${t}</b><span style="font-size:14px">${s}</span></label>`).join('')}</div></div>`;
}
function semaine() {
  const P = plan(), d = jour(), ici = P.semaines.findIndex((x) => d <= plus(x.lundi, 6)), i = Math.max(0, Math.min(P.W - 1, ui.sem ?? Math.max(0, ici))), s = P.semaines[i];
  const fait = C.filter((c) => c.date >= s.lundi && c.date <= plus(s.lundi, 6)), kmf = fait.reduce((a, c) => a + c.km, 0);
  return `<div class="ligne" style="align-items:center"><button class="gros second" style="width:52px;padding:0${i ? '' : ';opacity:.35'}" data-a="sem" data-v="${i - 1}" aria-label="Semaine précédente" ${i ? '' : 'disabled'}>‹</button><div style="text-align:center"><h1 style="font-size:24px">Semaine ${i + 1} sur ${P.W}</h1><div class="petit">du ${versDate(s.lundi).getUTCDate()} ${MOIS[versDate(s.lundi).getUTCMonth()]} au ${versDate(plus(s.lundi, 6)).getUTCDate()} ${MOIS[versDate(plus(s.lundi, 6)).getUTCMonth()]}</div></div><button class="gros second" style="width:52px;padding:0${i < P.W - 1 ? '' : ';opacity:.35'}" data-a="sem" data-v="${i + 1}" aria-label="Semaine suivante" ${i < P.W - 1 ? '' : 'disabled'}>›</button></div>
  ${relief(P, i, true)}
  <div class="carte"><div class="ligne"><h2>${s.phase}</h2><b>${s.km} km${i === P.W - 1 ? ' + 42,2' : ''}</b></div><div>${JOURS.map((j, k) => {
    const dt = plus(s.lundi, k), x = s.seances.find((y) => y.date === dt), c = fait.find((y) => y.date === dt), auj = dt === d;
    return `<div style="display:flex;align-items:center;gap:10px;min-height:46px;font-size:16px;${auj ? 'background:var(--creux);margin:0 -8px;padding:0 8px;border-radius:10px;' : ''}${x || c ? '' : 'color:var(--doux)'}"><b style="width:36px;font-size:15px">${j}</b><span class="point" style="background:${x ? COUL[x.type] : c ? '#57c79a' : '#3a6675'}"></span><span style="flex:1;line-height:1.2;${x ? 'font-weight:700' : ''}">${x ? esc(x.titre) + (x.soir ? '<br><span class="petit" style="font-weight:500">le soir, à la frontale</span>' : '') : c ? 'Course en plus' : 'Repos'}</span><b style="white-space:nowrap;font-size:15px">${c ? `<span style="color:var(--turq)">${nb(c.km)} km fait</span>` : x ? kmT(x) : ''}</b></div>`;
  }).join('')}</div><p class="petit">${kmf ? nb(kmf) + ' km courus cette semaine. ' : ''}La sortie longue ne dépasse jamais de plus de 10 % la plus longue du mois.</p></div>
  <div class="carte"><div class="ligne"><div><h2>Mes réglages</h2><p class="petit">${course().nom}. ${{ finir: 'Finir', temps: 'Un temps, ' + enHeures(E.profil.objMin), menager: 'Ménager mes jambes' }[E.profil.but]}, ${E.profil.n} séances, longue le ${E.profil.jour ? 'dimanche' : 'samedi'}</p></div></div><button class="gros second" data-a="regle">Changer de course ou de plan</button></div>`;
}
const cleP = (k) => { const x = E.profil && E.profil.course; return !x || x === 'annecy' ? k : x + '-' + k; };
function listePrep() {
  const X = course(), n = X === COURSES.annecy;
  return [['dossard', 'Prendre ton dossard', X.sur ? 'Regarde le prix du jour et les places restantes.' : 'Les inscriptions 2027 ne sont pas encore ouvertes. Surveille le site.', X.lien, 'Voir la course'], ['age', 'Vérifier l’âge minimum', X.age], ['pps', 'Faire ton PPS', 'Obligatoire, ou une licence FFA en cours.', 'https://pps.athle.fr', 'Faire le PPS'],
    ...(n ? [['lampe', 'Acheter une lampe frontale', 'Obligatoire. Le téléphone ne compte pas.'], ['reflet', 'Prévoir un gilet ou brassard réfléchissant', 'Fortement conseillé par l’organisation.']] : []),
    ...(X === COURSES.medoc || X === COURSES.beaujolais ? [['costume', 'Trouver ton déguisement', 'Teste-le sur une sortie longue : il ne doit ni gratter ni tenir trop chaud.']] : []),
    ...(X === COURSES.nice ? [['train', 'Prévoir le retour vers Nice', 'Le train entre Nice et Cannes est gratuit ce jour-là avec ton dossard.']] : []),
    ...(X === COURSES.lyon ? [] : [['lit', 'Réserver où dormir', n ? 'Arrivée entre 22 h 30 et 1 h 45 du matin.' : 'Réserve tôt, avec annulation gratuite si possible.']]),
    ['chaussures', 'Choisir tes chaussures de course', 'À porter plusieurs semaines avant.'], ['tenue', n ? 'Tester la tenue complète, de nuit' : 'Tester la tenue complète', n ? 'Short, chaussettes, ceinture, lampe.' : 'Short, chaussettes, ceinture, sur une sortie longue.'], ['id', 'Préparer ta pièce d’identité', n ? 'Dossards à retirer le 15 mai, de 16 h à 19 h, à Doussard.' : 'Pour retirer ton dossard. Vérifie les horaires sur le site.']];
}
function prep() {
  const X = course(), L = listePrep(), n = L.filter((x) => E.prep[cleP(x[0])]).length;
  return `<h1>${ecart(jour(), X.date)} jours pour tout préparer</h1><div class="carte"><div class="ligne"><h2>Ta liste</h2><b>${n} sur ${L.length}</b></div><div>${L.map(([k, t, s, u, l]) => `<div style="padding:6px 0"><label class="case"><input type="checkbox" id="p-${k}" data-c="prep" data-v="${cleP(k)}" ${E.prep[cleP(k)] ? 'checked' : ''}><span><b>${t}</b><span class="petit">${s}</span></span></label>${u ? `<a href="${u}" target="_blank" rel="noopener" style="display:inline-block;margin-left:36px;line-height:44px">${l}</a>` : ''}</div>`).join('')}</div></div>
  <div class="carte"><h2>${X.nom}</h2><p style="font-size:15px"><b>${X.sur ? joli(X.date, 1).replace(/^./, (l) => l.toUpperCase()) : 'Date probable : ' + joli(X.date, 1)}${X.heure ? ', départ à ' + X.heure : ''}.</b> ${X.texte}</p>${X.ravitos ? `<p style="font-size:15px"><b>Ravitos :</b> km ${X.ravitos.join(', km ')}.</p><p style="font-size:15px"><b>Temps maximum :</b> ${X.barrieres.map(([k, t]) => t + ' au km ' + k).join(', ')}.</p>` : `<p style="font-size:15px"><b>Temps maximum :</b> ${X.max}.</p>`}<p class="petit">Infos relevées fin décembre 2026. Vérifie sur le site avant de payer.</p></div>`;
}
const AJOUT = (court) => `<div class="${court ? 'duo' : 'pile'}"><label class="gros" style="display:flex;align-items:center;justify-content:center;cursor:pointer;font-weight:700">${court ? 'Importer' : 'Importer mes courses'}<input id="fichiers" type="file" multiple accept=".gpx,.tcx,.fit,.gz,.zip,application/zip,application/gpx+xml,application/octet-stream" style="position:absolute;opacity:0;width:1px;height:1px"></label><button class="gros second" data-a="saisie">${court ? 'Noter à la main' : 'Noter une course à la main'}</button></div>`;
function saisie() {
  const f = ui.form;
  return `<h1>Noter une course</h1><label class="champ">Date<input id="f-date" data-f="date" type="date" max="${jour()}" value="${esc(f.date)}"></label><label class="champ">Distance, en km<input id="f-km" data-f="km" inputmode="decimal" placeholder="8,2" value="${esc(f.km)}"></label><label class="champ">Durée, en minutes ou h:min:s<input id="f-dur" data-f="dur" placeholder="48 ou 1:12:30" value="${esc(f.dur)}"></label><label class="champ">Pouls moyen, si tu l’as<input id="f-fc" data-f="fc" inputmode="numeric" placeholder="148" value="${esc(f.fc)}"></label><button class="gros" data-a="f-ok">Enregistrer</button><button class="lien" data-a="f-non">Annuler</button>`;
}
function courbe(c) {
  const s = c.s || [], b = bornes(E.fc); if (s.length < 5) return '';
  const lo = Math.min(...s.map((x) => x[1])) - 8, hi = Math.max(...s.map((x) => x[1])) + 8, T = s[s.length - 1][0], y = (v) => 180 - (v - lo) / (hi - lo) * 180, cl = (v) => Math.max(0, Math.min(180, v));
  return `<svg viewBox="0 0 354 180" role="img" aria-label="Pouls pendant la course, de ${lo + 8} à ${hi - 8} battements" style="border-radius:12px">${ZONES.map((z, i) => { const h = cl(y(i === 4 ? 999 : b[i + 1])), l = cl(y(i === 0 ? 0 : b[i])); return `<rect x="0" y="${h}" width="354" height="${Math.max(0, l - h)}" fill="${z[2]}" opacity=".32"/>`; }).join('')}<polyline points="${s.map((x) => (x[0] / T * 354).toFixed(1) + ',' + y(x[1]).toFixed(1)).join(' ')}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
}
function verdict(c, P) {
  const s = P.semaines.flatMap((x) => x.seances).find((x) => x.date === c.date), dur = s && (s.type === 'cotes' || s.type === 'allure'), z = tempsZones(c, E.fc), T = z.reduce((a, x) => a + x, 0), fort = T ? (z[2] + z[3] + z[4]) / T : c.fcm ? (c.fcm >= bornes(E.fc)[2] ? 1 : 0) : null, B = bond(c, C), zz = bornes(E.fc);
  const suite = P.semaines.flatMap((x) => x.seances).find((x) => x.date > jour() && x.type === 'long');
  let t, k;
  if (fort === null) { t = 'Course enregistrée'; k = 'Sans pouls, fie-toi à ta voix : si tu pouvais faire des phrases, c’était la bonne allure.'; }
  else if (dur) { t = fort > 0.3 ? 'Séance soutenue, bien faite' : 'Séance soutenue, plutôt douce'; k = 'Garde la prochaine sortie vraiment cool, pour récupérer.'; }
  else if (fort > 0.4) { t = 'Trop vite pour une sortie cool'; k = `La prochaine fois, reste sous ${zz[2]} battements, même si ça te paraît lent. Marche dans les montées si besoin.`; }
  else { t = 'Bien dosé'; k = 'Tu es resté en douceur, c’est ce qui construit ton endurance.'; }
  if (suite && !dur && fort !== null) k += ` Ta sortie longue du ${joli(suite.date)} fera ${nb(suite.km)} km.`;
  return { t, k, B };
}
function courses() {
  if (ui.form) return saisie();
  if (!C.length) return `<h1>Ajoute ta première course</h1><p>L’appli l’analyse et la compte dans ton plan.</p>${AJOUT()}${aide(true)}`;
  const c = C.find((x) => x.id === ui.sel) || C[0], v = verdict(c, plan()), z = tempsZones(c, E.fc), T = z.reduce((a, x) => a + x, 0), mx = Math.max(...z);
  return `${AJOUT(true)}<div><div style="font-size:15px">${joli(c.date)}</div><h1 style="margin-top:4px">${v.t}</h1></div>
  <div style="display:grid;grid-template-columns:repeat(${c.fcm || c.cad ? 4 : 3},minmax(0,1fr));gap:8px">${[[nb(c.km), 'km'], [duree(c.sec), 'durée'], [duree(c.sec / c.km), 'au km'], ...(c.fcm ? [[c.fcm, 'pouls moyen']] : c.cad ? [[c.cad, 'pas/min']] : [])].map(([a, b]) => `<div><div style="font-size:20px;font-weight:800;letter-spacing:-.02em">${a}</div><div style="font-size:13px" class="petit">${b}</div></div>`).join('')}</div>
  <div class="carte turq"><h2>Le conseil du coach</h2><p style="font-size:15px">${esc(v.k)}</p></div>
  ${courbe(c)}${T ? `<div class="pile">${z.map((s, i) => (s < 15 ? '' : `<div style="display:flex;align-items:center;gap:10px;font-size:15px"><div style="width:104px;flex:none"><b style="color:${ZONES[i][2]}">Z${i + 1}</b> ${ZONES[i][0]}</div><div style="flex:1"><div style="width:${s / mx * 100}%;height:14px;border-radius:3px;background:${ZONES[i][2]}"></div></div><b style="width:56px;text-align:right">${Math.max(1, Math.round(s / 60))} min</b></div>`)).join('')}</div>` : ''}
  ${v.B ? `<div class="carte ambre"><h2>Attention, gros bond</h2><p style="font-size:15px">${v.B.pc} % de plus que ta plus longue course du mois (${nb(v.B.max)} km). Le risque de blessure monte au-delà de 10 %. Récupère bien avant la prochaine.</p></div>` : ''}
  ${(c.tours || []).length > 1 ? `<details class="carte"><summary style="font-weight:800;min-height:28px;cursor:pointer">Kilomètre par kilomètre</summary><div class="pile" style="margin-top:10px">${c.tours.map((s, i) => `<div style="display:flex;gap:10px;align-items:center;font-size:15px"><b style="width:28px">${i + 1}</b><div style="flex:1"><div style="height:12px;border-radius:3px;background:var(--turq);width:${Math.min(...c.tours) / s * 100}%"></div></div><span style="width:52px;text-align:right">${duree(s)}</span></div>`).join('')}</div></details>` : ''}
  <div class="pile"><h2>Toutes mes courses (${C.length})</h2>${C.slice(0, ui.tout ? 999 : 8).map((x) => `<button data-a="voir" data-v="${esc(x.id)}" aria-pressed="${x === c}" style="display:flex;justify-content:space-between;align-items:center;min-height:52px;padding:0 14px;border-radius:12px;text-align:left;font-weight:600;background:${x === c ? 'var(--creux)' : 'var(--carte)'}"><span>${joli(x.date)}</span><span>${nb(x.km)} km, ${duree(x.sec / x.km)}</span></button>`).join('')}${C.length > 8 && !ui.tout ? '<button class="lien" data-a="tout">Tout afficher</button>' : ''}</div>
  ${ui.efface === c.id ? `<div class="carte ambre"><b>Supprimer la course de ${nb(c.km)} km du ${joli(c.date)} ?</b><div class="seg"><button data-a="efface-oui" data-v="${esc(c.id)}" style="background:#2a1900;color:#fff">Supprimer</button><button data-a="efface-non" style="background:#fff3dc;color:#2a1900">Garder</button></div></div>` : `<button class="lien" data-a="efface" data-v="${esc(c.id)}">Supprimer cette course</button>`}${aide(false)}`;
}
const aide = (o) => `<details class="carte" ${o ? 'open' : ''}><summary style="font-weight:800;min-height:28px;cursor:pointer">Où trouver mes fichiers ?</summary><div class="pile" style="margin-top:10px;font-size:15px"><p><b>Strava, tout d’un coup :</b> sur le site strava.com, Paramètres, Mon compte, « Télécharger votre compte ». Tu reçois un zip par e-mail : importe-le tel quel, l’appli prend les 4 derniers mois.</p><p><b>Strava, une course :</b> sur le site, ouvre l’activité, menu « … », puis « Exporter l’original » ou « Exporter GPX ».</p><p><b>Garmin :</b> sur connect.garmin.com, ouvre l’activité, roue dentée, « Exporter l’original ».</p><p><b>Apple Watch :</b> envoie tes courses vers Strava, puis exporte-les depuis Strava.</p></div></details>`;
function zones() {
  const b = bornes(E.fc);
  return `<h1>Tes cinq zones de pouls</h1><div class="carte"><label for="fc" class="ligne" style="font-weight:700"><span>Ton pouls maximum</span><span id="fcv" style="font-size:30px;font-weight:900">${E.fc}</span></label><input id="fc" type="range" min="165" max="215" value="${E.fc}"><p class="petit">Ta montre l’affiche dans tes réglages de pouls. Sinon, prends le plus haut chiffre vu en fin de côte à fond.${C.some((c) => c.fcx > E.fc) ? ` <b style="color:var(--ambre)">Une de tes courses est montée à ${Math.max(...C.map((c) => c.fcx || 0))} : augmente-le.</b>` : ''}</p></div>
  <div class="pile" style="gap:6px">${ZONES.map((z, i) => `<div style="background:${z[2]};color:var(--nuit);border-radius:12px;padding:10px 14px;display:flex;gap:12px;align-items:center"><span style="font-size:24px;font-weight:900;width:20px">${i + 1}</span><span style="flex:1"><b>${z[0]}</b><span style="display:block;font-size:14px;line-height:1.3">${z[1]}</span></span><b style="white-space:nowrap;font-size:15px" data-z="${i}">${b[i]} à ${b[i + 1]}</b></div>`).join('')}</div><p style="font-size:15px"><b>Pas de montre ?</b> Parle en courant. Tu fais des phrases, c’est vert. Trois mots, c’est orange.</p>`;
}
function pscore() {
  const s = score(E, C, plan(), jour()), l = s.lignes.filter((x) => x[1] !== null).sort((a, b) => a[1] - b[1])[0], T = 2 * Math.PI * 100;
  const mot = { 'Sortie longue': 'Allonge ta sortie du week-end, en suivant le plan.', Volume: 'Ajoute des kilomètres faciles, petit à petit.', 'Régularité': 'Fais tes séances, même raccourcies.', 'Recharge en course': 'Teste un gel à ta prochaine sortie de plus d’1 h 15.' }[l[0]];
  return `<div style="display:flex;align-items:center;gap:18px"><svg viewBox="0 0 230 230" role="img" aria-label="Prêt à ${s.total} %" style="width:150px;flex:none"><circle cx="115" cy="115" r="100" fill="none" stroke="#1d4351" stroke-width="18"/>${s.total ? `<circle cx="115" cy="115" r="100" fill="none" stroke="#5fd0e0" stroke-width="18" stroke-linecap="round" stroke-dasharray="${T * s.total / 100} ${T}" transform="rotate(-90 115 115)"/>` : ''}<text x="115" y="134" text-anchor="middle" font-size="56" font-weight="800" fill="#e8f1f2">${s.total} %</text></svg><h1 style="font-size:24px">${s.total < 25 ? 'C’est le début, et c’est normal' : s.total < 60 ? 'Tu construis ta base' : s.total < 85 ? 'Tu t’en rapproches vraiment' : 'Tu es prêt'}</h1></div>
  ${s.lignes.map(([t, p, d]) => `<div style="display:flex;flex-direction:column;gap:6px"><div class="ligne"><b>${t}</b><b>${p === null ? '…' : p + ' %'}</b></div><div style="height:9px;border-radius:5px;background:var(--creux)"><div style="height:9px;border-radius:5px;width:${p || 0}%;background:${p < 50 ? 'var(--ambre)' : 'var(--turq)'}"></div></div><div class="petit">${d}</div></div>`).join('')}
  <div class="carte ambre"><p style="font-size:15px"><b>Le plus rentable :</b> ${mot}</p></div><p class="petit">Le score est la moyenne de ces lignes. C’est un repère, pas un feu vert médical.</p>`;
}
function temps() {
  const e = estime(C, jour()), obj = E.profil.but === 'temps' ? E.profil.objMin : null;
  if (!e) { const l = C.filter((c) => ecart(c.date, jour()) < 56); return `<h1>Ton temps estimé arrive bientôt</h1><p>Il me faut au moins 6 courses sur 3 semaines. Tu en as ${l.length}.</p><button class="gros" data-a="aller" data-v="courses">Ajouter des courses</button>`; }
  const pts = []; for (let i = 10; i >= 0; i--) { const d = plus(jour(), -7 * i), x = estime(C, d); if (x) pts.push([d, x.min]); }
  const vals = pts.map((x) => x[1]).concat(obj || []), lo = Math.min(...vals) - 6, hi = Math.max(...vals) + 6, X = (i) => 14 + i * (pts.length > 1 ? 300 / (pts.length - 1) : 0), Y = (v) => 24 + (hi - v) / (hi - lo) * 150;
  return `<div><div style="font-size:15px">Si le marathon était cette semaine</div><h1 style="font-size:clamp(56px,18vw,76px);line-height:1;font-weight:900;letter-spacing:-.025em;margin:4px 0 8px">${enHeures(e.min)}</h1><p style="font-size:15px">Plutôt entre ${enHeures(e.min - 15)} et ${enHeures(e.min + 15)}.${obj ? (e.min > obj ? ` Encore ${Math.round(e.min - obj)} min pour ton objectif.` : ' Ton objectif est à portée.') : ''}</p></div>
  ${pts.length > 1 ? `<svg viewBox="0 0 354 206" role="img" aria-label="Temps estimé au fil des semaines">${obj ? `<line x1="14" x2="340" y1="${Y(obj)}" y2="${Y(obj)}" stroke="#ffb84d" stroke-width="2" stroke-dasharray="6 6"/><text x="340" y="${e.min > obj ? Y(obj) + 18 : Y(obj) - 8}" text-anchor="end" font-size="14" fill="#ffb84d">Objectif ${enHeures(obj)}</text>` : ''}<polyline points="${pts.map((p, i) => X(i) + ',' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="#5fd0e0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(pts.length - 1)}" cy="${Y(e.min)}" r="7" fill="#5fd0e0"/><text x="14" y="${Y(pts[0][1]) - 12}" font-size="14" fill="#e8f1f2">${enHeures(pts[0][1])}</text><text x="14" y="202" font-size="13" fill="#b3cdd4">${versDate(pts[0][0]).getUTCDate()} ${MOIS[versDate(pts[0][0]).getUTCMonth()]}</text><text x="${X(pts.length - 1)}" y="202" text-anchor="middle" font-size="13" fill="#b3cdd4">auj.</text></svg>` : ''}
  <div class="carte"><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><b style="font-size:26px">${duree(e.min * 60 / KM)}</b><div class="petit">allure estimée au km</div></div><div><b style="font-size:26px">${nb(e.K)} km</b><div class="petit">par semaine, sur 8 semaines</div></div></div></div>
  <p class="petit">Calculé avec tes kilomètres et ton allure des 8 dernières semaines, d’après une étude sur 126 coureurs loisir, tous des hommes. ${course().nuit ? 'La côte de Talloires et la nuit ne sont pas comptées.' : 'La chaleur et les côtes ne sont pas comptées.'}</p>`;
}
function etsi() {
  const DV = [6.33, 0, -14.09], DL = [13.44, 6.4, 0], e = estime(C, jour()), K = e ? e.K : kmSemaines(C, jour(), 4).reduce((a, x) => a + x, 0) / 4, lm = C.reduce((m, c) => (ecart(c.date, jour()) < 56 ? Math.max(m, c.km) : m), 0);
  const cv = K < 40 ? 0 : K <= 65 ? 1 : 2, cl = lm < 25 ? 0 : lm < 30 ? 1 : 2, v = ui.vol ?? cv, l = ui.lon ?? cl, d = DV[v] + DL[l] - DV[cv] - DL[cl], r = Math.round(d);
  return `<h1>Et si je courais plus ?</h1><div class="pile"><b>Kilomètres par semaine</b>${seg('vol', [[0, 'Moins de 40'], [1, '40 à 65'], [2, 'Plus de 65']], v)}</div><div class="pile"><b>Ma plus longue sortie, en km</b>${seg('lon', [[0, 'Moins de 25'], [1, '25 à 30'], [2, '30 à 35']], l)}</div>
  <div class="carte turq"><b>${e ? 'Temps estimé' : 'Par rapport à aujourd’hui'}</b><div style="font-size:clamp(48px,16vw,64px);line-height:1;font-weight:900;letter-spacing:-.025em">${e ? enHeures(e.min + d) : r === 0 ? 'Pareil' : (r > 0 ? '+' : '−') + Math.abs(r) + ' min'}</div><b>${r === 0 ? 'C’est ta situation actuelle' : r < 0 ? 'Environ ' + -r + ' min gagnées' : 'Environ ' + r + ' min perdues'}</b></div>
  <p class="petit">Écarts moyens relevés chez 441 inscrits au marathon de Rotterdam en 2017. Une tendance, pas une promesse. Monte toujours petit à petit.</p>`;
}
const TEINTES = ['#5fd0e0', '#ff8c42', '#57c79a', '#ffd166', '#b79cf0', '#8fb8de', '#ff6b78', '#e8f1f2'];
const quand = (d) => { const n = ecart(d, jour()); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 7 ? joli(d).split(' ')[0] : 'il y a ' + n + ' jours'; };
function bande() {
  const l = potes ? potes.map((p, i) => ({ ...p, c: TEINTES[i % 8], d: p.id === E.uid ? monPartage() : p.data || null })) : [{ id: E.uid, prenom: E.profil.nom || 'Toi', c: TEINTES[0], d: monPartage() }];
  const km = l.reduce((a, p) => a + (p.d ? Number(p.d.km) || 0 : 0), 0), m = km / KM, but = Math.max(20, Math.ceil((m + 1) / 10) * 10), mx = Math.max(1, ...l.map((p) => (p.d ? Number(p.d.km) || 0 : 0)));
  const rond = (p, t) => `<span aria-hidden="true" style="width:${t}px;height:${t}px;border-radius:50%;flex:none;background:${p.c};color:var(--nuit);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${t * 0.42}px">${esc((p.prenom || '?')[0].toUpperCase())}</span>`;
  return `<h1>${m >= 1 ? Math.floor(m) + ' marathon' + (m >= 2 ? 's' : '') + (l.length > 1 ? ' à ' + l.length : '') : 'Votre premier marathon commun approche'}</h1>
  <div role="img" aria-label="${nb(m)} marathons sur ${but}" style="display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:7px">${Array.from({ length: Math.min(but, 100) }, (_, i) => `<div style="aspect-ratio:1;border-radius:50%;background:${i < Math.floor(m) ? 'var(--turq)' : i < m ? '#2f7482' : 'var(--creux)'}"></div>`).join('')}</div><p>${nb(km)} km ensemble. Un rond, c’est un marathon.</p>
  <div class="carte">${l.map((p) => `<div style="display:flex;align-items:center;gap:10px">${rond(p, 32)}<b style="width:72px;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.prenom)}</b><div style="flex:1;height:12px;border-radius:6px;background:var(--creux)"><div style="width:${(p.d ? Number(p.d.km) || 0 : 0) / mx * 100}%;height:12px;border-radius:6px;background:${p.c}"></div></div><b style="min-width:74px;text-align:right;font-size:15px;white-space:nowrap">${nb(p.d ? Number(p.d.km) || 0 : 0)} km</b></div>`).join('')}</div>
  <div class="pile" style="gap:14px"><h2>Les nouvelles</h2>${l.map((p) => { const d = p.d, k = d && d.dern && /^\d{4}-\d\d-\d\d$/.test(d.dern.date) ? `a couru ${nb(Number(d.dern.km) || 0)} km ${quand(d.dern.date)}` : 'n’a pas encore de course'; return `<div style="display:flex;gap:12px">${rond(p, 42)}<div><div><b>${esc(p.prenom)}</b> ${k}</div>${d && d.mot ? `<div style="font-size:15px;overflow-wrap:anywhere">« ${esc(d.mot)} »</div>` : ''}<div class="petit">${d ? nb(Number(d.sem) || 0) + ' km cette semaine' + (typeof d.score === 'number' ? ', prêt à ' + d.score + ' %' : '') : ''}${d && Object.hasOwn(COURSES, d.course) ? '<br>Vise ' + COURSES[d.course].nom : ''}</div></div></div>`; }).join('')}</div>
  <div class="carte"><h2>Ce que les autres voient de toi</h2><p style="font-size:15px">Ton prénom, ton marathon, tes kilomètres, ta dernière course et ton mot. Jamais ton pouls, tes douleurs ni tes réglages.</p><label class="champ">Ton mot du moment<input id="mot" maxlength="140" placeholder="Vent de face, mais ça passe" value="${esc(E.mot)}"></label><label class="case"><input type="checkbox" id="montre" ${E.cacheScore ? '' : 'checked'}><b>Montrer aussi mon score</b></label></div>
  ${NUAGE ? `<details class="carte" ${ui.moncompte ? 'open' : ''}><summary style="font-weight:800;min-height:28px;cursor:pointer">Mon compte</summary><div class="pile" style="margin-top:10px"><button class="gros second" data-a="sort">Me déconnecter</button>${ui.vide ? '<div class="carte ambre"><b>Effacer toutes tes courses et tes réglages, partout ?</b><p style="font-size:15px">C’est définitif.</p><div class="seg"><button data-a="vide-oui" style="background:#2a1900;color:#fff">Tout effacer</button><button data-a="vide-non" style="background:#fff3dc;color:#2a1900">Garder</button></div></div>' : '<button class="lien" data-a="vide">Effacer mes données</button>'}</div></details>` : ''}`;
}
/* ---- Compte ---- */
const ERR = { code: 'Ce code de groupe n’est pas le bon.', complet: 'Le groupe est complet.', champs: 'Vérifie les champs. Le mot de passe doit faire au moins 8 caractères.', existe: 'Cet e-mail a déjà un compte. Connecte-toi.', invalid_credentials: 'E-mail ou mot de passe incorrect.' };
function ecranCompte() {
  const c = compte, i = (k, t, x) => `<label class="champ">${t}<input id="k-${k}" data-k="${k}" value="${esc(c[k] || '')}" ${x}></label>`, mdp = i('mdp', 'Mot de passe', `type="password" autocomplete="${c.vue === 'cree' ? 'new-password' : 'current-password'}"`), em = i('email', 'E-mail', 'type="email" autocomplete="email" inputmode="email" autocapitalize="none"'), pr = i('prenom', 'Ton prénom', 'autocomplete="given-name" maxlength="30"'), co = i('code', 'Code du groupe', 'autocapitalize="characters" autocomplete="off" placeholder="Ferdi te l’envoie"');
  const P = faitPlan({ but: 'finir', n: 3, jour: 1, longMax: 6, kmSem: 10, objMin: 270, course: 'lyon', debut: '2027-05-10' });
  return `<div aria-hidden="true" style="padding-top:12px">${relief(P, 7)}</div><h1 style="font-size:34px">${c.vue === 'code' ? 'Rejoins la bande' : 'De ta première sortie au marathon'}</h1>
  ${c.vue === 'code' ? `<p>Ton compte existe. Il manque juste le code du groupe.</p>` : seg('vue', [['entre', 'Me connecter'], ['cree', 'Créer mon compte']], c.vue)}
  <form id="compte" style="display:flex;flex-direction:column;gap:16px">${c.vue === 'entre' ? em + mdp : c.vue === 'cree' ? pr + em + mdp + co + '<p class="petit">L’e-mail sert seulement à te connecter. Tes courses et ton pouls ne sont visibles que par toi dans l’appli.</p>' : pr + co}<button class="gros" ${c.cours ? 'disabled' : ''}>${c.cours ? 'Un instant…' : c.vue === 'entre' ? 'Me connecter' : c.vue === 'cree' ? 'Créer mon compte' : 'Rejoindre'}</button></form>${c.vue === 'code' ? '<button class="lien" data-a="sort">Me déconnecter</button>' : ''}`;
}
async function valide() {
  const c = compte; if (c.cours) return; c.cours = true; dessine();
  try {
    if (c.vue === 'cree') await NUAGE.inscrit({ email: c.email || '', mdp: c.mdp || '', prenom: c.prenom || '', code: c.code || '' });
    if (c.vue !== 'code') await NUAGE.entre(c.email || '', c.mdp || ''); else if (!(await NUAGE.rejoint(c.code || '', c.prenom || ''))) throw new Error('code');
    c.mdp = ''; $('msg').textContent = ''; c.cours = false; await relie();
  } catch (e) { c.cours = false; if (e.message === 'existe') c.vue = 'entre'; dessine(); dit(ERR[e.message] || (e.code ? 'Ça n’a pas marché. Réessaie dans un instant.' : 'Pas de connexion internet.')); }
}

/* ---- Affichage et actions ---- */
const VUES = { seance, manger, corps, semaine, prep, analyse: courses, zones, score: pscore, temps, etsi };
let avant = '';
function dessine() {
  if (compte) { const f = document.activeElement && document.activeElement.id; $('app').innerHTML = ecranCompte(); $('nav').innerHTML = ''; if (f && $(f)) $(f).focus(); avant = 'compte'; return; }
  const cfg = !E.profil || ui.regle, T = TABS.find((x) => x[0] === ui.tab), s = ui.sub[ui.tab] || (T[2][0] || [''])[0], act = document.activeElement && document.activeElement.id;
  $('app').innerHTML = cfg ? reglages() : (T[2].length ? seg('sub', T[2], s, 'sous') : '') + (T[0] === 'bande' ? bande() : VUES[s]());
  $('nav').innerHTML = cfg ? '' : '<div>' + TABS.map(([k, t]) => `<button data-a="tab" data-v="${k}" ${k === ui.tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${t}</button>`).join('') + '</div>';
  const ici = cfg ? 'r' : ui.tab + s + !!ui.form + ui.sel; if (ici !== avant) { scrollTo(0, 0); avant = ici; } else if (act && $(act)) $(act).focus();
}
const oublie = () => { E = vide(); C = []; base = potes = brouillon = null; dernier = ''; ui.tab = 'jour'; ui.vide = ui.moncompte = ui.regle = false; try { localStorage.removeItem(CLE); } catch (e) {} compte = { vue: 'entre', email: '', mdp: '' }; dessine(); };
const secs = (t) => { t = String(t).trim().replace(',', '.'); if (/^\d+(\.\d+)?$/.test(t)) return Number(t) * 60; const p = t.split(/[:h]/).map((x) => Number(x || 0)); if (p.some(isNaN) || p.length > 3) return NaN; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : /h/.test(t) ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1]; };
const A = {
  tab: (v) => { $('msg').textContent = ''; ui.tab = v; ui.form = null; }, sub: (v) => { $('msg').textContent = ''; ui.sub[ui.tab] = v; ui.form = null; }, aller: (v) => { ui.tab = v; ui.sub[v] = null; },
  forme: (v) => { E.ressenti[jour()] = +v; garde(); }, heure: (v) => { ui.heure = +v; }, sem: (v) => { ui.sem = +v; }, regle: () => { ui.regle = true; brouillon = null; },
  gel: () => { E.gels.push(jour()); garde(); dit('Essai noté. On augmente doucement.'); }, 'gel-non': () => { E.gels.pop(); garde(); },
  'r-course': (v) => { brouillon.course = v; }, 'r-mesure': () => { const m = mesure(); brouillon.longMax = m.longMax; brouillon.kmSem = m.kmSem; }, recale: () => { const m = mesure(); E.profil = { ...E.profil, longMax: m.longMax, kmSem: m.kmSem, debut: jour() }; ui.sem = null; garde(); dit('Plan recalé sur tes courses.'); },
  'r-but': (v) => { brouillon.but = v; }, 'r-n': (v) => { brouillon.n = +v; }, 'r-jour': (v) => { brouillon.jour = +v; }, 'r-non': () => { ui.regle = false; brouillon = null; },
  'r-ok': () => { const b = brouillon, p = E.profil, memes = p && laCourse(p) === laCourse(b) && ['but', 'n', 'jour', 'longMax', 'kmSem', 'objMin'].every((k) => String(p[k]) === String(b[k])); E.profil = { ...b, nom: b.nom.trim(), debut: memes ? p.debut : jour() }; brouillon = null; ui.regle = false; ui.sem = null; garde(); },
  saisie: () => { ui.form = { date: jour(), km: '', dur: '', fc: '' }; }, 'f-non': () => { ui.form = null; },
  'f-ok': () => {
    const f = ui.form, km = Number(String(f.km).replace(',', '.')), s = secs(f.dur), fc = f.fc ? Number(f.fc) : null;
    if (!f.date || f.date > jour()) return dit('Choisis une date passée ou aujourd’hui.');
    if (!(km > 0.3 && km < 120)) return dit('Vérifie la distance, par exemple 8,2.');
    if (!(s / km > 150 && s / km < 1200)) return dit('Vérifie la durée : elle ne colle pas avec la distance.');
    if (fc !== null && !(fc > 60 && fc < 225)) return dit('Vérifie le pouls moyen.');
    const c = { id: 'c' + Date.now(), date: f.date, t0: null, km: Math.round(km * 100) / 100, sec: Math.round(s), h: [], s: [], fcm: fc, fcx: null, cad: null, tours: [], src: 'main' }; ui.form = null; ui.sel = c.id; gardeCourse(c); garde(); dit('Course ajoutée.');
  },
  voir: (v) => { ui.tab = 'courses'; ui.sub.courses = 'analyse'; ui.sel = v; ui.efface = null; }, tout: () => { ui.tout = true; }, efface: (v) => { ui.efface = v; }, 'efface-non': () => { ui.efface = null; },
  'efface-oui': (v) => { C = C.filter((c) => c.id !== v); E.suppr.push(v); ecrit(v, null); ui.sel = ui.efface = null; garde(); dit('Course supprimée.'); },
  vol: (v) => { ui.vol = +v; }, lon: (v) => { ui.lon = +v; },
  vue: (v) => { compte.vue = v; }, vide: () => { ui.vide = ui.moncompte = true; }, 'vide-non': () => { ui.vide = false; },
  sort: async () => { if (!navigator.onLine) return dit('Attends d’avoir internet, pour ne rien perdre.'); await NUAGE.sort(); oublie(); }, 'vide-oui': async () => { try { await NUAGE.efface(); } catch (e) { return dit('Impossible sans connexion. Réessaie.'); } await NUAGE.sort(); oublie(); dit('Tout est effacé.'); }
};
document.addEventListener('click', (e) => { const g = e.target.closest('[data-relief]'); if (g) { const q = g.getBoundingClientRect(), W = plan().W; ui.sem = Math.max(0, Math.min(W - 1, Math.floor((e.clientX - q.left) / q.width * W))); return dessine(); } const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; A[b.dataset.a](b.dataset.v); dessine(); if (b.dataset.a === 'tab' && b.dataset.v === 'bande') rafraichit(); });
document.addEventListener('submit', (e) => { e.preventDefault(); valide(); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.r === 'nom') brouillon.nom = t.value; if (t.dataset.f) ui.form[t.dataset.f] = t.value; if (t.dataset.k) compte[t.dataset.k] = t.value;
  if (t.id === 'fc') { E.fc = +t.value; $('fcv').textContent = E.fc; const b = bornes(E.fc); document.querySelectorAll('[data-z]').forEach((x) => { x.textContent = b[+x.dataset.z] + ' à ' + b[+x.dataset.z + 1]; }); }
});
document.addEventListener('change', async (e) => {
  const t = e.target, d = jour();
  if (t.dataset.r && t.dataset.r !== 'nom') { brouillon[t.dataset.r] = Number(t.value); dessine(); }
  if (t.id === 'fc') garde(); if (t.id === 'mot') { E.mot = t.value.trim(); garde(); dit('Partagé avec la bande.'); } if (t.id === 'montre') { E.cacheScore = !t.checked; garde(); }
  if (t.dataset.c === 'prep') { E.prep[t.dataset.v] = t.checked; garde(); }
  if (t.dataset.c === 'renfo') { const s = new Set(E.renfo[d] || []); t.checked ? s.add(+t.dataset.v) : s.delete(+t.dataset.v); E.renfo[d] = [...s]; garde(); }
  if (t.id === 'fichiers' && t.files.length) {
    dit('Lecture en cours…');
    const { ok, rates } = await litFichiers([...t.files], (i, n) => { if (n > 5) dit(`Lecture ${i + 1} sur ${n}…`); });
    const neuves = ok.filter((c) => !C.some((x) => x.id === c.id || (x.date === c.date && Math.abs(x.km - c.km) < Math.max(0.15, c.km * 0.02) && Math.abs(x.sec - c.sec) < 240)));
    neuves.forEach((c) => { E.suppr = E.suppr.filter((x) => x !== c.id); gardeCourse(c); });
    if (neuves.length) { ui.sel = neuves.reduce((a, c) => (c.date > a.date ? c : a)).id; garde(); } else dessine();
    dit([neuves.length ? `${neuves.length} course${neuves.length > 1 ? 's ajoutées' : ' ajoutée'}.` : '', ok.length > neuves.length ? `${ok.length - neuves.length} déjà là.` : '', rates.length ? `${rates[0][0].split('/').pop()} : ${rates[0][1]}` : '', !ok.length && !rates.length ? 'Aucune course à pied des 4 derniers mois dans ce fichier.' : ''].filter(Boolean).join(' '));
  }
});
addEventListener('online', relie); document.addEventListener('visibilitychange', () => { if (!document.hidden) { dessineSiLibre(); relie(); } });
function dessineSiLibre() { if (!compte && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) dessine(); }
if (NUAGE && !NUAGE.id()) compte = { vue: E.uid ? 'entre' : 'cree', email: '', mdp: '' };
dessine(); relie();
}
