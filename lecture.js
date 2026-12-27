// Lecture des fichiers de course : GPX, TCX, FIT, et leurs versions .gz ou .zip (Garmin, archive Strava).
const LIMITE_JOURS = 120;
async function gonfle(blob, format) { return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream(format))).arrayBuffer()); }
async function litZip(f) {
  const fin = Math.min(f.size, 66000), q = new DataView(await f.slice(f.size - fin).arrayBuffer());
  let e = -1; for (let i = q.byteLength - 22; i >= 0; i--) if (q.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Ce fichier zip est abîmé.');
  const n = q.getUint16(e + 10, true), d = new DataView(await f.slice(q.getUint32(e + 16, true), q.getUint32(e + 16, true) + q.getUint32(e + 12, true)).arrayBuffer()), r = [];
  let o = 0;
  for (let i = 0; i < n && o + 46 <= d.byteLength; i++) {
    const m = d.getUint16(o + 10, true), taille = d.getUint32(o + 20, true), ln = d.getUint16(o + 28, true), lx = d.getUint16(o + 30, true), lc = d.getUint16(o + 32, true), pos = d.getUint32(o + 42, true);
    const nom = new TextDecoder().decode(new Uint8Array(d.buffer, o + 46, ln));
    if (/\.(gpx|tcx|fit)(\.gz)?$/i.test(nom)) r.push({ nom, lit: async () => {
      const t = new DataView(await f.slice(pos, pos + 30).arrayBuffer()), a = pos + 30 + t.getUint16(26, true) + t.getUint16(28, true), b = f.slice(a, a + taille);
      return m === 8 ? gonfle(b, 'deflate-raw') : new Uint8Array(await b.arrayBuffer());
    } });
    o += 46 + ln + lx + lc;
  }
  return r;
}
function litFit(u) {
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength), h = d.getUint8(0), fin = Math.min(h + d.getUint32(4, true), u.byteLength), defs = {}, pts = [], EPO = 631065600;
  if (String.fromCharCode(...u.slice(8, 12)) !== '.FIT') throw new Error('Ce fichier FIT est illisible.');
  let o = h, sport = null, der = 0;
  const val = (p, t, le) => {
    if (t === 1) { const v = d.getUint8(p); return v === 255 ? null : v; }
    if (t === 2) { const v = d.getUint16(p, le); return v === 65535 ? null : v; }
    if (t === 4) { const v = d.getUint32(p, le); return v === 4294967295 ? null : v; }
    return null;
  };
  while (o < fin) {
    const t = d.getUint8(o++), comp = t & 128, loc = comp ? (t >> 5) & 3 : t & 15;
    if (!comp && t & 64) {
      const le = d.getUint8(o + 1) === 0, num = d.getUint16(o + 2, le), nf = d.getUint8(o + 4), champs = []; o += 5;
      for (let i = 0; i < nf; i++, o += 3) champs.push([d.getUint8(o), d.getUint8(o + 1)]);
      let dev = 0; if (t & 32) { const nd = d.getUint8(o++); for (let i = 0; i < nd; i++, o += 3) dev += d.getUint8(o + 1); }
      defs[loc] = { le, num, champs, dev }; continue;
    }
    const f = defs[loc]; if (!f) throw new Error('Ce fichier FIT est illisible.');
    const v = {}; for (const [n, s] of f.champs) { v[n] = val(o, s, f.le); if (f.num === 20 && (n === 0 || n === 1) && s === 4) v[n] = d.getInt32(o, f.le); o += s; } o += f.dev;
    if (v[253]) der = v[253]; else if (comp) { const x = t & 31; der = der - (der & 31) + x + (x < (der & 31) ? 32 : 0); }
    if (f.num === 20) { const c = 180 / 2147483648, pos = v[0] != null && v[0] !== 2147483647 && v[1] !== 2147483647; pts.push({ t: (der + EPO) * 1000, dist: v[5] != null ? v[5] / 100 : null, hr: v[3], cad: v[4], lat: pos ? v[0] * c : null, lon: pos ? v[1] * c : null }); }
    if (f.num === 18 && v[5] != null) sport = v[5];
  }
  if (sport !== null && sport !== 1) throw new Error('Ce n’est pas une course à pied.');
  return pts;
}
function litXml(txt) {
  const x = new DOMParser().parseFromString(txt.trim(), 'application/xml'), tous = (e, n) => e.getElementsByTagNameNS('*', n), un = (e, n) => { const r = tous(e, n)[0]; return r ? r.textContent.trim() : null; }, num = (v) => (v == null || v === '' || isNaN(v) ? null : Number(v));
  if (tous(x, 'parsererror').length) throw new Error('Ce fichier est abîmé.');
  const act = tous(x, 'Activity')[0], s = act ? act.getAttribute('Sport') : un(tous(x, 'trk')[0] || x, 'type');
  if (s && /bik|cycl|ride|swim|vélo|hik|walk/i.test(s)) throw new Error('Ce n’est pas une course à pied.');
  if (act) return [...tous(x, 'Trackpoint')].map((p) => { const h = tous(p, 'HeartRateBpm')[0]; return { t: Date.parse(un(p, 'Time')), dist: num(un(p, 'DistanceMeters')), hr: h ? num(un(h, 'Value')) : null, cad: num(un(p, 'RunCadence') ?? un(p, 'Cadence')), lat: num(un(p, 'LatitudeDegrees')), lon: num(un(p, 'LongitudeDegrees')) }; });
  return [...tous(x, 'trkpt')].map((p) => ({ t: Date.parse(un(p, 'time')), dist: null, hr: num(un(p, 'hr')), cad: num(un(p, 'cad')), lat: num(p.getAttribute('lat')), lon: num(p.getAttribute('lon')) }));
}
const metres = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lon - a.lon) * r / 2); return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)); };
function resume(pts, src) {
  pts = pts.filter((p) => p.t && !isNaN(p.t)).sort((a, b) => a.t - b.t);
  if (pts.length < 10) throw new Error('Pas de tracé ni d’horaires dans ce fichier.');
  const aDist = pts.some((p) => p.dist > 0), h = {}, serie = [], km = [];
  let sec = 0, dist = 0, cs = 0, cn = 0, av = pts[0], dernierKm = 0;
  for (const p of pts) {
    if (p === av) continue;
    const dt = (p.t - av.t) / 1000; let m = 0;
    if (aDist) { if (p.dist != null) { m = Math.max(0, p.dist - dist); } } else if (p.lat != null && av.lat != null) m = metres(av, p);
    if (dt > 0 && !(dt > 10 && m / dt < 0.5)) {
      sec += dt;
      if (p.hr > 30 && dt < 30) h[p.hr] = (h[p.hr] || 0) + dt;
      if (p.cad > 0 && dt < 30) { cs += p.cad * dt; cn += dt; }
    }
    dist += m;
    if (Math.floor(dist / 1000) > km.length) { km.push(Math.round(sec - dernierKm)); dernierKm = sec; }
    if (p.hr > 30) serie.push([Math.round(sec), p.hr]);
    av = p;
  }
  if (dist < 300 || sec < 60) throw new Error('Course trop courte pour être analysée.');
  const pas = Math.max(1, Math.ceil(serie.length / 140)), s = []; for (let i = 0; i < serie.length; i += pas) { const b = serie.slice(i, i + pas); s.push([b[0][0], Math.round(b.reduce((a, x) => a + x[1], 0) / b.length)]); }
  const hh = Object.entries(h).map(([b, t]) => [Number(b), Math.round(t)]), ht = hh.reduce((a, x) => a + x[1], 0), d = new Date(pts[0].t), z = (n) => String(n).padStart(2, '0');
  let cad = cn ? cs / cn : 0; if (cad && cad < 120) cad *= 2;
  return { id: 'c' + Math.round(pts[0].t / 1000), date: d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()), t0: pts[0].t, km: Math.round(dist / 10) / 100, sec: Math.round(sec), h: hh, s, fcm: ht ? Math.round(hh.reduce((a, x) => a + x[0] * x[1], 0) / ht) : null, fcx: hh.length ? Math.max(...hh.map((x) => x[0])) : null, cad: cad ? Math.round(cad) : null, tours: km, src };
}
async function litUn(nom, lit) {
  let u = await lit();
  if (/\.gz$/i.test(nom)) u = await gonfle(new Blob([u]), 'gzip');
  return resume(/\.fit(\.gz)?$/i.test(nom) ? litFit(u) : litXml(new TextDecoder().decode(u)), 'fichier');
}
async function litFichiers(liste, avance) {
  const ok = [], rates = []; let entrees = [];
  for (const f of liste) {
    if (/\.zip$/i.test(f.name)) { try { const z = await litZip(f); if (!z.length) rates.push([f.name, 'Aucune course dans ce zip.']); entrees = entrees.concat(z.map((x) => ({ ...x, lot: z.length > 3 }))); } catch (e) { rates.push([f.name, e.message]); } }
    else if (/\.(gpx|tcx|fit)(\.gz)?$/i.test(f.name)) entrees.push({ nom: f.name, lit: async () => new Uint8Array(await f.arrayBuffer()) });
    else rates.push([f.name, 'Format non reconnu. Il faut un fichier GPX, TCX, FIT ou ZIP.']);
  }
  for (let i = 0; i < entrees.length; i++) {
    const e = entrees[i]; if (avance && i % 5 === 0) { avance(i, entrees.length); await new Promise((r) => setTimeout(r)); }
    try { const c = await litUn(e.nom, e.lit); if (!e.lot || Date.now() - c.t0 < LIMITE_JOURS * 864e5) ok.push(c); } catch (x) { if (!e.lot) rates.push([e.nom, x.message]); }
  }
  return { ok, rates };
}
