import { mountShell } from '../lib/nav.js';
import { PROVIDERS, getAiSettings, listModels, pickDefaultModel, normalizeBaseUrl, originFor } from '../lib/ai.js';
import { detectServer, cleanUrl, LOCAL_DEFAULT_URL, DEFAULT_MAX_CTX } from '../lib/local-ai.js';
import { SUPPORT_URL, SUPPORT_LABEL } from '../lib/support.js';
import { summarizeBackup } from '../lib/storage-admin.js';
import { RELEASES_API } from '../lib/update-config.js';
import { pendingUpdate } from '../lib/versions.js';

mountShell('settings');

if (SUPPORT_URL) {
  document.getElementById('support').href = SUPPORT_URL;
  document.getElementById('support').textContent = SUPPORT_LABEL;
  document.getElementById('support-row').hidden = false;
}

const $ = (id) => document.getElementById(id);
let settings;

const save = () => chrome.storage.local.set({ ai: settings });

// The host pattern(s) the current provider needs. Custom derives its one from
// the URL the user entered; built-in providers list theirs in PROVIDERS.
function providerOrigins(provider) {
  if (provider !== 'custom') return PROVIDERS[provider].origins;
  try {
    return settings.custom?.url ? [originFor(normalizeBaseUrl(settings.custom.url))] : [];
  } catch {
    return [];
  }
}

const customHost = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

// Is this host pattern declared optional in the manifest Chrome is running?
// If not, the extension was updated on disk but not reloaded in chrome://extensions.
function canRequest(pattern) {
  const declared = chrome.runtime.getManifest().optional_host_permissions ?? [];
  if (declared.includes(pattern)) return true;
  try {
    return declared.includes(`${new URL(pattern.replace('/*', '')).protocol}//*/*`);
  } catch {
    return false;
  }
}

function message(text, kind = '') {
  $('ai-msg').className = `msg ${kind}`;
  $('ai-msg').textContent = text;
}

function fillModels(models) {
  $('models').replaceChildren(
    ...models.map((m) => Object.assign(document.createElement('option'), { value: m.id, label: m.label })),
  );
}

async function showProvider() {
  const p = settings.provider;
  const info = PROVIDERS[p];
  const local = p === 'local';
  const custom = p === 'custom';
  $('provider-privacy').textContent = info.privacy ?? '';
  $('provider-privacy').hidden = !info.privacy;
  $('local-fields').hidden = !local;
  $('local-advanced').hidden = !local;
  $('custom-fields').hidden = !custom;
  $('key-field').hidden = !!info.keyless;
  $('key-label').textContent = info.keyOptional ? 'API key (optional)' : 'API key';
  $('key-link').hidden = !info.keyUrl;
  $('disconnect').textContent = local || custom ? 'Disconnect' : 'Remove key';
  if (local) return showLocal();
  $('key-link').href = info.keyUrl;
  $('custom-url').value = custom ? settings.custom?.url ?? '' : '';
  // Don't clear a key the user has typed but not connected yet: switching
  // providers used to wipe it, which looked like the key was ignored.
  const saved = settings.keys[p];
  $('key').placeholder = saved ? `Saved (••••${saved.slice(-4)}). Paste a new key to replace it.` : info.keyHint;
  $('model').value = settings.models[p] ?? '';
  fillModels(info.suggested.map((id) => ({ id, label: id })));
  const origins = providerOrigins(p);
  if (origins.some((origin) => !canRequest(origin))) {
    return message('Reload Outlier Lab in chrome://extensions: this version needs a host permission the running copy doesn\'t declare yet.', 'err');
  }
  const granted = origins.length ? await chrome.permissions.contains({ origins }) : false;
  if (custom && !settings.custom?.url) message('Enter the server\'s base URL and click Connect.');
  else if (custom && granted) {
    message(
      settings.models.custom
        ? `Connected to ${customHost(settings.custom.url)}.`
        : `Allowed ${customHost(settings.custom.url)}. Type the model name below.`,
      settings.models.custom ? 'ok' : '',
    );
  } else if (granted && saved) message(`Connected to ${info.label}.`, 'ok');
  else if (custom ? settings.custom?.url : saved) message(`${saved ? 'Key saved. ' : ''}Click Connect to allow the extension to reach this provider.`);
  else message('');
}

// ---------- local AI ----------

