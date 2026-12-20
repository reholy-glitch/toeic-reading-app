import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const IS_VERCEL = Boolean(process.env.VERCEL);
const LOCAL_DIR = IS_VERCEL
  ? '/tmp/toeic-reading-progress'
  : path.resolve(process.cwd(), '.data');
const LOCAL_PROGRESS_FILE = path.join(LOCAL_DIR, 'progress.json');
const LOCAL_LOGS_FILE = path.join(LOCAL_DIR, 'activity_logs.json');

const memoryProgressStore = new Map();
const memoryLogsStore = [];

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  if (!url || !key) return null;
  return { url, key };
}

export function getStorageMode() {
  if (getSupabaseConfig()) return 'supabase';
  if (IS_VERCEL) return 'memory';
  return 'local-file';
}

export function sanitizeId(raw, fallback = '') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 64);
  return /^[a-zA-Z0-9_-]+$/.test(cleaned) ? cleaned : fallback;
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

async function supabaseFetch(endpoint, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Supabase 未設定');

  const res = await fetch(`${cfg.url}/rest/v1/${endpoint}`, {
    ...options,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase API 錯誤 (${res.status}): ${errText}`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function readLocalTestFile(testId) {
  const safeId = sanitizeId(testId);
  if (!safeId) return null;
  const filePath = path.join(DATA_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function listLocalTests() {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((file) => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
        return {
          id: data.id || file.replace(/\.json$/, ''),
          label: data.label || data.id || file,
          questionCount: Array.isArray(data.questions) ? data.questions.length : 0
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function getTestList() {
  if (getSupabaseConfig()) {
    try {
      const rows = await supabaseFetch(
        'toeic_tests?select=id,label,question_count&order=id.asc'
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const tests = rows.map(r=>({
          id:r.id,label:r.label,questionCount:r.question_count ?? 100
        }));
        const bundled = listLocalTests().filter(t=>!tests.some(item=>item.id===t.id));
        return {
          source:bundled.length ? 'supabase+local-json' : 'supabase',
          tests:[...tests,...bundled].sort((a,b)=>a.id.localeCompare(b.id))
        };
      }
    } catch (err) {
      console.warn('從 Supabase 讀取測驗清單失敗，改用本機題庫:', err.message);
    }
  }
  return { source: 'local-json', tests: listLocalTests() };
}

export async function getTestBank(testId) {
  const safeId = sanitizeId(testId);
  if (!safeId) return null;

  if (getSupabaseConfig()) {
    try {
      const rows = await supabaseFetch(
        `toeic_tests?id=eq.${encodeURIComponent(safeId)}&select=id,label,passages,questions,diagnostics&limit=1`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        return { source: 'supabase', ...rows[0] };
      }
    } catch (err) {
      console.warn(`從 Supabase 讀取 ${safeId} 失敗，改用本機題庫:`, err.message);
    }
  }

  const local = readLocalTestFile(safeId);
  return local ? { source: 'local-json', ...local } : null;
}

function readProgressStore() {
  if (IS_VERCEL) return Object.fromEntries(memoryProgressStore.entries());
  try {
    if (!fs.existsSync(LOCAL_PROGRESS_FILE)) return {};
    return JSON.parse(fs.readFileSync(LOCAL_PROGRESS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeProgressStore(store) {
  if (IS_VERCEL) {
    memoryProgressStore.clear();
    for (const [k, v] of Object.entries(store)) memoryProgressStore.set(k, v);
    return;
  }
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_PROGRESS_FILE, JSON.stringify(store, null, 2));
}

export async function getProgress(profileId, testId) {
  const pId = sanitizeId(profileId);
  const tId = sanitizeId(testId);
  if (!pId || !tId) return null;

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch(
      `toeic_progress?profile_id=eq.${encodeURIComponent(pId)}&test_id=eq.${encodeURIComponent(tId)}&select=records,retry_queue,streak,best_streak,ui_state,updated_at&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      return { storage: 'supabase', data: null };
    }
    const row = rows[0];
    return {
      storage: 'supabase',
      data: {
        records: row.records || {},
        retryQueue: Array.isArray(row.retry_queue) ? row.retry_queue : [],
        streak: Number(row.streak) || 0,
        bestStreak: Number(row.best_streak) || 0,
        uiState: row.ui_state && typeof row.ui_state === 'object' ? row.ui_state : {},
        updatedAt: row.updated_at
      }
    };
  }

  const store = readProgressStore();
  return {
    storage: getStorageMode(),
    data: store[`${pId}:${tId}`] || null
  };
}

