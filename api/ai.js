import { requireAuth } from './_lib/auth.js';
import {
  appendActivityLogs,
  getSupabaseConfig,
  readJsonBody
} from './_lib/storage.js';

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function buildSystemInstruction(questionContext) {
  const base = [
    '你是專精 TOEIC 多益閱讀的「AI 隨堂老師」，學生叫 KEN。',
    '請用繁體中文回答（保留關鍵英文單字與片語），務必精簡扼要、重點條列，控制在 180 字左右（除非 KEN 要求詳細展開），以確保秒回體驗。',
    '重點包含：考點分析、關鍵字／文法結構、陷阱提醒；若 KEN 還沒答對，先給思路線索而非直接劇透答案（除非 KEN 明確要求看解答）。'
  ];

  if (questionContext && questionContext.id) {
    const q = questionContext;
    base.push(`\n【當前題目】${(q.testId || '').toUpperCase()} Q${q.id} (Part ${q.part || '?'})`);
    if (q.passageTitle || q.passageBody) {
      base.push(`文章：${q.passageTitle || ''}\n${String(q.passageBody || '').slice(0, 2000)}`);
    }
    if (q.stem) base.push(`題幹：${q.stem}`);
    if (q.options) {
      const opts = ['A', 'B', 'C', 'D']
        .filter((k) => q.options[k])
        .map((k) => `(${k}) ${q.options[k]}`)
        .join(' | ');
      base.push(`選項：${opts}`);
    }
    if (q.solved && q.answer) {
      base.push(`正解：${q.answer}（KEN 已答對）`);
    } else if (Array.isArray(q.wrongAttempts) && q.wrongAttempts.length > 0) {
      base.push(`KEN 曾選錯：${q.wrongAttempts.join(', ')}`);
    }
    if (q.explanationZh) {
      base.push(`解析參考：${q.explanationZh}`);
    }
  }

  return base.join('\n');
}

async function callGemini({ endpoint, systemText, contents, thinkingLevel }) {
  const generationConfig = {
    temperature: 0.4,
    maxOutputTokens: 750
  };
  if (thinkingLevel) {
    generationConfig.thinkingConfig = { thinkingLevel };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig
    })
  });
  const json = await res.json();
  return { res, json };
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

  const startMs = Date.now();
  try {
    const body = await readJsonBody(req);
    const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
    const apiKey = envKey || customKey;
    if (!apiKey) {
      return res.status(400).json({
        error: '尚未設定 Gemini API Key。請於 Vercel 環境變數設定 GEMINI_API_KEY，或在「⚙️ API 設定」填入您的 Key。',
        code: 'MISSING_API_KEY'
      });
    }

    const rawModel = typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : envModel;
    const safeModel = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : DEFAULT_MODEL;
    const requestedLevel = ['low', 'medium'].includes(body.thinkingLevel) ? body.thinkingLevel : 'low';
    const supportsThinkingLevel = /^gemini-(3|4)/i.test(safeModel);

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const contents = messages
      .slice(-8)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text.slice(0, 3000) }]
      }));

    if (contents.length === 0) {
      return res.status(400).json({ error: '請輸入問題內容' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const systemText = buildSystemInstruction(body.questionContext);

    let { res: geminiRes, json: geminiJson } = await callGemini({
      endpoint,
      systemText,
      contents,
      thinkingLevel: supportsThinkingLevel ? requestedLevel : null
    });

    // 若特定模型不支援 thinkingConfig，自動降級移除再重試一次
    if (!geminiRes.ok && supportsThinkingLevel && JSON.stringify(geminiJson).toLowerCase().includes('thinking')) {
      ({ res: geminiRes, json: geminiJson } = await callGemini({
        endpoint,
        systemText,
        contents,
        thinkingLevel: null
      }));
    }

    if (!geminiRes.ok) {
      const msg = geminiJson?.error?.message || `Gemini API 錯誤 (${geminiRes.status})`;
      return res.status(geminiRes.status).json({ error: msg });
    }

    const replyText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '抱歉，老師剛剛沒有收到完整的回覆，請再試一次！';

    const latencyMs = Date.now() - startMs;
    const lastUserMsg = contents[contents.length - 1]?.parts?.[0]?.text || '';
    await appendActivityLogs(session.sub, {
      action: 'ai_tutor_ask',
      testId: body.questionContext?.testId || body.testId || '',
      questionId: body.questionContext?.id || null,
      details: {
        promptPreview: lastUserMsg.slice(0, 80),
        model: safeModel,
        latencyMs
      }
    }).catch(() => {});

    return res.status(200).json({
      ok: true,
      reply: replyText,
      model: safeModel,
      latencyMs,
      keySource: envKey ? 'server-env' : 'client-custom'
    });
  } catch (err) {
    console.error('/api/ai error:', err);
    return res.status(500).json({ error: err.message || 'AI 服務發生錯誤' });
  }
}