async function showLocal() {
  const l = settings.local ?? {};
  $('local-url').value = l.url ?? LOCAL_DEFAULT_URL;
  $('local-ctx').value = String(l.maxCtx ?? DEFAULT_MAX_CTX);
  $('local-think').checked = !!l.think;
  $('model').value = settings.models.local ?? '';
  fillModels(l.models ?? []);
  const granted = await chrome.permissions.contains({ origins: PROVIDERS.local.origins });
  if (l.kind && granted && settings.models.local) message(`Connected to ${l.kind === 'ollama' ? 'Ollama' : 'your local AI server'}; using ${settings.models.local}.`, 'ok');
  else message('Start Ollama or LM Studio, then click Connect.');
}

$('local-connect').addEventListener('click', async () => {
  let url;
  try {
    url = cleanUrl($('local-url').value);
  } catch (err) {
    return message(err.message, 'err');
  }
  // Must be the first await so it still counts as a user gesture.
  const granted = await chrome.permissions.request({ origins: PROVIDERS.local.origins });
  if (!granted) return message('Permission is needed to reach your local AI.', 'err');
  await chrome.runtime.sendMessage({ type: 'localAiRule' }).catch(() => {});
  message('Looking for your local AI…');
  try {
    const server = await detectServer(url);
    if (!server.models.length) return message(server.kind === 'ollama' ? 'Ollama is running but has no models yet. Pull one first, e.g. "ollama pull qwen3.5:4b" (see the setup guide).' : 'The server is running but lists no models. Load one in your AI app first.', 'err');
    const vision = Object.fromEntries(server.models.map((m) => [m.id, m.vision]));
    const thinking = Object.fromEntries(server.models.map((m) => [m.id, m.thinking]));
    settings.local = { ...(settings.local ?? {}), url: server.url, kind: server.kind, models: server.models.map(({ id, label }) => ({ id, label })), vision, thinking };
    // First time: the smallest model, which is the fastest (models are listed by size when known).
    if (!server.models.some((m) => m.id === settings.models.local)) settings.models.local = [...server.models].sort((a, b) => (a.size ?? Infinity) - (b.size ?? Infinity))[0].id;
    await save();
    await showLocal();
    const pick = server.models.find((m) => m.id === settings.models.local);
    message(`Connected to ${server.kind === 'ollama' ? 'Ollama' : 'your local AI server'}. ${server.models.length} model${server.models.length === 1 ? '' : 's'}; using ${pick.id}${pick.vision === false ? ' (it can\'t see images, so thumbnail features need another model)' : ''}.`, 'ok');
  } catch (err) {
    message(err.message, 'err');
  }
});

$('local-ctx').addEventListener('change', async (e) => {
  settings.local = { ...(settings.local ?? {}), maxCtx: Number(e.target.value) };
  await save();
});
$('local-think').addEventListener('change', async (e) => {
  settings.local = { ...(settings.local ?? {}), think: e.target.checked };
  await save();
});

$('provider').append(
  ...Object.entries(PROVIDERS).map(([id, p]) => Object.assign(document.createElement('option'), { value: id, textContent: p.label })),
);

$('provider').addEventListener('change', async (e) => {
  settings.provider = e.target.value;
  await save();
  showProvider();
});

// Save a key as soon as the field is left, so a typed key isn't lost if the
// user forgets to click Connect (or switches provider first).
$('key').addEventListener('change', async () => {
  const key = $('key').value.trim();
  if (!key) return;
  settings.keys[settings.provider] = key;
  await save();
});

for (const id of ['key', 'custom-url']) {
  $(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('connect').click();
    }
  });
}