function sanitizeDraft(draft) {
  if (!draft || typeof draft !== 'object') return null;
  const clean = {};
  for (const key of ['qid','cursor','wrongCount','keystrokes','combo','maxCombo','wpm','elapsed']) {
    clean[key] = Math.min(key==='elapsed' ? 86400000 : 100000,Math.max(0,Math.floor(Number(draft[key])||0)));
  }
  if(Array.isArray(draft.wordLengths)){
    clean.wordLengths=draft.wordLengths.slice(0,4096).map(n=>Number.isInteger(n)?Math.max(0,Math.min(256,n)):0);
    clean.finished=draft.finished===true;
  }
  clean.errors = Array.isArray(draft.errors)
    ? draft.errors.slice(0,4096).filter(i=>Number.isInteger(i) && i>=0 && i<clean.cursor) : [];
  return clean;
}

export async function saveProgress(profileId, testId, payload) {
  const pId = sanitizeId(profileId);
  const tId = sanitizeId(testId);
  if (!pId || !tId) throw new Error('無效的 profileId 或 testId');

  const uiState = payload.uiState && typeof payload.uiState === 'object'
    ? {
        filter: String(payload.uiState.filter || 'all').slice(0, 20),
        mode: String(payload.uiState.mode || 'focus').slice(0, 20),
        currentId: Number(payload.uiState.currentId) || 101,
        savedAt: Math.min(Date.now()+60000,Math.max(0,Number(payload.uiState.savedAt)||0)),
        draft: sanitizeDraft(payload.uiState.draft),
        gameMode: ['mario','pokemon'].includes(payload.uiState.gameMode) ? payload.uiState.gameMode : null,
        otherDraft: sanitizeDraft(payload.uiState.otherDraft),
        runner: Boolean(payload.uiState.runner),
        readingPracticeMode: ['full','compact','stem'].includes(payload.uiState.readingPracticeMode)
          ? payload.uiState.readingPracticeMode : 'full',
        readPassages: Array.isArray(payload.uiState.readPassages)
          ? payload.uiState.readPassages.filter(id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)).slice(0,100) : [],
        typingMode: Boolean(payload.uiState.typingMode),
        typingSound: payload.uiState.typingSound !== false,
        bestWpm: Math.max(0, Number(payload.uiState.bestWpm) || 0),
        maxCombo: Math.max(0, Number(payload.uiState.maxCombo) || 0),
        battle: Object.fromEntries(Object.entries({
          charge:100, xp:1e9, wins:1e8, best:1e8, flags:255, day:1e6, days:1e6
        }).map(([key,limit]) => [key, Math.min(limit, Math.max(0, Math.floor(Number(payload.uiState.battle?.[key]) || 0)))])),
        pikaInPokeball: Boolean(payload.uiState.pikaInPokeball),
        uiZoom: Math.min(160, Math.max(75, Number(payload.uiState.uiZoom) || 100))
      }
    : {};

  const cleanData = {
    records: payload.records && typeof payload.records === 'object' ? payload.records : {},
    retryQueue: Array.isArray(payload.retryQueue) ? payload.retryQueue : [],
    streak: Number.isFinite(Number(payload.streak)) ? Number(payload.streak) : 0,
    bestStreak: Number.isFinite(Number(payload.bestStreak)) ? Number(payload.bestStreak) : 0,
    uiState,
    updatedAt: new Date().toISOString()
  };

  if (getSupabaseConfig()) {
    await supabaseFetch('toeic_progress?on_conflict=profile_id,test_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        profile_id: pId,
        test_id: tId,
        records: cleanData.records,
        retry_queue: cleanData.retryQueue,
        streak: cleanData.streak,
        best_streak: cleanData.bestStreak,
        ui_state: cleanData.uiState,
        updated_at: cleanData.updatedAt
      })
    });
    return { storage: 'supabase', data: cleanData };
  }

  const store = readProgressStore();
  store[`${pId}:${tId}`] = cleanData;
  writeProgressStore(store);
  return { storage: getStorageMode(), data: cleanData };
}

