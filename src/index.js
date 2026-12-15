const CHUNK = 20 * 1024 * 1024;
const TYPES = { apk: 'application/vnd.android.package-archive', xapk: 'application/octet-stream', obb: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const json = (d, s = 200, h = {}) => Response.json(d, { status: s, headers: { 'cache-control': 'no-store', ...h } });
class Fail extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
const now = () => Math.floor(Date.now() / 1000);
const txt = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const q = (env, sql, ...a) => env.DB.prepare(sql).bind(...a);
const all = async (env, sql, ...a) => (await q(env, sql, ...a).all()).results;

async function mac(key, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

async function session(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|; )s=(\d+)\.([0-9a-f]+)/);
  if (!env.SESSION_SECRET || !m || +m[1] < now() || !same(m[2], await mac(env.SESSION_SECRET, m[1]))) return null;
  return { csrf: await mac(env.SESSION_SECRET, 'csrf' + m[1]) };
}

async function limit(env, req, name, max, secs) {
  const k = name + ':' + (await mac(env.SESSION_SECRET || 'x', req.headers.get('cf-connecting-ip') || 'local'));
  await q(env, 'DELETE FROM hits WHERE at<?', now() - 3600).run();
  const r = await q(env, 'SELECT COUNT(*) c FROM hits WHERE k=? AND at>?', k, now() - secs).first();
  if (r.c >= max) throw new Fail('Too many attempts. Try again later.', 429);
  await q(env, 'INSERT INTO hits VALUES(?,?)', k, now()).run();
}

const record = (env, req, type, path, app) => q(env, 'INSERT INTO events(type,path,app_id,country,at) VALUES(?,?,?,?,?)', type, path, app, req.cf?.country || 'Unknown', now()).run();

const LIST = `SELECT a.*,
 (SELECT version FROM versions v WHERE v.app_id=a.id ORDER BY id DESC LIMIT 1) version,
 (SELECT ROUND(AVG(rating),1) FROM comments c WHERE c.app_id=a.id) rating,
 (SELECT COUNT(*) FROM events e WHERE e.app_id=a.id AND e.type='download') downloads FROM apps a`;

async function detail(env, id, admin) {
  const app = await q(env, LIST + ' WHERE a.id=?' + (admin ? '' : ' AND published=1'), id).first();
  if (!app) throw new Fail('App not found', 404);
  app.versions = await all(env, 'SELECT * FROM versions WHERE app_id=? ORDER BY id DESC', id);
  app.comments = await all(env, 'SELECT * FROM comments WHERE app_id=? ORDER BY id DESC LIMIT 50', id);
  return app;
}

async function getFile(env, id, kinds) {
  const f = await q(env, 'SELECT * FROM files WHERE id=? AND ready=1', id).first();
  if (!f || !kinds.includes(f.kind)) throw new Fail('Upload missing or wrong file type');
  return f;
}

async function drop(env, id) {
  if (!id) return;
  for (const c of await all(env, 'SELECT n FROM chunks WHERE file=?', id)) await env.FILES.delete(`f/${id}/${c.n}`);
  await q(env, 'DELETE FROM chunks WHERE file=?', id).run();
  await q(env, 'DELETE FROM files WHERE id=?', id).run();
}