$('connect').addEventListener('click', async () => {
  const p = settings.provider;
  const info = PROVIDERS[p];
  const key = $('key').value.trim() || settings.keys[p] || '';
  if (!key && !info.keyOptional) {
    $('key').focus();
    return message('Paste an API key first, then click Connect.', 'err');
  }

  let baseUrl = '';
  if (p === 'custom') {
    try {
      baseUrl = normalizeBaseUrl($('custom-url').value);
    } catch (err) {
      return message(err.message, 'err');
    }
  }
  const origins = p === 'custom' ? [originFor(baseUrl)] : info.origins;
  const missing = origins.find((origin) => !canRequest(origin));
  if (missing) {
    return message(`Reload Outlier Lab in chrome://extensions first: this version needs permission for ${missing}.`, 'err');
  }
  const host = p === 'custom' ? customHost(baseUrl) : customHost(origins[0].replace('/*', ''));
  message(`Waiting for Chrome's permission for ${host}…`);
  // Must be the first await so it still counts as a user gesture.
  let granted;
  try {
    granted = await chrome.permissions.request({ origins });
  } catch (err) {
    return message(`Couldn't ask Chrome for host permission: ${err.message}. Reload Outlier Lab in chrome://extensions and try again.`, 'err');
  }
  if (!granted) return message('Permission is needed to contact the provider. Click Connect again and choose Allow.', 'err');
  message(p === 'custom' ? 'Checking the server…' : 'Checking key…');

  let models = [];
  let warning = '';
  try {
    models = await listModels(p, key, { baseUrl });
  } catch (err) {
    // Some OpenAI-compatible servers don't implement /models. Keep the URL
    // and let the user type a model rather than failing the whole setup.
    if (p !== 'custom') return message(err.message, 'err');
    warning = `Saved the server, but couldn't list models (${err.message}). Type the model name below if you know it.`;
  }

  try {
    if (models.length) fillModels(models);
    if (key) settings.keys[p] = key;
    else delete settings.keys[p];
    if (p === 'custom') {
      const old = providerOrigins('custom');
      if (old.length && old[0] !== origins[0]) await chrome.permissions.remove({ origins: old }).catch(() => {});
      settings.custom = { url: baseUrl };
    }
    if (models.length && (!settings.models[p] || !models.some((m) => m.id === settings.models[p]))) {
      settings.models[p] = pickDefaultModel(p, models);
    }
    await save();
    $('key').value = '';
    await showProvider();
    if (warning) return message(warning);
    message(`Connected. ${models.length} model${models.length === 1 ? '' : 's'} available; using ${settings.models[p]}.`, 'ok');
  } catch (err) {
    message(err.message, 'err');
  }
});

$('model').addEventListener('change', async (e) => {
  settings.models[settings.provider] = e.target.value.trim();
  await save();
});

$('niche').addEventListener('change', async (e) => {
  settings.niche = e.target.value;
  await save();
});

$('disconnect').addEventListener('click', async () => {
  const p = settings.provider;
  const origins = providerOrigins(p);
  delete settings.keys[p];
  if (p === 'local') delete settings.local;
  if (p === 'custom') {
    delete settings.custom;
    delete settings.models.custom;
  }
  await save();
  if (origins.length) await chrome.permissions.remove({ origins }).catch(() => {});
  showProvider();
});

// Tracking
async function showTracking() {
  const s = await chrome.storage.local.get(['trackDaily', 'ideasRefreshedAt']);
  $('trackDaily').checked = s.trackDaily !== false;
  $('refresh-msg').textContent = s.ideasRefreshedAt
    ? `Last refreshed ${new Date(s.ideasRefreshedAt).toLocaleString()}`
    : 'Not refreshed yet';
}

$('trackDaily').addEventListener('change', (e) => chrome.storage.local.set({ trackDaily: e.target.checked }));

$('refresh').addEventListener('click', async (e) => {
  e.target.disabled = true;
  $('refresh-msg').textContent = 'Refreshing…';
  const res = await chrome.runtime.sendMessage({ type: 'refreshIdeas' });
  e.target.disabled = false;
  if (!res?.ok) {
    $('refresh-msg').textContent = res?.error ?? 'Refresh failed.';
    return;
  }
  const { updated, missing, failed } = res.data;
  await showTracking();
  $('refresh-msg').textContent += ` · ${updated} updated${missing ? `, ${missing} no longer available` : ''}${failed ? `, ${failed} failed` : ''}`;
});

// ---------- Storage & data ----------

const send = (msg) =>
  chrome.runtime.sendMessage(msg).then((res) => {
    if (!res?.ok) throw new Error(res?.error ?? 'No response from extension.');
    return res.data;
  });

