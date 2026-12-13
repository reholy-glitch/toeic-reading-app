import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const IS_VERCEL = Boolean(process.env.VERCEL);
const LOCAL_PROGRESS_DIR = IS_VERCEL
  ? '/tmp/toeic-reading-progress'
  : path.resolve(process.cwd(), '.data');
const LOCAL_PROGRESS_FILE = path.join(LOCAL_PROGRESS_DIR, 'progress.json');

const memoryStore = new Map();

/**
 * 取得目前的 Supabase 設定（若有環境變數則啟用雲端資料庫）。
 */
export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  if (!url || !key) return null;
  return { url, key };
}

/**
 * 判斷目前實際運作的儲存模式。
 */
export function getStorageMode() {
  if (getSupabaseConfig()) return 'supabase';
  if (IS_VERCEL) return 'memory';
  return 'local-file';
}

/**
 * 驗證識別碼格式（僅允許英數字、底線與連字號）。
 */
export function sanitizeId(raw, fallback = '') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 64);
  return /^[a-zA-Z0-9_-]+$/.test(cleaned) ? cleaned : fallback;
}

/**
 * 解析 HTTP Request Body（相容 Vercel 與本機 Node http）。
 */
export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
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
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'));
  return files
    .map((file) => {
      try {
        const data = JSON.parse(
          fs.readFileSync(path.join(DATA_DIR, file), 'utf8')
        );
        return {
          id: data.id || file.replace(/\.json$/, ''),
          label: data.label || data.id || file,
          questionCount: Array.isArray(data.questions)
            ? data.questions.length
            : 0
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * 取得測驗清單（優先讀取 Supabase，若未設定或無資料則退回本機 JSON）。
 */
export async function getTestList() {
  if (getSupabaseConfig()) {
    try {
      const rows = await supabaseFetch(
        'toeic_tests?select=id,label,question_count&order=id.asc'
      );
      if (Array.isArray(rows) && rows.length > 0) {
        return {
          source: 'supabase',
          tests: rows.map((r) => ({
            id: r.id,
            label: r.label,
            questionCount: r.question_count ?? 100
          }))
        };
      }
    } catch (err) {
      console.warn('從 Supabase 讀取測驗清單失敗，改用本機題庫:', err.message);
    }
  }
  return {
    source: 'local-json',
    tests: listLocalTests()
  };
}

/**
 * 取得單一測驗完整題庫（passages, questions, diagnostics）。
 */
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
  if (IS_VERCEL) {
    return Object.fromEntries(memoryStore.entries());
  }
  try {
    if (!fs.existsSync(LOCAL_PROGRESS_FILE)) return {};
    return JSON.parse(fs.readFileSync(LOCAL_PROGRESS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeProgressStore(store) {
  if (IS_VERCEL) {
    memoryStore.clear();
    for (const [k, v] of Object.entries(store)) {
      memoryStore.set(k, v);
    }
    return;
  }
  fs.mkdirSync(LOCAL_PROGRESS_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_PROGRESS_FILE, JSON.stringify(store, null, 2));
}

/**
 * 讀取特定使用者代碼與測驗的雲端進度。
 */
export async function getProgress(profileId, testId) {
  const pId = sanitizeId(profileId);
  const tId = sanitizeId(testId);
  if (!pId || !tId) return null;

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch(
      `toeic_progress?profile_id=eq.${encodeURIComponent(pId)}&test_id=eq.${encodeURIComponent(tId)}&select=records,retry_queue,streak,best_streak,updated_at&limit=1`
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
        updatedAt: row.updated_at
      }
    };
  }

  const store = readProgressStore();
  const key = `${pId}:${tId}`;
  return {
    storage: getStorageMode(),
    data: store[key] || null
  };
}

/**
 * 儲存特定使用者代碼與測驗的進度。
 */
export async function saveProgress(profileId, testId, payload) {
  const pId = sanitizeId(profileId);
  const tId = sanitizeId(testId);
  if (!pId || !tId) throw new Error('無效的 profileId 或 testId');

  const cleanData = {
    records:
      payload.records && typeof payload.records === 'object'
        ? payload.records
        : {},
    retryQueue: Array.isArray(payload.retryQueue) ? payload.retryQueue : [],
    streak: Number.isFinite(Number(payload.streak)) ? Number(payload.streak) : 0,
    bestStreak: Number.isFinite(Number(payload.bestStreak))
      ? Number(payload.bestStreak)
      : 0,
    updatedAt: new Date().toISOString()
  };

  if (getSupabaseConfig()) {
    await supabaseFetch('toeic_progress?on_conflict=profile_id,test_id', {
      method: 'POST',
      headers: {
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        profile_id: pId,
        test_id: tId,
        records: cleanData.records,
        retry_queue: cleanData.retryQueue,
        streak: cleanData.streak,
        best_streak: cleanData.bestStreak,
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

/**
 * 清除特定使用者代碼與測驗的進度。
 */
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
