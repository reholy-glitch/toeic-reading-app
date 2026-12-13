import fs from 'node:fs';
import path from 'node:path';

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!url || !key) {
  console.error('請先設定環境變數 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const dataDir = path.resolve(process.cwd(), 'data');
const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json'));

for (const file of files) {
  const payload = JSON.parse(
    fs.readFileSync(path.join(dataDir, file), 'utf8')
  );
  const res = await fetch(`${url}/rest/v1/toeic_tests?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify({
      id: payload.id,
      label: payload.label,
      question_count: Array.isArray(payload.questions)
        ? payload.questions.length
        : 0,
      passages: payload.passages || {},
      questions: payload.questions || [],
      diagnostics: payload.diagnostics || {},
      updated_at: new Date().toISOString()
    })
  });

  if (!res.ok) {
    console.error(`匯入 ${file} 失敗 (${res.status}):`, await res.text());
    process.exit(1);
  }
  console.log(`已匯入 ${payload.id} (${payload.label}) 至 Supabase toeic_tests`);
}