const fmtBytes = (b) =>
  b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 ** 2).toFixed(1)} MB`;

function dataMessage(text, kind = 'ok') {
  $('data-msg').className = `msg ${kind}`;
  $('data-msg').textContent = text;
}

async function showUsage() {
  const u = await send({ type: 'storageUsage' });
  const detail = {
    ideas: `${u.ideas.items} ideas, ${u.ideas.snapshots} snapshots${u.ideas.unavailable ? `, ${u.ideas.unavailable} unavailable` : ''}`,
    transcripts: `${u.transcripts.items}${u.transcripts.orphans ? ` (${u.transcripts.orphans} unlinked)` : ''}`,
    lab: `${u.lab.items} item${u.lab.items === 1 ? '' : 's'}`,
    notes: `${u.notes.items} video${u.notes.items === 1 ? "" : "s"}`,
    heatmaps: `${u.heatmaps.items}${u.heatmaps.orphans ? ` (${u.heatmaps.orphans} unlinked)` : ''}`,
    explore: `${u.explore.holes} holes, ${u.explore.items} keywords`,
    ai: `${u.ai.items} lists, ${u.ideas.withAi} breakdowns`,
    watch: `${u.watch.items} channels, ${u.watch.feed} radar items`,
    webs: `${u.webs.items} webs`,
    comments: `${u.comments.items} videos`,
    projects: `${Object.keys(u.projects ?? {}).length ? u.projects.items : 0} items`,
    cache: `${u.cache.items} entries`,
    settings: `${u.settings.items} keys`,
  };
  $('usage').replaceChildren(
    ...Object.entries(detail).map(([id, text]) => {
      const tr = document.createElement('tr');
      for (const cell of [u[id].label, text, fmtBytes(u[id].bytes)]) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.append(td);
      }
      return tr;
    }),
  );
  $('usage-total').textContent = fmtBytes(u.total);
}

const DESCRIBE = {
  holes: (days) => (days ? `rabbit holes not touched in ${days} days` : 'all rabbit holes'),
  'history-older': (days) => `tracking snapshots older than ${days} days (the latest snapshot of each idea is kept)`,
  'ideas-unavailable': () => 'saved ideas whose videos were deleted or made private',
  'ideas-older': (days) => `saved ideas saved more than ${days} days ago, with their transcripts and heatmaps`,
  orphans: () => 'transcripts and heatmaps not linked to a saved idea',
  'transcripts-all': () => 'all saved transcripts',
  'heatmaps-all': () => 'all saved heatmaps',
  'ai-runs': () => 'all generated idea lists',
  'webs-all': () => 'all video webs',
  'comments-all': () => 'all saved comment research',
  'ai-breakdowns': () => 'AI breakdowns on all saved ideas',
  cache: () => 'the temporary API cache',
};

async function runCleanup(action, days = 0) {
  const what = DESCRIBE[action](days);
  if (action !== 'cache' && !confirm(`Delete ${what}? This can't be undone.`)) return;
  try {
    const n = await send({ type: 'cleanup', action, days });
    dataMessage(`Deleted ${n} item${n === 1 ? '' : 's'}: ${what}.`);
  } catch (err) {
    dataMessage(err.message, 'err');
  }
  showUsage();
}

document.querySelectorAll('[data-clean]').forEach((btn) =>
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const kind = btn.dataset.clean;
    if (kind === 'holes') {
      const days = Number($('holes-days').value);
      return runCleanup(days ? 'holes-older' : 'holes-all', days);
    }
    if (kind === 'history-older') return runCleanup(kind, Number($('history-days').value));
    if (kind === 'ideas') {
      const [action, days] = $('ideas-which').value.split(':');
      return runCleanup(action, Number(days ?? 0));
    }
    if (kind === 'extras') return runCleanup($('extras-which').value);
    if (kind === 'ai') return runCleanup($('ai-which').value);
    return runCleanup(kind);
  }),
);

$('holeRetentionDays').addEventListener('change', (e) =>
  chrome.storage.local.set({ holeRetentionDays: Number(e.target.value) }),
);

async function showLastBackup() {
  const { lastBackupAt } = await chrome.storage.local.get('lastBackupAt');
  const el = $('last-backup');
  if (!lastBackupAt) {
    el.textContent = 'No backup downloaded from this browser yet.';
    el.className = 'small warn-text';
    return;
  }
  const days = Math.floor((Date.now() - lastBackupAt) / 86_400_000);
  el.textContent = `Last backup: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`} (${new Date(lastBackupAt).toLocaleDateString()}).`;
  el.className = days > 14 ? 'small warn-text' : 'small muted';
}

$('backup').addEventListener('click', async () => {
  const backup = await send({ type: 'exportData' });
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `outlier-lab-backup-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const items = summarizeBackup(backup).reduce((n, r) => n + r.count, 0);
  dataMessage(`Backup downloaded (${items.toLocaleString()} items).`);
  showLastBackup();
});

