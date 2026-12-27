// Moteur : dates, plan d'entraînement, zones, score, temps estimé. Aucun affichage ici.
const KM = 42.195;
// sur : la date est officielle. Sinon c'est une date probable, calée sur les éditions passées.
const COURSES = {
  annecy: { nom: 'Clair de Lune', lieu: 'Lac d’Annecy', date: '2027-05-15', sur: true, heure: '20 h', nuit: true, max: '5 h 40', age: '20 ans dans l’année de la course.', lien: 'https://www.marathon-du-clair-de-lune.com/inscriptions/',
    texte: 'Départ de la mairie de Doussard. Le tour du lac de nuit, avec une côte de 1,7 km à 6,9 % au km 10, à Talloires.', cote: 'C’est pour la côte de Talloires, au km 10.',
    ravitos: ['6,2', '11,4', '15,5', '20,4', '26,7', '32,2', '38', '42,2'], barrieres: [['20,4', '2 h 50'], ['31,9', '4 h 20'], ['36,7', '5 h 00'], ['42,2', '5 h 40']] },
  medoc: { nom: 'Médoc', lieu: 'Pauillac, près de Bordeaux', date: '2027-09-04', sur: true, heure: '9 h 30', max: '6 h 30', age: '20 ans le jour de la course : il faut être né avant le 4 septembre 2007.', lien: 'https://www.marathondumedoc.com/en/official-rules', texte: 'Déguisé, entre les châteaux, avec des dégustations. Il peut faire chaud : habitue-toi à courir par temps chaud.' },
  lyon: { nom: 'Run in Lyon', lieu: 'Lyon', date: '2027-10-03', sur: true, max: '5 h 30 (édition passée)', age: 'Né en 2007 ou avant.', lien: 'https://www.runinlyon.com/', texte: 'À domicile, avec l’arrivée place Bellecour. Le tarif à 85 € s’arrête le 11 janvier 2027.' },
  nice: { nom: 'Nice-Cannes', lieu: 'Côte d’Azur', date: '2027-11-07', sur: true, max: '6 h (en 2026)', age: 'Né en 2008 ou avant.', lien: 'https://www.marathon06.com/', texte: 'De Nice à Cannes, le long de la mer. L’édition 2026 était complète dès la mi-avril : ne tarde pas.' },
  beaujolais: { nom: 'Beaujolais', lieu: 'De Fleurie à Villefranche', date: '2027-11-20', sur: false, max: '7 h 30 (en 2026)', age: 'Né en 2007 ou avant pour l’édition 2026. À vérifier pour 2027.', lien: 'https://www.timeto.com/en/event/marathon-international-du-beaujolais', texte: 'Déguisé, dans les vignes et les caves. Un bus t’emmène au départ.' },
  rochelle: { nom: 'La Rochelle', lieu: 'Charente-Maritime', date: '2027-11-28', sur: false, max: '5 h 30 (édition passée)', age: 'Né en 2007 ou avant pour l’édition 2026. À vérifier pour 2027.', lien: 'https://www.finishers.com/fr/e/la-rochelle-marathon', texte: 'Deux boucles plates en bord de mer. L’édition 2026 était complète dès la mi-avril.' }
};
const laCourse = (p) => COURSES[p && p.course] || COURSES.annecy;
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const ZONES = [
  ['Tout doux', 'Échauffement, récupération', '#8fb8de'], ['Cool', 'Tu peux discuter. Ta base.', '#57c79a'],
  ['Moyen', 'Tu parles moins. À doser.', '#ffd166'], ['Dur', 'Séances courtes et prévues', '#ff8c42'], ['À fond', 'Rarement', '#ff6b78']];

const versDate = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); };
const versTexte = (d) => d.toISOString().slice(0, 10);
const plus = (s, n) => { const d = versDate(s); d.setUTCDate(d.getUTCDate() + n); return versTexte(d); };
const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);
const rang = (s) => (versDate(s).getUTCDay() + 6) % 7; // lundi = 0
const lundi = (s) => plus(s, -rang(s));
const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// Arrondi vers le bas : au demi-kilomètre à partir de 18 km, sinon au dixième, pour ne jamais dépasser +10 %.
const arrondi = (x) => (x >= 18 ? Math.floor(x * 2 + 1e-6) / 2 : Math.floor(x * 10 + 1e-6) / 10);