export async function deleteProgress(profileId, testId) {
  const pId = sanitizeId(profileId);
  const tId = sanitizeId(testId);
  if (!pId || !tId) throw new Error('無效的 profileId 或 testId');

  if (getSupabaseConfig()) {
    await supabaseFetch(
      `toeic_progress?profile_id=eq.${encodeURIComponent(pId)}&test_id=eq.${encodeURIComponent(tId)}`,
      { method: 'DELETE' }
    );
    return { storage: 'supabase', deleted: true };
  }

  const store = readProgressStore();
  delete store[`${pId}:${tId}`];
  writeProgressStore(store);
  return { storage: getStorageMode(), deleted: true };
}

function readLocalLogs() {
  if (IS_VERCEL) return [...memoryLogsStore];
  try {
    if (!fs.existsSync(LOCAL_LOGS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LOCAL_LOGS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLogs(logs) {
  const trimmed = logs.slice(-2000);
  if (IS_VERCEL) {
    memoryLogsStore.length = 0;
    memoryLogsStore.push(...trimmed);
    return;
  }
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_LOGS_FILE, JSON.stringify(trimmed, null, 2));
}

export async function appendActivityLogs(profileId, entries) {
  const pId = sanitizeId(profileId, 'KEN');
  const normalized = (Array.isArray(entries) ? entries : [entries])
    .filter((e) => e && typeof e.action === 'string')
    .map((e) => ({
      profile_id: pId,
      action: String(e.action).trim().slice(0, 64),
      test_id: sanitizeId(e.testId || '', '') || null,
      question_id: Number.isFinite(Number(e.questionId)) ? Number(e.questionId) : null,
      details: e.details && typeof e.details === 'object' ? e.details : {},
      created_at: e.createdAt && !Number.isNaN(Date.parse(e.createdAt))
        ? new Date(e.createdAt).toISOString()
        : new Date().toISOString()
    }));

  if (normalized.length === 0) {
    return { storage: getStorageMode(), inserted: 0 };
  }

  if (getSupabaseConfig()) {
    await supabaseFetch('toeic_activity_logs', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(normalized)
    });
    return { storage: 'supabase', inserted: normalized.length };
  }

  const existing = readLocalLogs();
  existing.push(...normalized);
  writeLocalLogs(existing);
  return { storage: getStorageMode(), inserted: normalized.length };
}

export async function getActivityLogs(profileId, { limit = 150, testId = '' } = {}) {
  const pId = sanitizeId(profileId, 'KEN');
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  const safeTestId = sanitizeId(testId || '', '');

  if (getSupabaseConfig()) {
    let query = `toeic_activity_logs?profile_id=eq.${encodeURIComponent(pId)}&order=created_at.desc&limit=${safeLimit}`;
    if (safeTestId) {
      query += `&test_id=eq.${encodeURIComponent(safeTestId)}`;
    }
    const rows = await supabaseFetch(query);
    return {
      storage: 'supabase',
      logs: Array.isArray(rows) ? rows : []
    };
  }

  const all = readLocalLogs()
    .filter((item) => item.profile_id === pId && (!safeTestId || item.test_id === safeTestId))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, safeLimit);

  return { storage: getStorageMode(), logs: all };
}
