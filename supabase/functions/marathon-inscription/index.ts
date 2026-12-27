// Crée un compte, seulement avec le bon code de groupe. Aucun e-mail n'est envoyé.
import { createClient } from "jsr:@supabase/supabase-js@2";
const CORS = { "Access-Control-Allow-Origin": "https://ferdi-git.github.io", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const dit = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return dit(405, { erreur: "methode" });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return dit(400, { erreur: "demande" }); }
  const email = String(b.email ?? "").trim().toLowerCase(), mdp = String(b.mdp ?? ""), prenom = String(b.prenom ?? "").trim().slice(0, 30), code = String(b.code ?? "").trim().toUpperCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200 || mdp.length < 8 || mdp.length > 72 || !prenom || !code || code.length > 40) return dit(400, { erreur: "champs" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: g } = await db.from("marathon_groupes").select("id, places").eq("code", code).maybeSingle();
  if (!g) return dit(403, { erreur: "code" });
  const { count } = await db.from("marathon_membres").select("user_id", { count: "exact", head: true }).eq("groupe_id", g.id);
  if ((count ?? 0) >= g.places) return dit(403, { erreur: "complet" });
  const { data, error } = await db.auth.admin.createUser({ email, password: mdp, email_confirm: true });
  if (error || !data.user) return dit(error?.code === "email_exists" ? 409 : 400, { erreur: error?.code === "email_exists" ? "existe" : "compte" });
  const { error: e2 } = await db.from("marathon_membres").insert({ user_id: data.user.id, groupe_id: g.id, prenom });
  if (e2) { await db.auth.admin.deleteUser(data.user.id); return dit(500, { erreur: "groupe" }); }
  return dit(200, { ok: true });
});