// Première semaine : celle du réglage, ou la suivante si on est déjà jeudi ou plus tard.
const debutPlan = (p) => (rang(p.debut) >= 3 ? plus(lundi(p.debut), 7) : lundi(p.debut));

function faitPlan(p) {
  const X = laCourse(p), S = debutPlan(p), fin = lundi(X.date), W = ecart(S, fin) / 7 + 1, haut = W - 3;
  const but = p.but, pic = Math.max({ finir: 28, temps: 30, menager: 26 }[but], 0);
  const L0 = Math.min(pic, Math.max(5, p.longMax || 5));
  const coupe = (i) => i > 2 && i < haut && (haut - i) % 4 === 3;
  let k = -1; for (let i = 1; i <= haut; i++) if (!coupe(i)) k++;
  const f = k > 0 ? Math.min(1.1, Math.pow(pic / L0, 1 / k)) : 1;
  const V0 = Math.max(p.kmSem || 0, L0 * 1.7), Vp = Math.max(V0, { 3: 45, 4: 52, 5: 60 }[p.n]);
  const g = k > 0 ? Math.min(1.1, Math.pow(Vp / V0, 1 / k)) : 1;
  const allure = p.objMin * 60 / KM, semaines = [];
  let l = L0, v = V0, rangB = 0, max = L0;
  for (let i = 1; i <= W; i++) {
    const lun = plus(S, (i - 1) * 7), j = {};
    let phase, long, vol;
    if (i === W) phase = 'Semaine de course';
    else if (i > haut) { phase = 'On lève le pied'; const r = i === haut + 1 ? 0.65 : 0.45; long = Math.round(max * r); vol = v * r; }
    else if (coupe(i)) { phase = 'Semaine légère'; long = Math.round(l * 0.7); vol = v * 0.75; }
    else { if (rangB++) { l *= f; v *= g; } phase = i === haut ? 'Semaine la plus haute' : 'On construit'; long = Math.max(max, arrondi(Math.min(l, max * 1.1))); max = long; vol = v; }
    const pose = (r, o) => { j[r] = { date: plus(lun, r), ...o }; };
    if (i === W) {
      pose(1, { type: 'cool', km: 5, titre: 'Petit footing cool' });
      pose(3, { type: 'cool', km: 3, titre: 'Réveil des jambes' });
      j[rang(X.date)] = { date: X.date, type: 'course', km: KM, titre: X.nom };
    } else {
      const rl = p.jour ? 6 : 5, autres = p.n - 1 - (but === 'menager' ? 1 : 0);
      const reste = Math.max(vol - long, 3 * autres), part = (x) => Math.max(3, Math.min(14, Math.round(Math.min(reste * x, Math.max(4, long * 0.9)))));
      const calme = i <= 2 || phase === 'Semaine légère' || i === W - 1;
      const kq = part(but === 'menager' && autres === 1 ? 1 : 1.1 / autres), ka = part(0.95 / autres);
      if (but === 'menager') pose(1, { type: 'croise', km: 0, min: 45, titre: 'Vélo ou natation' });
      else pose(1, { type: 'cool', km: ka, titre: 'Footing cool' });
      const soir = !!X.nuit && i >= W - 8 && i % 2 === 0;
      if (!calme && i % 2 === 0) pose(3, { type: 'cotes', km: Math.max(5, kq), rep: Math.min(8, 3 + Math.ceil(i / 4)), titre: 'Côtes courtes', soir });
      else if (!calme && but === 'temps' && kq >= 6) pose(3, { type: 'allure', km: kq, titre: 'Allure marathon', soir });
      else pose(3, { type: 'cool', km: kq, titre: 'Footing cool', soir });
      pose(rl, { type: 'long', km: long, titre: 'Sortie longue' });
      if (p.n >= 4) pose(p.jour ? 5 : 6, { type: 'cool', km: ka, titre: 'Petit footing cool' });
      if (p.n >= 5) pose(2, { type: 'cool', km: ka, titre: 'Petit footing cool' });
    }
    const seances = Object.keys(j).map(Number).sort((a, b) => a - b).map((r) => j[r]);
    semaines.push({ i, lundi: lun, phase, seances, long: i === W ? KM : long, km: Math.round(seances.reduce((s, x) => s + (x.type === 'course' ? 0 : x.km), 0)) });
  }
  return { debut: S, W, pic: max, voulu: pic, allure, semaines };
}

