// API du CRM MAXIS : données dans D1, connexion par mot de passe unique (secret CRM_PASSWORD).
const COLS = ["entreprises", "contacts", "activites", "affaires", "factures", "documents", "reglages"];
const SESSION_DAYS = 30;

const enc = new TextEncoder();

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function timingSafeEqual(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function hmac(key, message) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" }[c]));
}

async function makeToken(env) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = String(exp);
  return payload + "." + (await hmac(env.CRM_PASSWORD, "session:" + payload));
}

async function checkToken(env, token) {
  if (!token || !env.CRM_PASSWORD) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  if (Date.now() > Number(payload)) return false;
  return timingSafeEqual(sig, await hmac(env.CRM_PASSWORD, "session:" + payload));
}

function cookieOf(req, name) {
  const raw = req.headers.get("Cookie") || "";
  const hit = raw.split(";").map((s) => s.trim()).find((s) => s.startsWith(name + "="));
  return hit ? hit.slice(name.length + 1) : "";
}

async function authed(req, env) {
  return checkToken(env, cookieOf(req, "crm_s"));
}

async function handleApi(req, env, url) {
  const path = url.pathname;

  if (path === "/api/login" && req.method === "POST") {
    const { password = "" } = await req.json().catch(() => ({}));
    if (!env.CRM_PASSWORD || !timingSafeEqual(String(password), env.CRM_PASSWORD)) {
      return json({ error: "Mot de passe incorrect" }, 401);
    }
    const token = await makeToken(env);
    return json({ ok: true }, 200, {
      "Set-Cookie": `crm_s=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Strict`,
    });
  }

  if (path === "/api/logout" && req.method === "POST") {
    return json({ ok: true }, 200, { "Set-Cookie": "crm_s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" });
  }

  if (path === "/api/session") {
    return (await authed(req, env)) ? json({ ok: true }) : json({ error: "Non connecté" }, 401);
  }

  const m = path.match(/^\/api\/data\/([a-z]+)(?:\/(.+))?$/);
  if (!m) return json({ error: "Route inconnue" }, 404);
  if (!(await authed(req, env))) return json({ error: "Non connecté" }, 401);

  const coll = m[1];
  if (!COLS.includes(coll)) return json({ error: "Collection inconnue" }, 400);
  const table = "crm_" + coll;
  const id = m[2] ? decodeURIComponent(m[2]) : null;

  if (!id && req.method === "GET") {
    const { results } = await env.DB.prepare(`SELECT id, data FROM ${table}`).all();
    return json(results.map((r) => ({ id: r.id, data: JSON.parse(r.data) })));
  }

  if (id && req.method === "PUT") {
    const data = JSON.stringify(await req.json());
    await env.DB.prepare(
      `INSERT INTO ${table} (id, data, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
    ).bind(id, data).run();
    return json({ ok: true });
  }

  if (id && req.method === "DELETE") {
    await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
    return json({ ok: true });
  }

  return json({ error: "Méthode non permise" }, 405);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(req, env, url);
      } catch (e) {
        return json({ error: "Erreur serveur" }, 500);
      }
    }
    return env.ASSETS.fetch(req);
  },
};
