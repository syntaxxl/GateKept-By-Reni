// Gatekept API - Cloudflare Pages Function
// Bindings: DB (D1 database), IMAGES (KV namespace)
// Vars: ADMIN_USERS (comma-separated usernames that can manage the card list)

const enc = new TextEncoder();
const SESSION_TTL = 60 * 60 * 24 * 30; // 30 days
const COOKIE = "gk_session";
const USER_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const VRC_RE = /^https:\/\/(www\.)?vrchat\.com\/home\/user\/usr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i;
const DEFAULT_ITER = 50000; // kept modest so login fits the free plan's CPU limit
const MAX_PFP = 300 * 1024;
const MAX_CARD_IMG = 1500 * 1024;

// rarity, number, name, artist ('' = TBD), mark, built-in image
const SEED = [
  ["Common", 1, "Lazzie", "", "", "/cards/common/01.webp"],
  ["Common", 2, "Jouffa", "", "", "/cards/common/02.webp"],
  ["Common", 3, "Memento's Mori", "", "", "/cards/common/03.webp"],
  ["Common", 4, "Turtwig", "", "", "/cards/common/04.webp"],
  ["Common", 5, "Bord", "", "", "/cards/common/05.webp"],
  ["Common", 6, "Losty", "", "", "/cards/common/06.webp"],
  ["Common", 7, "Harley", "", "", "/cards/common/07.webp"],
  ["Common", 8, "Heads Up", "", "", "/cards/common/08.webp"],
  ["Common", 9, "Floof", "", "", "/cards/common/09.webp"],
  ["Common", 10, "JaeRoze", "", "", "/cards/common/10.webp"],
  ["Common", 11, "Yuqiz", "", "", "/cards/common/11.webp"],
  ["Common", 12, "Theevun", "", "", "/cards/common/12.webp"],
  ["Common", 13, "Dragon Massage", "", "", "/cards/common/13.webp"],
  ["Common", 14, "Depereo", "", "", "/cards/common/14.webp"],
  ["Common", 15, "Groovy Tuesdays", "", "", "/cards/common/15.webp"],
  ["Common", 16, "Shias", "", "", "/cards/common/16.webp"],
  ["Common", 17, "Flexuh", "", "", "/cards/common/17.webp"],
  ["Common", 18, "Shokie", "", "", "/cards/common/18.webp"],
  ["Common", 19, "Zink", "", "", "/cards/common/19.webp"],
  ["Common", 20, "Moonbu", "", "", "/cards/common/20.webp"],
  ["Common", 21, "Sinya Smiles", "", "", "/cards/common/21.webp"],
  ["Common", 22, "Almighty Milk", "", "", "/cards/common/22.webp"],
  ["Common", 23, "Bambi", "", "", "/cards/common/23.webp"],
  ["Common", 24, "Lum", "", "", "/cards/common/24.webp"],
  ["Common", 25, "Lawlman", "", "", "/cards/common/25.webp"],
  ["Common", 26, "Silvenah", "", "", "/cards/common/26.webp"],
  ["Common", 27, "Crazy Mango", "", "", "/cards/common/27.webp"],
  ["Common", 28, "Bone A Lisa", "", "", "/cards/common/28.webp"],
  ["Common", 29, "Wolvi", "", "", "/cards/common/29.webp"],
  ["Common", 30, "Flynsie", "", "", "/cards/common/30.webp"],
  ["Common", 31, "Dissep", "", "", "/cards/common/31.webp"],
  ["Common", 32, "Sephya", "", "", "/cards/common/32.webp"],
  ["Common", 33, "Broom", "", "", "/cards/common/33.webp"],
  ["Common", 34, "SnowVR", "", "", "/cards/common/34.webp"],
  ["Common", 35, "Kyyluhh", "", "", "/cards/common/35.webp"],
  ["Common", 36, "Boriix", "", "", "/cards/common/36.webp"],
  ["Common", 37, "Eio", "", "", "/cards/common/37.webp"],
  ["Common", 38, "Bird", "", "", "/cards/common/38.webp"],
  ["Common", 39, "S0ra", "", "", "/cards/common/39.webp"],
  ["Common", 40, "Krispy & Aelios", "", "", "/cards/common/40.webp"],
  ["Common", 41, "Surfs Up", "", "", "/cards/common/41.webp"],
  ["Common", 42, "Bodaways", "", "", "/cards/common/42.webp"],
  ["Common", 43, "Melo", "", "", "/cards/common/43.webp"],
  ["Common", 44, "Sevydude", "", "", "/cards/common/44.webp"],
  ["Common", 45, "Its Kxtlyn", "", "", "/cards/common/45.webp"],
  ["Common", 46, "Hynero", "", "", "/cards/common/46.webp"],
  ["Common", 47, "FXV", "", "", "/cards/common/47.webp"],
  ["Common", 48, "Evelyn", "", "", "/cards/common/48.webp"],
  ["Common", 49, "Floopy & Jimy", "", "", "/cards/common/49.webp"],
  ["Common", 50, "Berrii", "", "", "/cards/common/50.webp"],
  ["Common", 51, "Murder Crumpet", "", "", "/cards/common/51.webp"],
  ["Common", 52, "Deathzer", "", "", "/cards/common/52.webp"],
  ["Common", 53, "CutieBelle", "", "", "/cards/common/53.webp"],
  ["Common", 54, "Sai", "", "", "/cards/common/54.webp"],
  ["Common", 55, "Chuckmainstreet", "", "", "/cards/common/55.webp"],
  ["Common", 56, "Vectorito", "", "", "/cards/common/56.webp"],
  ["Common", 57, "Golly", "", "", "/cards/common/57.webp"],
  ["Common", 58, "Moxley", "", "", "/cards/common/58.webp"],
  ["Common", 59, "Bolivardi", "", "", "/cards/common/59.webp"],
  ["Common", 60, "Norman", "", "", "/cards/common/60.webp"],
  ["Common", 61, "Uzu", "", "", "/cards/common/61.webp"],
  ["Common", 62, "Jaydee", "", "", "/cards/common/62.webp"],
  ["Common", 63, "Konges & Little", "", "", "/cards/common/63.webp"],
  ["Common", 64, "Keiyum", "", "", "/cards/common/64.webp"],
  ["Common", 65, "Jinxberry", "", "", "/cards/common/65.webp"],
  ["Common", 66, "Hawkies", "", "", "/cards/common/66.webp"],
  ["Common", 67, "Agelast", "", "", "/cards/common/67.webp"],
  ["Common", 68, "Xveriana", "", "", "/cards/common/68.webp"],
  ["Common", 69, "Vincent X", "", "", "/cards/common/69.webp"],
  ["Common", 70, "ChrisDasa", "", "", "/cards/common/70.webp"],
  ["Common", 71, "Jhinxx", "", "", "/cards/common/71.webp"],
  ["Common", 72, "Spongey Buns", "", "", "/cards/common/72.webp"],
  ["Common", 73, "Robert Gator", "", "", "/cards/common/73.webp"],
  ["Common", 74, "Hellcat", "", "", "/cards/common/74.webp"],
  ["Common", 75, "NexT", "", "", "/cards/common/75.webp"],
  ["Common", 76, "Cyiiber", "", "", "/cards/common/76.webp"],
  ["Common", 77, "Tony Malone", "", "", "/cards/common/77.webp"],
  ["Common", 78, "Karynn", "", "", "/cards/common/78.webp"],
  ["Common", 79, "WingedFlow", "", "", "/cards/common/79.webp"],
  ["Common", 80, "Sleepy LuLu", "", "", "/cards/common/80.webp"],
  ["Common", 81, "BTZN", "", "", "/cards/common/81.webp"],
  ["Common", 82, "Door Fish", "", "", "/cards/common/82.webp"],
  ["Common", 83, "Mika Moonlight", "", "", "/cards/common/83.webp"],
  ["Common", 84, "Radickull", "", "", "/cards/common/84.webp"],
  ["Common", 85, "Xcon Sniper", "", "", "/cards/common/85.webp"],
  ["Common", 86, "S1lence", "", "", "/cards/common/86.webp"],
  ["Common", 87, "Lyreth", "", "", "/cards/common/87.webp"],
  ["Common", 88, "Mousy", "", "", "/cards/common/88.webp"],
  ["Common", 89, "Leonie", "", "", "/cards/common/89.webp"],
  ["Common", 90, "Troble", "", "", "/cards/common/90.webp"],
  ["Uncommon", 1, "Kairah", "", "", "/cards/uncommon/01.webp"],
  ["Uncommon", 2, "Cylea", "", "", "/cards/uncommon/02.webp"],
  ["Uncommon", 3, "Possumi", "", "", "/cards/uncommon/03.webp"],
  ["Uncommon", 4, "Vrey", "Jenni", "", "/cards/uncommon/04.webp"],
  ["Uncommon", 5, "Mori Feet", "", "", "/cards/uncommon/05.webp"],
  ["Uncommon", 6, "Army of Crumps", "", "", "/cards/uncommon/06.webp"],
  ["Uncommon", 7, "Roflgator - Eboy", "", "", "/cards/uncommon/07.webp"],
  ["Uncommon", 8, "Leonie", "", "", "/cards/uncommon/08.webp"],
  ["Uncommon", 9, "Flynsie", "", "", "/cards/uncommon/09.webp"],
  ["Uncommon", 10, "Bilbi", "", "", "/cards/uncommon/10.webp"],
  ["Uncommon", 11, "Heads Up & Floof", "", "$", "/cards/uncommon/11.webp"],
  ["Uncommon", 12, "JaeRoze Party", "", "$", "/cards/uncommon/12.webp"],
  ["Uncommon", 13, "FXV", "", "", "/cards/uncommon/13.webp"],
  ["Uncommon", 14, "Bodaways", "", "$", "/cards/uncommon/14.webp"],
  ["Uncommon", 15, "Shias", "", "", "/cards/uncommon/15.webp"],
  ["Uncommon", 16, "CutieBelle", "Arrara", "", "/cards/uncommon/16.webp"],
  ["Uncommon", 17, "Silvenah & Lawlman", "", "$", "/cards/uncommon/17.webp"],
  ["Uncommon", 18, "Bambi", "", "", "/cards/uncommon/18.webp"],
  ["Uncommon", 19, "Maid Date Night", "", "", "/cards/uncommon/19.webp"],
  ["Uncommon", 20, "New Year Pals", "", "", "/cards/uncommon/20.webp"],
  ["Uncommon", 21, "Maid Losty", "", "", "/cards/uncommon/21.webp"],
  ["Uncommon", 22, "Kairah2", "Jenni", "", "/cards/uncommon/22.webp"],
  ["Uncommon", 23, "Karynn", "Jenni", "", "/cards/uncommon/23.webp"],
  ["Uncommon", 24, "Hate", "Possum", "", "/cards/uncommon/24.webp"],
  ["Uncommon", 25, "Groovy Tuesdays", "Jenni", "", "/cards/uncommon/25.webp"],
  ["Uncommon", 26, "Elldrytch", "Arrara", "", "/cards/uncommon/26.webp"],
  ["Uncommon", 27, "Sakura", "Possum", "", "/cards/uncommon/27.webp"],
  ["Uncommon", 28, "Deathzer", "Jenni", "", "/cards/uncommon/28.webp"],
  ["Uncommon", 29, "Mura", "", "", "/cards/uncommon/29.webp"],
  ["Uncommon", 30, "BBDoll", "", "", "/cards/uncommon/30.webp"],
  ["Uncommon", 31, "Jinxberry", "Possum", "", "/cards/uncommon/31.webp"],
  ["Uncommon", 32, "Xveriana", "Jenni", "", "/cards/uncommon/32.webp"],
  ["Uncommon", 33, "Murder Crumpet", "Possum", "", "/cards/uncommon/33.webp"],
  ["Uncommon", 34, "Crazy Mango", "Arrara", "", "/cards/uncommon/34.webp"],
  ["Uncommon", 35, "Kabbie Patty", "Jenni", "", "/cards/uncommon/35.webp"],
  ["Uncommon", 36, "The Cycle", "", "", "/cards/uncommon/36.webp"],
  ["Rare", 1, "Mika Moonlight", "", "$", "/cards/rare/01.webp"],
  ["Rare", 2, "Groovy Tuesdays", "", "", "/cards/rare/02.webp"],
  ["Rare", 3, "Jouffa", "", "", "/cards/rare/03.webp"],
  ["Rare", 4, "Moonbu", "", "$", "/cards/rare/04.webp"],
  ["Rare", 5, "Mango", "", "", "/cards/rare/05.webp"],
  ["Rare", 6, "Roflgator - Dragon Girl", "", "", "/cards/rare/06.webp"],
  ["Rare", 7, "Crumpet", "", "$", "/cards/rare/07.webp"],
  ["Rare", 8, "Kaiju Vincent", "", "", "/cards/rare/08.webp"],
  ["Rare", 9, "Brother Lazzie", "", "$", "/cards/rare/09.webp"],
  ["Rare", 10, "Sinya & Deathzer", "", "", "/cards/rare/10.webp"],
  ["Rare", 11, "Memento's Mori", "", "", "/cards/rare/11.webp"],
  ["Rare", 12, "Its Kxtlyn", "", "", "/cards/rare/12.webp"],
  ["Rare", 13, "Flexuh", "", "", "/cards/rare/13.webp"],
  ["Rare", 14, "Flynsie", "", "", "/cards/rare/14.webp"],
  ["Rare", 15, "Shokie & Dissep", "", "", "/cards/rare/15.webp"],
  ["Rare", 16, "Agelast", "", "", "/cards/rare/16.webp"],
  ["Rare", 17, "Vrey", "Dasa", "", "/cards/rare/17.webp"],
  ["Rare", 18, "SaintSakura", "Jenni", "", "/cards/rare/18.webp"],
];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     salt TEXT NOT NULL, hash TEXT NOT NULL, iter INTEGER NOT NULL, created INTEGER NOT NULL,
     vrc TEXT NOT NULL DEFAULT '', pfp INTEGER NOT NULL DEFAULT 0,
     owned_unique INTEGER NOT NULL DEFAULT 0, owned_total INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS cards (id INTEGER PRIMARY KEY AUTOINCREMENT, rarity TEXT NOT NULL, number INTEGER NOT NULL,
     name TEXT NOT NULL, artist TEXT NOT NULL DEFAULT '', mark TEXT NOT NULL DEFAULT '', image INTEGER NOT NULL DEFAULT 0,
     static_img TEXT NOT NULL DEFAULT '', owners INTEGER NOT NULL DEFAULT 0, UNIQUE(rarity, number))`,
  `CREATE TABLE IF NOT EXISTS collection (user_id INTEGER NOT NULL, card_id INTEGER NOT NULL, qty INTEGER NOT NULL,
     PRIMARY KEY (user_id, card_id))`,
  `CREATE INDEX IF NOT EXISTS idx_collection_card ON collection(card_id, qty)`,
  `CREATE TABLE IF NOT EXISTS login_fails (name TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
];