// Restore: show what the file holds first, then merge on confirmation.
let pending = null;
function closePreview() {
  pending = null;
  $('restore-preview').hidden = true;
}
$('restore').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    const rows = summarizeBackup(backup);
    pending = backup;
    $('restore-from').textContent = `${file.name}${backup.exportedAt ? ` · made ${new Date(backup.exportedAt).toLocaleString()}` : ''}`;
    const list = $('restore-list');
    list.replaceChildren(
      ...(rows.length
        ? rows.map((r) => {
            const li = document.createElement('li');
            li.append(r.label, ' ');
            const b = document.createElement('b');
            b.textContent = r.count.toLocaleString();
            li.append(b);
            return li;
          })
        : [Object.assign(document.createElement('li'), { textContent: 'This backup is empty.' })]),
    );
    $('restore-preview').hidden = false;
    $('restore-go').focus();
    dataMessage('');
  } catch (err) {
    closePreview();
    dataMessage(err instanceof SyntaxError ? 'That file is not an Outlier Lab backup (it is not valid JSON).' : err.message, 'err');
  }
});
$('restore-cancel').addEventListener('click', closePreview);
$('restore-go').addEventListener('click', async () => {
  if (!pending) return;
  const btn = $('restore-go');
  btn.disabled = true;
  btn.textContent = 'Restoring…';
  try {
    const r = await send({ type: 'importData', backup: pending });
    const parts = [
      `${r.ideasAdded} new saved outliers`,
      `${r.projectsAdded} new projects`,
      `${r.channelsAdded} new followed channels`,
      `${r.nodes} rabbit-hole keywords merged`,
    ];
    dataMessage(`Restored: ${parts.join(', ')}. Everything else was merged, keeping the newer copy.`);
    closePreview();
  } catch (err) {
    dataMessage(err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Restore and merge';
  }
  showUsage();
});

$('wipe').addEventListener('click', async () => {
  if (!confirm('Delete ALL saved ideas, history, projects, followed channels, transcripts, your script notes, heatmaps, rabbit holes, video webs and AI results? Settings and API keys are kept.')) return;
  if (!confirm('Really delete everything? Consider downloading a backup first.')) return;
  const n = await send({ type: 'cleanup', action: 'everything' });
  dataMessage(`Deleted ${n} items.`);
  showUsage();
});

// ---------- video downloads (status only; setup is on the Downloads page) ----------
send({ type: 'companionHello' }).then((s) => {
  $('dl-status').textContent = !s.enabled ? 'Off.' : s.error ? `On, but the companion app isn't reachable: ${s.error}` : `Ready: companion ${s.version}, downloader ${s.ytdlp}${s.ffmpeg ? ', ffmpeg found' : ''}. Saves to ${s.folder}.`;
}).catch(() => {});

// ---------- version & updates ----------
async function showUpdate(info) {
  $('version').textContent = chrome.runtime.getManifest().version;
  const { updateCheckedAt } = await chrome.storage.local.get('updateCheckedAt');
  if (!RELEASES_API) {
    $('updates').querySelector('.inline').hidden = true;
    $('update-status').textContent = 'This build is updated by its install script.';
    return;
  }
  info = pendingUpdate(info, chrome.runtime.getManifest().version);
  $('update-status').textContent = info ? '' : updateCheckedAt ? `Up to date (checked ${new Date(updateCheckedAt).toLocaleString()}).` : '';
  $('update-box').replaceChildren();
  if (info) {
    const box = document.createElement('div');
    box.className = 'update-note';
    const title = document.createElement('b');
    title.textContent = `Version ${info.version} is available. Update it with the script below.`;
    const links = document.createElement('div');
    links.className = 'inline';
    links.append(Object.assign(document.createElement('a'), { href: info.url, target: '_blank', rel: 'noopener', className: 'button-link', textContent: "What's new" }));
    box.append(title, links);
    $('update-box').append(box);
  }
}
$('check-update').addEventListener('click', async (e) => {
  e.target.disabled = true;
  $('update-status').textContent = 'Checking…';
  try {
    await showUpdate(await send({ type: 'checkForUpdate' }));
  } catch (err) {
    $('update-status').textContent = `Couldn't check: ${err.message}`;
  } finally {
    e.target.disabled = false;
  }
});
showUpdate((await chrome.storage.local.get('updateAvailable')).updateAvailable ?? null);

showLastBackup();
const { archiveAfterDays = 30 } = await chrome.storage.local.get('archiveAfterDays');
$('archiveAfterDays').value = String(archiveAfterDays);
$('archiveAfterDays').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ archiveAfterDays: Number(e.target.value) });
  send({ type: 'projectsArchiveOld' }).catch(() => {});
});
const { holeRetentionDays = 180 } = await chrome.storage.local.get('holeRetentionDays');
$('holeRetentionDays').value = String(holeRetentionDays);
showUsage();

settings = await getAiSettings();
$('provider').value = settings.provider;
$('niche').value = settings.niche;
showProvider();
showTracking();
