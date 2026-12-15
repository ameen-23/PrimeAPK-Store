(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let csrf = '', current = null, appCache = [];

function say(message, isError=false) {
  const box = $('#msg');
  box.textContent = message || '';
  box.hidden = !message;
  box.classList.toggle('error', !!isError);
}
async function api(path, method='GET', body) {
  const raw = body instanceof Blob;
  const response = await fetch('/api/admin/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {'x-csrf': csrf, ...(body && !raw ? {'content-type':'application/json'} : {})},
    body: raw ? body : (body ? JSON.stringify(body) : undefined)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
async function safe(button, task) {
  if (button) button.disabled = true;
  try { await task(); }
  catch (error) { say('Error: ' + (error?.message || 'Something went wrong.'), true); }
  finally { if (button) button.disabled = false; }
}
function setProgress(value, visible=true) {
  const bar = $('#bar');
  if (!bar) return;
  bar.hidden = !visible;
  bar.value = Math.max(0, Math.min(1, value || 0));
}
async function upload(file) {
  if (!file) throw new Error('Choose a file first.');
  const init = await api('files', 'POST', {name:file.name, size:file.size});
  if (!init || !init.id || !init.chunk) throw new Error('Upload service returned an invalid upload session.');
  const chunks = Math.ceil(file.size / init.chunk);
  for (let index=0; index<chunks; index++) {
    const start = index * init.chunk;
    const end = Math.min(start + init.chunk, file.size);
    say(`Uploading ${file.name}: ${Math.round((index/chunks)*100)}%`);
    setProgress(index/chunks);
    await api(`files/${init.id}/${index}`, 'PUT', file.slice(start, end));
  }
  setProgress(1);
  await api(`files/${init.id}/done`, 'POST');
  return init.id;
}
async function sha1(file) {
  if (file.size > 300 * 1048576) return null;
  const digest = await crypto.subtle.digest('SHA-1', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,'0')).join('');
}
const fields = ['name','pkg','kind','category','description','tags'];
function parseShots(value) {
  try { const parsed = typeof value === 'string' ? JSON.parse(value || '[]') : value; return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
}
function renderGallery() {
  const gallery = $('#shotGallery');
  const shots = parseShots(current?.shots);
  gallery.innerHTML = shots.map((id, index) => `
    <div class="shot">
      <img src="/media/${encodeURIComponent(id)}" alt="Screenshot ${index+1}" loading="lazy">
      <button class="danger" type="button" data-remove-shot="${index}">Remove</button>
    </div>`).join('');
}
async function edit(id) {
  current = id ? await api('app/' + id) : null;
  for (const key of fields) $('#'+key).value = current?.[key] ?? (key === 'kind' ? 'app' : '');
  $('#published').checked = !!current?.published;
  $('#icon').value = '';
  $('#shots').value = '';
  $('#title').textContent = current ? 'Edit: ' + current.name : 'Create an app listing';
  $('#vform').hidden = !current;
  const versions = current?.versions || [];
  const comments = current?.comments || [];
  $('#versions').innerHTML =
    versions.map(v => `<div class="app-row"><div class="app-main"><strong>${esc(v.version)} · ${esc(v.format || 'Release')}</strong><div class="app-meta">${esc(v.changelog || '')}</div></div><button class="danger" type="button" data-del="versions/${v.id}">Delete release</button></div>`).join('') +
    comments.map(c => `<div class="app-row"><div class="app-main"><strong>${esc(c.name)} · ${esc(c.rating || '')}★</strong><div class="app-meta">${esc(c.body)}</div></div><button class="danger" type="button" data-del="comments/${c.id}">Delete comment</button></div>`).join('') ||
    '<p class="hint">No releases or comments yet.</p>';
  renderGallery();
  if (current) say(`Editing ${current.name}. Existing screenshots: ${parseShots(current.shots).length}/8.`);
  else say('Ready to create a new app listing.');
  $('#editor').scrollIntoView({behavior:'smooth', block:'start'});
}
function renderApps() {
  const query = $('#appSearch').value.trim().toLowerCase();
  const filter = $('#appFilter').value;
  const shown = appCache.filter(app => {
    const matches = `${app.name || ''} ${app.pkg || ''}`.toLowerCase().includes(query);
    const state = app.published ? 'published' : 'hidden';
    return matches && (filter === 'all' || filter === state);
  });
  $('#totalApps').textContent = appCache.length;
  $('#publishedApps').textContent = appCache.filter(a => !!a.published).length;
  $('#draftApps').textContent = appCache.filter(a => !a.published).length;
  $('#apps').innerHTML = shown.map(app => `
    <div class="app-row">
      <div class="app-main">
        <strong>${esc(app.name)} <span class="status ${app.published?'published':'hidden-status'}">${app.published?'Published':'Draft / hidden'}</span></strong>
        <div class="app-meta">${esc(app.pkg)} · ${esc(app.category || 'Uncategorised')} · Downloads: ${Number(app.downloads)||0}</div>
      </div>
      <div class="actions">
        <button type="button" class="secondary" data-edit="${app.id}">Edit</button>
        <button type="button" class="danger" data-delete-app="${app.id}">Delete</button>
      </div>
    </div>`).join('') || '<p class="hint">No matching apps found.</p>';
}
async function refresh() {
  appCache = await api('apps');
  if (!Array.isArray(appCache)) throw new Error('App list response was not valid.');
  renderApps();
  say('App library refreshed.');
}
function clearForm() {
  current = null;
  for (const key of fields) $('#'+key).value = key === 'kind' ? 'app' : '';
  $('#published').checked = false;
  $('#icon').value = $('#shots').value = '';
  $('#vform').hidden = true;
  $('#title').textContent = 'Create an app listing';
  $('#shotGallery').innerHTML = '';
  $('#versions').innerHTML = '';
  say('Form cleared.');
}
$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('#go');
  await safe(button, async () => {
    const password = $('#pw').value;
    if (!password) throw new Error('Enter your admin password.');
    await api('login', 'POST', {password});
    $('#pw').value = '';
    await start(true);
  });
});
async function start(showMessage=false) {
  try {
    const session = await api('me');
    csrf = session.csrf || '';
    $('#login').hidden = true;
    $('#panel').hidden = false;
    await refresh();
    if (showMessage) say('Login successful.');
  } catch (error) {
    $('#panel').hidden = true;
    $('#login').hidden = false;
    if (showMessage) say(error.message, true);
  }
}
$('#save').addEventListener('click', event => safe(event.currentTarget, async () => {
  const name = $('#name').value.trim();
  if (!name) throw new Error('Enter an app name.');
  const body = {id:current?.id, published:$('#published').checked};
  for (const key of fields) body[key] = $('#'+key).value.trim();
  if ($('#icon').files[0]) body.icon = await upload($('#icon').files[0]);
  const existing = parseShots(current?.shots);
  const selected = [...$('#shots').files];
  if (existing.length + selected.length > 8) throw new Error(`This app has ${existing.length} screenshots. You can add only ${8-existing.length} more.`);
  const added = [];
  for (const file of selected) added.push(await upload(file));
  body.shots = [...existing, ...added];
  const saved = await api('apps', 'POST', body);
  await refresh();
  await edit(saved.id);
  say('App details saved successfully.');
  setProgress(0, false);
}));
$('#addv').addEventListener('click', event => safe(event.currentTarget, async () => {
  if (!current?.id) throw new Error('Save or select an app before adding a release.');
  const file = $('#file').files[0];
  if (!file || !$('#version').value.trim()) throw new Error('Enter a version and choose an APK or XAPK file.');
  const body = {app_id:current.id, sha1:await sha1(file), file:await upload(file)};
  if ($('#obb').files[0]) body.obb = await upload($('#obb').files[0]);
  for (const key of ['version','android','arch','changelog']) body[key] = $('#'+key).value.trim();
  await api('versions', 'POST', body);
  for (const key of ['version','android','arch','changelog','file','obb']) $('#'+key).value = '';
  await edit(current.id);
  await refresh();
  say('Release uploaded successfully.');
  setProgress(0, false);
}));
$('#apps').addEventListener('click', event => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.deleteApp;
  if (editId) safe(null, () => edit(editId));
  if (deleteId) {
    if (!confirm('Delete this app and its listing? This action cannot be undone.')) return;
    safe(null, async () => {
      await api('apps/'+deleteId, 'DELETE');
      if (String(current?.id) === String(deleteId)) clearForm();
      await refresh();
      say('App deleted.');
    });
  }
});
$('#versions').addEventListener('click', event => {
  const path = event.target.dataset.del;
  if (!path) return;
  if (!confirm('Delete this item?')) return;
  safe(null, async () => {
    await api(path, 'DELETE');
    await edit(current.id);
    await refresh();
    say('Item deleted.');
  });
});
$('#shotGallery').addEventListener('click', event => {
  const button = event.target.closest('[data-remove-shot]');
  if (!button || !current) return;
  const index = Number(button.dataset.removeShot);
  if (!Number.isInteger(index)) return;
  safe(button, async () => {
    const shots = parseShots(current.shots);
    if (index < 0 || index >= shots.length) throw new Error('Screenshot not found. Refresh the app and try again.');
    shots.splice(index, 1);
    const body = {id:current.id, published:$('#published').checked, shots};
    for (const key of fields) body[key] = $('#'+key).value.trim();
    await api('apps', 'POST', body);
    await edit(current.id);
    await refresh();
    say(shots.length ? 'Screenshot removed and saved.' : 'All screenshots removed and saved.');
  });
});
$('#newBtn').addEventListener('click', () => clearForm());
$('#cancelEdit').addEventListener('click', () => clearForm());
$('#refreshBtn').addEventListener('click', event => safe(event.currentTarget, refresh));
$('#appSearch').addEventListener('input', renderApps);
$('#appFilter').addEventListener('change', renderApps);
$('#out').addEventListener('click', event => safe(event.currentTarget, async () => {
  await api('logout', 'POST');
  csrf = '';
  current = null;
  $('#panel').hidden = true;
  $('#login').hidden = false;
  say('You have signed out.');
}));
start(false);
})();