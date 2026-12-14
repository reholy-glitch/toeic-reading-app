import { requireAuth } from './_lib/auth.js';
import {
  appendActivityLogs,
  getSupabaseConfig,
  readJsonBody
} from './_lib/storage.js';

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function buildSystemInstruction(questionContext) {
  const base = [
    '你是一位專業、親切且擅長 TOEIC 多益閱讀（Part 5、Part 6、Part 7）高分技巧的「AI 隨堂老師」，你的學生叫做 KEN。',
    '請全程主要使用繁體中文回答（英文單字、片語、例句保留英文並附上中文解釋），語氣自然鼓勵、重點條列清楚，不要過度冗長。',
    '教學重點：1) 先直接回答 KEN 的疑問；2) 若涉及題目，清楚說明考點（詞性、時態、介系詞、連接詞、搭配詞或閱讀定位句）；3) 指出常見干擾選項的陷阱；4) 必要時給一個 10 秒速記口訣。'
  ];

  if (questionContext && questionContext.id) {
    const q = questionContext;
    base.push('\n【目前 KEN 正在查看的題目上下文】');
    base.push(`測驗：${(q.testId || '').toUpperCase()} · Q${q.id} (Part ${q.part || '?'})`);
    if (q.passageTitle || q.passageBody) {
      base.push(`閱讀文章：${q.passageTitle || ''}\n${String(q.passageBody || '').slice(0, 3500)}`);
    }
    if (q.stem) base.push(`題目題幹：${q.stem}`);
    if (q.options) {
      const opts = ['A', 'B', 'C', 'D']
        .filter((k) => q.options[k])
        .map((k) => `(${k}) ${q.options[k]}`)
        .join(' | ');
      base.push(`四個選項：${opts}`);
    }
    if (q.solved && q.answer) {
      base.push(`正確答案：${q.answer}（KEN 已答對這題）`);
    } else if (Array.isArray(q.wrongAttempts) && q.wrongAttempts.length > 0) {
      base.push(`KEN 先前選錯的選項：${q.wrongAttempts.join(', ')}（尚未作答完成，若 KEN 還沒答對，請優先引導思考線索，除非 KEN 主動要求直接看答案與解析）`);
    } else {
      base.push('KEN 尚未作答這題，請優先提供解題線索與文法思路，若 KEN 明確要求直接解析再揭曉答案。');
    }
    if (q.explanationZh) {
      base.push(`系統內建解析參考：${q.explanationZh}`);
    }
  }

  return base.join('\n');
}

export default async function handler(req, res) {
  const session = requireAuth(req, res);
  if (!session) return;

  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  const envModel = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();

  if (req.method === 'GET') {
    return res.status(200).json({
      hasServerKey: Boolean(envKey),
      defaultModel: envModel,
      supabaseEnabled: Boolean(getSupabaseConfig())
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
    const apiKey = envKey || customKey;
    if (!apiKey) {
      return res.status(400).json({
        error: '尚未設定 Gemini API Key。請於 Vercel 環境變數設定 GEMINI_API_KEY，或在下方「API 設定」面板填入您的 Key。',
        code: 'MISSING_API_KEY'
      });
    }

    const rawModel = typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : envModel;
    const safeModel = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : DEFAULT_MODEL;

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      return res.status(400).json({ error: '請輸入問題內容' });
    }

    const contents = messages
      .slice(-16)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text.slice(0, 4000) }]
      }));

    if (contents.length === 0) {
      return res.status(400).json({ error: '無效的對話訊息' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemInstruction(body.questionContext) }]
        },
        contents,
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 1200
        }
      })
    });

    const geminiJson = await geminiRes.json();
    if (!geminiRes.ok) {
      const msg = geminiJson?.error?.message || `Gemini API 錯誤 (${geminiRes.status})`;
      return res.status(geminiRes.status).json({ error: msg });
    }

    const replyText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '抱歉，老師剛剛沒有收到完整的回覆，請再試一次！';

    const lastUserMsg = contents[contents.length - 1]?.parts?.[0]?.text || '';
    await appendActivityLogs(session.sub, {
      action: 'ai_tutor_ask',
      testId: body.questionContext?.testId || body.testId || '',
      questionId: body.questionContext?.id || null,
      details: {
        promptPreview: lastUserMsg.slice(0, 80),
        model: safeModel
      }
    }).catch(() => {});

    return res.status(200).json({
      ok: true,
      reply: replyText,
      model: safeModel,
      keySource: envKey ? 'server-env' : 'client-custom'
    });
  } catch (err) {
    console.error('/api/ai error:', err);
    return res.status(500).json({ error: err.message || 'AI 服務發生錯誤' });
  }
}
