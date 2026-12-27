// Compte et sauvegarde en ligne (Supabase), sans bibliothèque.
const NUAGE = (() => {
  if (typeof CONFIG === 'undefined' || !CONFIG.url) return null;
  const K = 'prepa-marathon-session'; let s = null, attente = null;
  try { s = JSON.parse(localStorage.getItem(K)); } catch (e) {}
  const pose = (x) => { s = x; try { x ? localStorage.setItem(K, JSON.stringify(x)) : localStorage.removeItem(K); } catch (e) {} };
  class Refus extends Error { constructor(code, corps) { super(corps?.erreur || corps?.error_code || corps?.message || 'refus'); this.code = code; } }
  async function brut(chemin, o = {}) {
    const r = await fetch(CONFIG.url + chemin, { ...o, headers: { apikey: CONFIG.cle, 'content-type': 'application/json', ...o.headers } }), t = await r.text();
    let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw new Refus(r.status, j); return j;
  }
  const session = (j) => pose({ a: j.access_token, r: j.refresh_token, fin: Date.now() + j.expires_in * 1000, id: j.user.id });
  async function jeton() {
    if (!s) throw new Refus(401); if (s.fin - Date.now() > 60000) return s.a;
    attente = attente || brut('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.r }) }).then(session).catch((e) => { if (e.code === 400 || e.code === 401 || e.code === 403) pose(null); throw e; }).finally(() => { attente = null; });
    await attente; return s.a;
  }
  const api = async (c, o = {}) => brut('/rest/v1/' + c, { ...o, headers: { authorization: 'Bearer ' + await jeton(), ...o.headers } });
  const pousse = (table, cle, ligne) => api(table + '?on_conflict=' + cle, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(ligne) });
  return {
    id: () => s && s.id,
    entre: async (email, mdp) => session(await brut('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: email.trim(), password: mdp }) })),
    inscrit: (b) => brut('/functions/v1/marathon-inscription', { method: 'POST', body: JSON.stringify(b) }),
    sort: async () => { try { await brut('/auth/v1/logout?scope=local', { method: 'POST', headers: { authorization: 'Bearer ' + await jeton() } }); } catch (e) {} pose(null); },
    rejoint: (code, prenom) => api('rpc/marathon_rejoindre', { method: 'POST', body: JSON.stringify({ p_code: code, p_prenom: prenom }) }),
    efface: () => api('rpc/marathon_effacer', { method: 'POST', body: '{}' }),
    lit: async () => { const [e, c] = await Promise.all([api('marathon_etats?select=data'), api('marathon_courses?select=data')]); return { etat: e[0] ? e[0].data : null, courses: c.map((x) => x.data) }; },
    bande: async () => { const [m, p] = await Promise.all([api('marathon_membres?select=user_id,prenom'), api('marathon_partages?select=user_id,data,maj')]); return m.map((x) => ({ id: x.user_id, prenom: x.prenom, ...(p.find((y) => y.user_id === x.user_id) || {}) })); },
    partage: (data) => pousse('marathon_partages', 'user_id', { data, maj: new Date().toISOString() }),
    doc: (id) => ({ set: (data) => (id === 'etat' ? pousse('marathon_etats', 'user_id', { data }) : pousse('marathon_courses', 'user_id,id', { id, data })), delete: () => api('marathon_courses?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }) })
  };
})();