let ready = null;
function ensureDb(env) {
  if (!ready) {
    ready = (async () => {
      await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
      // older databases: add the built-in image column if it's missing
      try { await env.DB.prepare("ALTER TABLE cards ADD COLUMN static_img TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
      const seeded = await env.DB.prepare("SELECT v FROM meta WHERE k = 'seeded_v2'").first();
      if (!seeded) {
        const q = (v) => typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
        const values = SEED.map((r) => "(" + r.map(q).join(", ") + ")").join(", ");
        await env.DB.batch([
          env.DB.prepare("INSERT OR IGNORE INTO cards (rarity, number, name, artist, mark, static_img) VALUES " + values),
          env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('seeded_v2', '1')"),
        ]);
      }
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// ---------- helpers ----------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hashPassword(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return b64(bits);
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function randomToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function getCookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
function cookie(token, maxAge, secure) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}
async function readJson(request) {
  const text = await request.text();
  if (text.length > 200_000) throw new HttpError(413, "Request too large");
  try { return JSON.parse(text || "{}"); } catch { throw new HttpError(400, "Invalid JSON"); }
}
function iterations(env) {
  const n = parseInt(env.PBKDF2_ITERATIONS, 10);
  return n >= 10000 && n <= 100000 ? n : DEFAULT_ITER;
}
function isAdmin(env, username) {
  return String(env.ADMIN_USERS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean)
    .includes(String(username).toLowerCase());
}
function imageType(bytes) {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
async function readImage(request, max) {
  const buf = new Uint8Array(await request.arrayBuffer());
  if (!buf.length) throw new HttpError(400, "No image received.");
  if (buf.length > max) throw new HttpError(413, `Image too large (max ${Math.round(max / 1024)} KB).`);
  const type = imageType(buf);
  if (!type) throw new HttpError(400, "Image must be PNG, JPEG or WebP.");
  return { buf, type };
}
function cleanCardInput(b) {
  const rarity = String(b.rarity || "").trim().slice(0, 40);
  const number = parseInt(b.number, 10);
  const name = String(b.name || "").trim().slice(0, 80);
  if (!rarity) throw new HttpError(400, "Rarity is required.");
  if (!(number >= 1 && number <= 9999)) throw new HttpError(400, "Card number must be 1-9999.");
  if (!name) throw new HttpError(400, "Name is required.");
  return { rarity, number, name, artist: String(b.artist || "").trim().slice(0, 40), mark: String(b.mark || "").trim().slice(0, 8) };
}

async function currentUser(env, request) {
  const token = getCookie(request, COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const u = await env.DB.prepare(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?"
  ).bind(token, Date.now()).first();
  return u ? { ...u, token, admin: isAdmin(env, u.username) } : null;
}
async function startSession(env, userId, secure) {
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(Date.now()),
    env.DB.prepare("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)").bind(token, userId, Date.now() + SESSION_TTL * 1000),
  ]);
  return cookie(token, SESSION_TTL, secure);
}
function recountUser(env, userId) {
  return env.DB.prepare(
    `UPDATE users SET owned_unique = (SELECT COUNT(*) FROM collection WHERE user_id = ?1 AND qty > 0),
       owned_total = (SELECT COALESCE(SUM(qty), 0) FROM collection WHERE user_id = ?1) WHERE id = ?1`
  ).bind(userId);
}
function publicUser(u) {
  return { username: u.username, pfp: u.pfp ? `/api/img/pfp/${u.id}?v=${u.pfp}` : null, vrc: u.vrc || "",
    created: u.created, owned_unique: u.owned_unique, owned_total: u.owned_total };
}
function requireUser(me) { if (!me) throw new HttpError(401, "Not logged in."); return me; }
function requireAdmin(me) { requireUser(me); if (!me.admin) throw new HttpError(403, "Admins only."); return me; }

// ---------- router ----------
export async function onRequest({ request, env, params }) {
  if (!env.DB || !env.IMAGES) return json({ error: "Server not configured: DB (D1) and IMAGES (KV) bindings are required." }, 500);
  const url = new URL(request.url);
  const secure = url.protocol === "https:";
  const parts = [].concat(params.route || []);
  const route = parts.join("/");
  const method = request.method;

  if (method !== "GET") {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "Bad origin" }, 403);
  }

  try {
    // Images (served without touching D1)
    if (parts[0] === "img" && method === "GET") {
      const key = parts[1] === "pfp" ? "pfp:" + parts[2] : parts[1] === "card" ? "card:" + parts[2] : null;
      if (!key || !/^\d+$/.test(parts[2] || "")) return new Response("Not found", { status: 404 });
      const { value, metadata } = await env.IMAGES.getWithMetadata(key, { type: "arrayBuffer", cacheTtl: 3600 });
      if (!value) return new Response("Not found", { status: 404 });
      return new Response(value, { headers: {
        "content-type": (metadata && metadata.type) || "image/webp",
        "cache-control": url.searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=300",
        "x-content-type-options": "nosniff",
      } });
    }

    await ensureDb(env);
    const DB = env.DB;

    // ----- auth -----
    if (route === "register" && method === "POST") {
      const { username, password } = await readJson(request);
      if (!USER_RE.test(username || "")) throw new HttpError(400, "Username must be 3-24 characters: letters, numbers, _ . -");
      if (typeof password !== "string" || password.length < 8 || password.length > 200) throw new HttpError(400, "Password must be at least 8 characters.");
      if (await DB.prepare("SELECT id FROM users WHERE username = ?").bind(username).first()) throw new HttpError(409, "That username is taken.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iter = iterations(env);
      const hash = await hashPassword(password, salt, iter);
      const res = await DB.prepare("INSERT INTO users (username, salt, hash, iter, created) VALUES (?, ?, ?, ?, ?)")
        .bind(username, b64(salt), hash, iter, Date.now()).run();
      const setCookie = await startSession(env, res.meta.last_row_id, secure);
      return json({ username, admin: isAdmin(env, username) }, 201, { "set-cookie": setCookie });
    }

    if (route === "login" && method === "POST") {
      const { username, password } = await readJson(request);
      if (typeof username !== "string" || typeof password !== "string" || !username || username.length > 24) throw new HttpError(400, "Enter a username and password.");
      const name = username.toLowerCase();
      const fail = await DB.prepare("SELECT count, until FROM login_fails WHERE name = ?").bind(name).first();
      const now = Date.now();
      if (fail && fail.until > now && fail.count >= 10) throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
      const user = await DB.prepare("SELECT * FROM users WHERE username = ?").bind(username).first();
      const hash = await hashPassword(password, user ? fromB64(user.salt) : new Uint8Array(16), user ? user.iter : iterations(env));
      if (!user || !safeEqual(hash, user.hash)) {
        const count = fail && fail.until > now ? fail.count + 1 : 1;
        await DB.prepare("INSERT OR REPLACE INTO login_fails (name, count, until) VALUES (?, ?, ?)").bind(name, count, now + 15 * 60 * 1000).run();
        throw new HttpError(401, "Wrong username or password.");
      }
      if (fail) await DB.prepare("DELETE FROM login_fails WHERE name = ?").bind(name).run();
      const setCookie = await startSession(env, user.id, secure);
      return json({ username: user.username, admin: isAdmin(env, user.username) }, 200, { "set-cookie": setCookie });
    }

    if (route === "logout" && method === "POST") {
      const token = getCookie(request, COOKIE);
      if (token) await DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
      return json({ ok: true }, 200, { "set-cookie": cookie("", 0, secure) });
    }

    const me = await currentUser(env, request);

    if (route === "me" && method === "GET") {
      return json(me ? { ...publicUser(me), admin: me.admin } : { username: null });
    }

    if (route === "password" && method === "POST") {
      requireUser(me);
      const { current, next } = await readJson(request);
      const hash = await hashPassword(String(current || ""), fromB64(me.salt), me.iter);
      if (!safeEqual(hash, me.hash)) throw new HttpError(401, "Current password is wrong.");
      if (typeof next !== "string" || next.length < 8 || next.length > 200) throw new HttpError(400, "New password must be at least 8 characters.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iter = iterations(env);
      await DB.batch([
        DB.prepare("UPDATE users SET salt = ?, hash = ?, iter = ? WHERE id = ?").bind(b64(salt), await hashPassword(next, salt, iter), iter, me.id),
        DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").bind(me.id, me.token),
      ]);
      return json({ ok: true });
    }

    // ----- my profile -----
    if (route === "me/profile" && method === "PUT") {
      requireUser(me);
      const { vrc } = await readJson(request);
      const link = String(vrc || "").trim();
      if (link && !VRC_RE.test(link)) throw new HttpError(400, "That doesn't look like a VRChat profile link. It should look like https://vrchat.com/home/user/usr_...");
      await DB.prepare("UPDATE users SET vrc = ? WHERE id = ?").bind(link, me.id).run();
      return json({ ok: true, vrc: link });
    }
    if (route === "me/pfp" && method === "PUT") {
      requireUser(me);
      const { buf, type } = await readImage(request, MAX_PFP);
      await env.IMAGES.put("pfp:" + me.id, buf, { metadata: { type } });
      const v = Date.now();
      await DB.prepare("UPDATE users SET pfp = ? WHERE id = ?").bind(v, me.id).run();
      return json({ pfp: `/api/img/pfp/${me.id}?v=${v}` });
    }
    if (route === "me/pfp" && method === "DELETE") {
      requireUser(me);
      await env.IMAGES.delete("pfp:" + me.id);
      await DB.prepare("UPDATE users SET pfp = 0 WHERE id = ?").bind(me.id).run();
      return json({ ok: true });
    }

    // ----- card catalog -----
    if (route === "cards" && method === "GET") {
      const { results } = await DB.prepare(
        `SELECT c.id, c.rarity, c.number, c.name, c.artist, c.mark, c.image, c.static_img, c.owners, COALESCE(x.qty, 0) AS mine
         FROM cards c LEFT JOIN collection x ON x.card_id = c.id AND x.user_id = ?`
      ).bind(me ? me.id : -1).all();
      const players = await DB.prepare("SELECT COUNT(*) AS n FROM users").first();
      return json({
        players: players.n,
        cards: results.map(({ static_img, ...c }) => ({
          ...c, image: c.image ? `/api/img/card/${c.id}?v=${c.image}` : (static_img || null),
        })),
      });
    }

    if (route === "cards" && method === "POST") {
      requireAdmin(me);
      const c = cleanCardInput(await readJson(request));
      const dupe = await DB.prepare("SELECT id FROM cards WHERE rarity = ? AND number = ?").bind(c.rarity, c.number).first();
      if (dupe) throw new HttpError(409, `${c.rarity} #${c.number} already exists.`);
      const res = await DB.prepare("INSERT INTO cards (rarity, number, name, artist, mark) VALUES (?, ?, ?, ?, ?)")
        .bind(c.rarity, c.number, c.name, c.artist, c.mark).run();
      return json({ id: res.meta.last_row_id }, 201);
    }

    if (parts[0] === "cards" && /^\d+$/.test(parts[1] || "")) {
      const id = parseInt(parts[1], 10);
      const card = await DB.prepare("SELECT * FROM cards WHERE id = ?").bind(id).first();
      if (!card) throw new HttpError(404, "Card not found.");

      if (parts.length === 2 && method === "PUT") {
        requireAdmin(me);
        const c = cleanCardInput(await readJson(request));
        const dupe = await DB.prepare("SELECT id FROM cards WHERE rarity = ? AND number = ? AND id != ?").bind(c.rarity, c.number, id).first();
        if (dupe) throw new HttpError(409, `${c.rarity} #${c.number} already exists.`);
        await DB.prepare("UPDATE cards SET rarity = ?, number = ?, name = ?, artist = ?, mark = ? WHERE id = ?")
          .bind(c.rarity, c.number, c.name, c.artist, c.mark, id).run();
        return json({ ok: true });
      }
      if (parts.length === 2 && method === "DELETE") {
        requireAdmin(me);
        await DB.batch([
          DB.prepare("DELETE FROM collection WHERE card_id = ?").bind(id),
          DB.prepare("DELETE FROM cards WHERE id = ?").bind(id),
          DB.prepare(`UPDATE users SET owned_unique = (SELECT COUNT(*) FROM collection x WHERE x.user_id = users.id AND x.qty > 0),
            owned_total = (SELECT COALESCE(SUM(qty), 0) FROM collection x WHERE x.user_id = users.id)`),
        ]);
        await env.IMAGES.delete("card:" + id);
        return json({ ok: true });
      }
      if (parts[2] === "image" && method === "PUT") {
        requireAdmin(me);
        const { buf, type } = await readImage(request, MAX_CARD_IMG);
        await env.IMAGES.put("card:" + id, buf, { metadata: { type } });
        const v = Date.now();
        await DB.prepare("UPDATE cards SET image = ? WHERE id = ?").bind(v, id).run();
        return json({ image: `/api/img/card/${id}?v=${v}` });
      }
      if (parts[2] === "image" && method === "DELETE") {
        requireAdmin(me);
        await env.IMAGES.delete("card:" + id);
        await DB.prepare("UPDATE cards SET image = 0 WHERE id = ?").bind(id).run();
        return json({ ok: true });
      }
      if (parts[2] === "owners" && method === "GET") {
        const { results } = await DB.prepare(
          `SELECT u.id, u.username, u.pfp, x.qty FROM collection x JOIN users u ON u.id = x.user_id
           WHERE x.card_id = ? AND x.qty > 0 ORDER BY u.username COLLATE NOCASE LIMIT 200`
        ).bind(id).all();
        return json({ owners: results.map((u) => ({ username: u.username, qty: u.qty, pfp: u.pfp ? `/api/img/pfp/${u.id}?v=${u.pfp}` : null })) });
      }
    }

    // ----- my collection -----
    if (route === "collection" && method === "PUT") {
      requireUser(me);
      const { changes } = await readJson(request);
      if (!changes || typeof changes !== "object") throw new HttpError(400, "changes required");
      const entries = Object.entries(changes).slice(0, 30)
        .map(([k, v]) => [parseInt(k, 10), Math.max(0, Math.min(9999, parseInt(v, 10) || 0))])
        .filter(([k]) => k > 0);
      if (!entries.length) return json({ ok: true });
      const marks = (n) => Array(n).fill("?").join(", ");
      const { results: valid } = await DB.prepare(`SELECT id FROM cards WHERE id IN (${marks(entries.length)})`)
        .bind(...entries.map((e) => e[0])).all();
      const ok = new Set(valid.map((r) => r.id));
      const keep = entries.filter(([k]) => ok.has(k));
      if (!keep.length) return json({ ok: true });
      const pos = keep.filter(([, q]) => q > 0), zero = keep.filter(([, q]) => q === 0);
      const stmts = [];
      if (pos.length) stmts.push(DB.prepare(
        `INSERT INTO collection (user_id, card_id, qty) VALUES ${pos.map(() => "(?, ?, ?)").join(", ")}
         ON CONFLICT (user_id, card_id) DO UPDATE SET qty = excluded.qty`).bind(...pos.flatMap(([k, q]) => [me.id, k, q])));
      if (zero.length) stmts.push(DB.prepare(`DELETE FROM collection WHERE user_id = ? AND card_id IN (${marks(zero.length)})`)
        .bind(me.id, ...zero.map((e) => e[0])));
      stmts.push(DB.prepare(`UPDATE cards SET owners = (SELECT COUNT(*) FROM collection x WHERE x.card_id = cards.id AND x.qty > 0)
        WHERE id IN (${marks(keep.length)})`).bind(...keep.map((e) => e[0])));
      stmts.push(recountUser(env, me.id));
      await DB.batch(stmts);
      return json({ ok: true });
    }

    // ----- players -----
    if (route === "players" && method === "GET") {
      const q = (url.searchParams.get("q") || "").trim().slice(0, 24).replace(/[^a-zA-Z0-9_.-]/g, "");
      const sort = url.searchParams.get("sort") === "cards" ? "owned_unique DESC, username COLLATE NOCASE" :
                   url.searchParams.get("sort") === "new" ? "created DESC" : "username COLLATE NOCASE";
      const offset = Math.max(0, parseInt(url.searchParams.get("offset"), 10) || 0);
      const like = "%" + q.replace(/[\\%_]/g, (m) => "\\" + m) + "%";
      const { results } = await DB.prepare(
        `SELECT id, username, pfp, vrc, created, owned_unique, owned_total FROM users
         WHERE username LIKE ? ESCAPE '\\' ORDER BY ${sort} LIMIT 61 OFFSET ?`
      ).bind(like, offset).all();
      const total = await DB.prepare("SELECT COUNT(*) AS n FROM users").first();
      return json({ players: results.slice(0, 60).map(publicUser), more: results.length > 60, total: total.n });
    }

    if (parts[0] === "players" && parts[1]) {
      const user = await DB.prepare("SELECT * FROM users WHERE username = ?").bind(parts[1]).first();
      if (!user) throw new HttpError(404, "No player with that name.");
      if (parts.length === 2 && method === "GET") {
        const { results } = await DB.prepare("SELECT card_id, qty FROM collection WHERE user_id = ? AND qty > 0").bind(user.id).all();
        return json({ ...publicUser(user), collection: results });
      }
      // admin moderation
      if (parts.length === 2 && method === "DELETE") {
        requireAdmin(me);
        if (user.id === me.id) throw new HttpError(400, "You can't delete your own account here.");
        await DB.batch([
          DB.prepare("DELETE FROM collection WHERE user_id = ?").bind(user.id),
          DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
          DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
          DB.prepare("UPDATE cards SET owners = (SELECT COUNT(*) FROM collection x WHERE x.card_id = cards.id AND x.qty > 0)"),
        ]);
        await env.IMAGES.delete("pfp:" + user.id);
        return json({ ok: true });
      }
      if (parts[2] === "pfp" && method === "DELETE") {
        requireAdmin(me);
        await env.IMAGES.delete("pfp:" + user.id);
        await DB.prepare("UPDATE users SET pfp = 0 WHERE id = ?").bind(user.id).run();
        return json({ ok: true });
      }
    }

    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
}