const bornes = (fc) => [50, 60, 70, 80, 90, 100].map((x) => Math.round(fc * x / 100));
function tempsZones(c, fc) {
  const b = bornes(fc), z = [0, 0, 0, 0, 0];
  (c.h || []).forEach(([bpm, s]) => { let k = 0; for (let i = 1; i < 5; i++) if (bpm >= b[i]) k = i; z[k] += s; });
  return z;
}
const duree = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const enHeures = (m) => { m = Math.round(m); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const nb = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

// Temps marathon : équation de Tanda et Knechtle (2013), 126 coureurs loisir. La part liée au physique est fixée à 3 min.
function estime(courses, jour) {
  const l = courses.filter((c) => c.date <= jour && ecart(c.date, jour) < 56);
  if (l.length < 6) return null;
  const premier = l.reduce((a, c) => (c.date < a ? c.date : a), jour), jours = ecart(premier, jour) + 1;
  if (jours < 21) return null;
  const km = l.reduce((s, c) => s + c.km, 0), P = l.reduce((s, c) => s + c.sec, 0) / km, K = km / (jours / 7);
  return { min: 11.03 + 98.46 * Math.exp(-0.0053 * K) + 0.387 * P + 3.2, K, P };
}
// Ce que montrent les courses importées : la plus longue en 30 jours et la moyenne par semaine sur 4 semaines.
function reel(courses, jour) {
  const l = courses.filter((c) => c.date <= jour && ecart(c.date, jour) < 30); if (l.length < 3) return null;
  return { long: Math.max(...l.map((c) => c.km)), sem: l.filter((c) => ecart(c.date, jour) < 28).reduce((s, c) => s + c.km, 0) / 4 };
}
function kmSemaines(courses, jour, n) {
  const L = lundi(jour), r = [];
  for (let i = n - 1; i >= 0; i--) { const a = plus(L, -7 * i), b = plus(a, 6); r.push(courses.filter((c) => c.date >= a && c.date <= b).reduce((s, c) => s + c.km, 0)); }
  return r;
}
function score(etat, courses, plan, jour) {
  const lg = courses.filter((c) => c.date <= jour && ecart(c.date, jour) < 42).reduce((m, c) => Math.max(m, c.km), 0);
  const v = courses.filter((c) => c.date <= jour && ecart(c.date, jour) < 28).reduce((s, c) => s + c.km, 0) / 4;
  let prevu = 0, fait = 0;
  plan.semaines.forEach((s) => {
    const p = s.seances.filter((x) => x.date < jour && x.km > 0 && x.type !== 'course').length; if (!p) return;
    prevu += p; fait += Math.min(p, courses.filter((c) => c.date >= s.lundi && c.date <= plus(s.lundi, 6)).length);
  });
  const gels = (etat.gels || []).length, pc = (x) => Math.min(100, Math.round(x * 100));
  const l = [
    ['Sortie longue', pc(lg / plan.pic), nb(lg) + ' km ces 6 dernières semaines, ' + nb(plan.pic) + ' prévus au plus haut'],
    ['Volume', pc(v / 40), nb(v) + ' km par semaine sur un mois, repère : 40'],
    ['Régularité', prevu ? pc(fait / prevu) : null, prevu ? fait + ' séances faites sur ' + prevu + ' prévues' : 'Se remplit dès ta première séance prévue'],
    ['Recharge en course', pc(gels / 6), gels + ' essai' + (gels > 1 ? 's' : '') + ' de gels sur 6']];
  const ok = l.filter((x) => x[1] !== null);
  return { total: Math.round(ok.reduce((s, x) => s + x[1], 0) / ok.length), lignes: l };
}
// Alerte : plus de 10 % au-dessus de la plus longue course des 30 jours d'avant.
function bond(c, courses) {
  const av = courses.filter((x) => x.id !== c.id && x.date < c.date && ecart(x.date, c.date) <= 30);
  if (!av.length) return null;
  const m = Math.max(...av.map((x) => x.km));
  return c.km > m * 1.1 ? { max: m, pc: Math.round((c.km / m - 1) * 100) } : null;
}
if (typeof module !== 'undefined') module.exports = { COURSES, KM, laCourse, reel, faitPlan, debutPlan, bornes, tempsZones, estime, score, bond, plus, ecart, rang, lundi, kmSemaines, enHeures, duree, nb };