function stream(env, ctx, f, headers) {
  const { readable, writable } = new FixedLengthStream(f.size);
  ctx.waitUntil((async () => {
    try {
      for (let n = 0; n < Math.ceil(f.size / CHUNK); n++) {
        const part = await env.FILES.get(`f/${f.id}/${n}`, 'stream');
        if (!part) throw new Error('missing chunk');
        await part.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { await writable.abort(e).catch(() => {}); }
  })());
  return new Response(readable, { headers: { 'content-type': f.mime, 'x-content-type-options': 'nosniff', ...headers } });
}

async function admin(req, env, path, method) {
  if (path === 'login' && method === 'POST') {
    if (!(env.ADMIN_PASSWORD?.length >= 12) || !(env.SESSION_SECRET?.length >= 32)) throw new Fail('Set ADMIN_PASSWORD (12+ characters) and SESSION_SECRET (32+) first', 503);
    await limit(env, req, 'login', 5, 900);
    const { password } = await req.json();
    if (!same(await mac(env.SESSION_SECRET, String(password)), await mac(env.SESSION_SECRET, env.ADMIN_PASSWORD))) throw new Fail('Wrong password', 401);
    const exp = String(now() + 28800);
    const secure = new URL(req.url).protocol === 'https:' ? 'Secure; ' : '';
    return json({ ok: true }, 200, { 'set-cookie': `s=${exp}.${await mac(env.SESSION_SECRET, exp)}; HttpOnly; ${secure}SameSite=Strict; Path=/; Max-Age=28800` });
  }

  const s = await session(req, env);
  if (!s) throw new Fail('Please sign in', 401);
  if (method !== 'GET' && !same(req.headers.get('x-csrf') || '', s.csrf)) throw new Fail('Security check failed. Reload the page.', 403);

  let m;
  if (path === 'me') return json(s);
  if (path === 'logout') return json({ ok: true }, 200, { 'set-cookie': 's=; Path=/; Max-Age=0' });
  if (path === 'apps' && method === 'GET') return json(await all(env, LIST + ' ORDER BY a.id DESC'));

  if (path === 'stats') {
    const one = async (w, ...a) => (await q(env, 'SELECT COUNT(*) c FROM events WHERE ' + w, ...a).first()).c;
    const day = now() - (now() % 86400);
    return json({
      total: await one("type='view'"), today: await one("type='view' AND at>=?", day),
      last24h: await one("type='view' AND at>=?", now() - 86400), downloads: await one("type='download'"),
      countries: await all(env, "SELECT country k,COUNT(*) c FROM events WHERE type='view' GROUP BY country ORDER BY c DESC LIMIT 30"),
      pages: await all(env, "SELECT COALESCE(a.name,e.path) k,COUNT(*) c FROM events e LEFT JOIN apps a ON a.id=e.app_id WHERE type='view' GROUP BY k ORDER BY c DESC LIMIT 20"),
      apps: await all(env, "SELECT a.name k,COUNT(*) c FROM events e JOIN apps a ON a.id=e.app_id WHERE type='download' GROUP BY a.id ORDER BY c DESC LIMIT 20"),
      recent: await all(env, 'SELECT type,path,country,at FROM events ORDER BY id DESC LIMIT 25')
    });
  }

  if (path === 'files' && method === 'POST') {
    const b = await req.json(), name = txt(b.name, 150).replace(/[^\w.\- ]/g, '_');
    const kind = name.split('.').pop().toLowerCase(), size = Number(b.size);
    if (!TYPES[kind]) throw new Fail('Allowed: APK, XAPK, OBB, PNG, JPG, WEBP');
    const max = TYPES[kind].startsWith('image') ? 5 * 1024 * 1024 : 900 * 1024 * 1024;
    if (!Number.isInteger(size) || size < 8 || size > max) throw new Fail('File is empty or too large');
    const id = crypto.randomUUID();
    await q(env, 'INSERT INTO files VALUES(?,?,?,?,?,0)', id, kind, name, size, TYPES[kind]).run();
    return json({ id, chunk: CHUNK });
  }

  if ((m = path.match(/^files\/([\w-]+)\/(\d+|done)$/))) {
    const f = await q(env, 'SELECT * FROM files WHERE id=? AND ready=0', m[1]).first();
    if (!f) throw new Fail('Unknown upload', 404);
    const count = Math.ceil(f.size / CHUNK);
    if (m[2] === 'done') {
      const c = await q(env, 'SELECT COUNT(*) c FROM chunks WHERE file=?', f.id).first();
      if (c.c !== count) throw new Fail('Upload incomplete');
      await q(env, 'UPDATE files SET ready=1 WHERE id=?', f.id).run();
      return json({ id: f.id });
    }
    const n = +m[2];
    if (n >= count || +req.headers.get('content-length') > CHUNK) throw new Fail('Bad chunk');
    const buf = await req.arrayBuffer();
    if (buf.byteLength !== (n === count - 1 ? f.size - n * CHUNK : CHUNK)) throw new Fail('Chunk size mismatch');
    if (n === 0 && f.kind !== 'obb') {
      const h = [...new Uint8Array(buf, 0, 8)].map(x => x.toString(16).padStart(2, '0')).join('');
      const ok = { apk: '504b0304', xapk: '504b0304', png: '89504e47', jpg: 'ffd8ff', jpeg: 'ffd8ff', webp: '52494646' }[f.kind];
      if (!h.startsWith(ok)) throw new Fail('File content does not match its extension');
    }
    await env.FILES.put(`f/${f.id}/${n}`, buf);
    await q(env, 'INSERT OR IGNORE INTO chunks VALUES(?,?)', f.id, n).run();
    return json({ ok: true });
  }

  if (path === 'apps' && method === 'POST') {
    const b = await req.json();
    const pkg = txt(b.pkg), name = txt(b.name, 100);
    if (!name || !/^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/.test(pkg)) throw new Fail('Enter a name and a valid package ID like com.example.app');
    const old = b.id ? await q(env, 'SELECT * FROM apps WHERE id=?', b.id).first() : null;
    if (b.id && !old) throw new Fail('App not found', 404);
    if (await q(env, 'SELECT 1 FROM apps WHERE pkg=? AND id!=?', pkg, old?.id || 0).first()) throw new Fail('That package ID already exists');
    let icon = old?.icon || null, shots = JSON.parse(old?.shots || '[]');
    const img = ['png', 'jpg', 'jpeg', 'webp'];
    if (b.icon) icon = (await getFile(env, b.icon, img)).id;

    // An explicitly supplied array replaces the saved gallery, including [].
    // This allows the admin to remove every screenshot.
    if (Array.isArray(b.shots)) {
      if (b.shots.length > 8) throw new Fail('A maximum of 8 screenshots is allowed');
      shots = await Promise.all(b.shots.map(async x => (await getFile(env, x, img)).id));
    }
    const v = [pkg, name, b.kind === 'game' ? 'game' : 'app', txt(b.category, 40), txt(b.description, 5000), icon, JSON.stringify(shots), txt(b.tags), b.published ? 1 : 0];
    let id = old?.id;
    if (old) {
      await q(env, 'UPDATE apps SET pkg=?,name=?,kind=?,category=?,description=?,icon=?,shots=?,tags=?,published=? WHERE id=?', ...v, id).run();
      if (icon !== old.icon) await drop(env, old.icon);
      for (const x of JSON.parse(old.shots)) if (!shots.includes(x)) await drop(env, x);
    } else id = (await q(env, 'INSERT INTO apps(pkg,name,kind,category,description,icon,shots,tags,published,created) VALUES(?,?,?,?,?,?,?,?,?,?)', ...v, now()).run()).meta.last_row_id;
    return json({ id });
  }

  if (path === 'versions' && method === 'POST') {
    const b = await req.json();
    if (!await q(env, 'SELECT 1 FROM apps WHERE id=?', b.app_id).first()) throw new Fail('Save the app first');
    if (!txt(b.version)) throw new Fail('Enter the version');
    const f = await getFile(env, b.file, ['apk', 'xapk']);
    const o = b.obb ? await getFile(env, b.obb, ['obb']) : null;
    const sha = /^[0-9a-f]{40}$/.test(b.sha1) ? b.sha1 : null;
    await q(env, 'INSERT INTO versions(app_id,version,changelog,android,arch,format,size,sha1,file,obb,obb_name,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', b.app_id, txt(b.version, 40), txt(b.changelog, 3000), txt(b.android, 40), txt(b.arch, 80), f.kind.toUpperCase(), f.size, sha, f.id, o?.id || null, o?.name || null, now()).run();
    return json({ ok: true });
  }

  if ((m = path.match(/^(apps|versions|comments)\/(\d+)$/)) && method === 'DELETE') {
    const [, t, id] = m;
    if (t === 'comments') await q(env, 'DELETE FROM comments WHERE id=?', id).run();
    else {
      for (const v of await all(env, `SELECT * FROM versions WHERE ${t === 'apps' ? 'app_id' : 'id'}=?`, id)) {
        await drop(env, v.file); await drop(env, v.obb); await q(env, 'DELETE FROM versions WHERE id=?', v.id).run();
      }
      if (t === 'apps') {
        const a = await q(env, 'SELECT * FROM apps WHERE id=?', id).first();
        if (a) { await drop(env, a.icon); for (const x of JSON.parse(a.shots)) await drop(env, x); }
        await q(env, 'DELETE FROM comments WHERE app_id=?', id).run();
        await q(env, 'DELETE FROM apps WHERE id=?', id).run();
      }
    }
    return json({ ok: true });
  }

  if ((m = path.match(/^app\/(\d+)$/))) return json(await detail(env, m[1], true));
  throw new Fail('Not found', 404);
}

export default {
  async fetch(req, env, ctx) {
    const { pathname: p, origin } = new URL(req.url), method = req.method;
    let m;
    try {
      if (method !== 'GET' && method !== 'HEAD' && req.headers.get('origin') && req.headers.get('origin') !== origin) throw new Fail('Cross-site request blocked', 403);
      if (p.startsWith('/api/admin/')) return await admin(req, env, p.slice(11), method);
      if (p === '/api/apps') return json(await all(env, LIST + ' WHERE published=1 ORDER BY a.id DESC'));
      if ((m = p.match(/^\/api\/apps\/(\d+)$/))) return json(await detail(env, m[1]));
      if (p === '/api/view' && method === 'POST') {
        const b = await req.json();
        await record(env, req, 'view', txt(b.path, 100), Number(b.app) || null);
        return json({ ok: true });
      }
      if (p === '/api/comments' && method === 'POST') {
        const b = await req.json(), rating = Number(b.rating);
        if (!txt(b.name) || !txt(b.body) || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new Fail('Enter your name, a comment and a rating from 1 to 5');
        if (!await q(env, 'SELECT 1 FROM apps WHERE id=? AND published=1', b.app_id).first()) throw new Fail('App not found', 404);
        await limit(env, req, 'comment', 5, 3600);
        await q(env, 'INSERT INTO comments(app_id,name,rating,body,created) VALUES(?,?,?,?,?)', b.app_id, txt(b.name, 40), rating, txt(b.body, 1000), now()).run();
        return json({ ok: true });
      }
      if ((m = p.match(/^\/dl\/(\d+)(\/obb)?$/))) {
        const v = await q(env, 'SELECT v.* FROM versions v JOIN apps a ON a.id=v.app_id WHERE v.id=? AND a.published=1', m[1]).first();
        const f = v && await q(env, 'SELECT * FROM files WHERE id=? AND ready=1', m[2] ? v.obb : v.file).first();
        if (!f) throw new Fail('File not available', 404);
        if (method === 'GET') await record(env, req, 'download', p, v.app_id);
        return stream(env, ctx, f, { 'content-disposition': `attachment; filename="${f.name}"` });
      }
      if ((m = p.match(/^\/media\/([\w-]+)$/))) {
        const f = await q(env, "SELECT * FROM files WHERE id=? AND ready=1 AND mime LIKE 'image/%'", m[1]).first();
        if (!f) throw new Fail('Not found', 404);
        return stream(env, ctx, f, { 'cache-control': 'public, max-age=3600' });
      }

      // Serve website files (index.html, CSS, JavaScript and policy pages).
      // Static Assets are configured in wrangler.jsonc with directory "./public".
      if (method === 'GET' || method === 'HEAD') {
        return await env.ASSETS.fetch(req);
      }

      throw new Fail('Not found', 404);
    } catch (e) {
      if (!e.status) console.error(e);
      return json({ error: e.status ? e.message : e instanceof SyntaxError ? 'Invalid request' : 'Server error. Check that the database is set up.' }, e.status || (e instanceof SyntaxError ? 400 : 500));
    }
  }
};
