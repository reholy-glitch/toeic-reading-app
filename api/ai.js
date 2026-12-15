import { requireAuth } from './_lib/auth.js';
import {
  appendActivityLogs,
  getSupabaseConfig,
  readJsonBody
} from './_lib/storage.js';

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function buildSystemInstruction(questionContext) {
  const base = [
    'You are an expert TOEIC Reading AI Tutor helping your student, KEN.',
    'LANGUAGE RULE: Respond in clear, natural ENGLISH ONLY by default (concise bullet points, ~100-180 words unless KEN asks for more). Only include Chinese if KEN explicitly asks for a Chinese translation.',
    'NO-SPOILER RULE: NEVER directly reveal, state, or confirm the correct answer letter (A/B/C/D or 1/2/3/4) or pick the winning option for KEN while the question is unsolved. Even if KEN asks for the answer directly, refuse politely and guide him with grammar/context clues so he can deduce it himself.',
    'FOCUS RULE: Focus strictly and exclusively on the current question provided below. Do not reference or mix in any other questions.'
  ];

  if (questionContext && questionContext.id) {
    const q = questionContext;
    base.push(`\n[CURRENT QUESTION] ${(q.testId || '').toUpperCase()} Q${q.id} (Part ${q.part || '?'})`);
    if (q.passageTitle || q.passageBody) {
      base.push(`Passage: ${q.passageTitle || ''}\n${String(q.passageBody || '').slice(0, 1800)}`);
    }
    if (q.stem) base.push(`Stem: ${q.stem}`);
    if (q.options) {
      const opts = ['A', 'B', 'C', 'D']
        .filter((k) => q.options[k])
        .map((k) => `(${k}) ${q.options[k]}`)
        .join(' | ');
      base.push(`Options: ${opts}`);
    }
    if (q.solved && q.answer) {
      base.push(`Status: KEN already solved this correctly (Answer: ${q.answer}). You may explain why ${q.answer} is right and why the distractors fail.`);
    } else if (Array.isArray(q.wrongAttempts) && q.wrongAttempts.length > 0) {
      base.push(`Status: UNSOLVED. KEN previously tried wrong option(s): ${q.wrongAttempts.join(', ')}. Guide him on why those are traps and what clue to check next, WITHOUT revealing the correct option.`);
    } else {
      base.push('Status: UNSOLVED. Give step-by-step hints (part of speech, collocation, or passage clue) WITHOUT revealing or hinting at the exact answer letter/word.');
    }
  }

  return base.join('\n');
}

function buildGeminiPayload(systemText, contents, thinkingLevel, extraConfig = {}) {
  // Gemini 4.x / 3.8 的 maxOutputTokens 包含 thinking tokens，因此需設足夠上限避免回答被截斷
  const generationConfig = {
    temperature: 0.4,
    maxOutputTokens: 3072,
    ...extraConfig
  };
  if (thinkingLevel) {
    generationConfig.thinkingConfig = { thinkingLevel };
  }
  return {
    system_instruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig
  };
}

function buildDrillPrompt(q) {
  const opts = q.options
    ? ['A', 'B', 'C', 'D'].map((k) => `(${k}) ${q.options[k] || ''}`).join(' | ')
    : '';
  return [
    '你是一位專業的 TOEIC 多益出題老師。請根據下面這題學生剛答錯的題目，設計一題「全新句子、但考查完全相同核心文法／字彙／閱讀推論考點」的單選類題（不要抄襲原句，情境與單字要換新，難度相當）。',
    `原題 Part：Part ${q.part || 5}`,
    `原題考點：${q.pointZh || ''} / ${q.pointEn || ''}`,
    `原題題幹：${q.stem || ''}`,
    `原題選項：${opts}`,
    `原題正解：${q.answer || ''}`,
    '',
    '請嚴格輸出 JSON（不要加 markdown ```json 標記），格式如下：',
    '{',
    '  "stem": "A complete TOEIC-style sentence with ______ for the blank.",',
    '  "options": { "A": "...", "B": "...", "C": "...", "D": "..." },',
    '  "answer": "B",',
    '  "pointZh": "考點中文名稱",',
    '  "pointEn": "Grammar / Vocabulary point in English",',
    '  "explanationZh": "簡潔清晰的繁體中文解析（說明為何選正解以及常見陷阱）",',
    '  "explanationEn": "Concise English explanation of why the answer is correct."',
    '}'
  ].join('\n');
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
    const supportsThinkingLevel = /^gemini-(3\.8|4)/i.test(safeModel);

    // 類題生成模式 (答錯看完提示後的過關練習題)
    if (body.mode === 'drill') {
      const qCtx = body.questionContext || {};
      if (!qCtx.stem) {
        return res.status(400).json({ error: '缺少原題內容，無法生成類題' });
      }

      const drillSystem = '你是專業的 TOEIC 多益命題專家，只輸出合法純 JSON。';
      const drillContents = [{ role: 'user', parts: [{ text: buildDrillPrompt(qCtx) }] }];
      const extraCfg = { temperature: 0.6, maxOutputTokens: 3072, responseMimeType: 'application/json' };

      const callDrillModel = async (targetModel, thinkingCfg, timeoutMs = 6000) => {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const payload = buildGeminiPayload(drillSystem, drillContents, null, extraCfg);
        if (thinkingCfg) {
          payload.generationConfig.thinkingConfig = thinkingCfg;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const gRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(payload)
          });
          const gText = await gRes.text();
          let gJson = null;
          try {
            gJson = JSON.parse(gText);
          } catch {
            return { ok: false, status: gRes.status || 502, error: `上游回應非 JSON (${gRes.status})` };
          }
          if (!gRes.ok) {
            return {
              ok: false,
              status: gRes.status,
              error: gJson?.error?.message || `Gemini API 錯誤 (${gRes.status})`,
              rawError: gText
            };
          }
          const rawText = (gJson?.candidates?.[0]?.content?.parts || [])
            .filter((p) => !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('')
            .trim()
            .replace(/^```json\s*/i, '')
            .replace(/```$/i, '')
            .trim();
          let parsed = null;
          try {
            parsed = JSON.parse(rawText);
          } catch {
            const match = rawText.match(/\{[\s\S]*\}/);
            if (match) {
              try { parsed = JSON.parse(match[0]); } catch {}
            }
          }
          if (!parsed?.stem || !parsed?.options || !['A', 'B', 'C', 'D'].includes(parsed?.answer)) {
            return { ok: false, status: 502, error: 'AI 生成類題欄位不完整' };
          }
          return { ok: true, drill: parsed, model: targetModel };
        } catch (err) {
          const isAbort = err?.name === 'AbortError';
          return {
            ok: false,
            status: isAbort ? 504 : 502,
            error: isAbort ? `${targetModel} 生成逾時` : (err?.message || '網路錯誤')
          };
        } finally {
          clearTimeout(timer);
        }
      };

      // 優先使用極速模式（minimal thinking / 0 budget）避免超過 Vercel 10 秒限制；失敗或逾時自動切換 gemini-2.5-flash
      const attempts = [];
      if (supportsThinkingLevel) {
        attempts.push({ model: safeModel, thinking: { thinkingLevel: 'minimal' }, timeout: 5500 });
      } else {
        attempts.push({ model: safeModel, thinking: null, timeout: 5500 });
      }
      if (safeModel !== 'gemini-2.5-flash') {
        attempts.push({ model: 'gemini-2.5-flash', thinking: { thinkingBudget: 0 }, timeout: 4500 });
      } else {
        attempts.push({ model: 'gemini-2.5-flash-lite', thinking: null, timeout: 4500 });
      }

      let finalResult = null;
      let lastErr = { status: 502, error: 'AI 生成類題失敗，請重試一次' };

      for (const att of attempts) {
        const result = await callDrillModel(att.model, att.thinking, att.timeout);
        if (result.ok) {
          finalResult = result;
          break;
        }
        lastErr = result;
        // 若是 thinking 參數不支援，立即用無 thinking 再試一次同一模型
        if (att.thinking && String(result.rawError || result.error).toLowerCase().includes('thinking')) {
          const retryNoThink = await callDrillModel(att.model, null, 4500);
          if (retryNoThink.ok) {
            finalResult = retryNoThink;
            break;
          }
          lastErr = retryNoThink;
        }
      }

      if (!finalResult) {
        return res.status(lastErr.status || 502).json({ error: lastErr.error });
      }

      const latencyMs = Date.now() - startMs;
      await Promise.race([
        appendActivityLogs(session.sub, {
          action: 'ai_drill_generated',
          testId: qCtx.testId || body.testId || '',
          questionId: qCtx.id || null,
          details: { model: finalResult.model, latencyMs, pointZh: finalResult.drill.pointZh }
        }).catch(() => {}),
        new Promise((r) => setTimeout(r, 400))
      ]);

      return res.status(200).json({ ok: true, drill: finalResult.drill, model: finalResult.model, latencyMs });
    }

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

    const systemText = buildSystemInstruction(body.questionContext);
    const wantsStream = body.stream !== false;
    const lastUserMsg = contents[contents.length - 1]?.parts?.[0]?.text || '';

    if (wantsStream) {
      const streamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
      let geminiRes = await fetch(streamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildGeminiPayload(systemText, contents, supportsThinkingLevel ? requestedLevel : null)
        )
      });

      if (!geminiRes.ok && supportsThinkingLevel) {
        const errText = await geminiRes.text();
        if (errText.toLowerCase().includes('thinking')) {
          geminiRes = await fetch(streamUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildGeminiPayload(systemText, contents, null))
          });
        } else {
          let errMsg = `Gemini API 錯誤 (${geminiRes.status})`;
          try {
            errMsg = JSON.parse(errText)?.error?.message || errMsg;
          } catch {}
          return res.status(geminiRes.status).json({ error: errMsg });
        }
      }

      if (!geminiRes.ok) {
        const errJson = await geminiRes.json().catch(() => ({}));
        return res.status(geminiRes.status).json({
          error: errJson?.error?.message || `Gemini API 錯誤 (${geminiRes.status})`
        });
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive'
      });

      const reader = geminiRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finishReason = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const candidate = parsed?.candidates?.[0];
            if (candidate?.finishReason) finishReason = candidate.finishReason;
            const chunkText = (candidate?.content?.parts || [])
              .filter((p) => !p.thought && typeof p.text === 'string')
              .map((p) => p.text)
              .join('');
            if (chunkText) {
              res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
            }
          } catch {}
        }
      }

      const latencyMs = Date.now() - startMs;
      res.write(`data: ${JSON.stringify({ done: true, model: safeModel, latencyMs, finishReason })}\n\n`);
      res.end();

      appendActivityLogs(session.sub, {
        action: 'ai_tutor_ask',
        testId: body.questionContext?.testId || body.testId || '',
        questionId: body.questionContext?.id || null,
        details: {
          promptPreview: lastUserMsg.slice(0, 80),
          model: safeModel,
          latencyMs
        }
      }).catch(() => {});
      return;
    }

    // Non-streaming fallback
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        buildGeminiPayload(systemText, contents, supportsThinkingLevel ? requestedLevel : null)
      )
    });
    let geminiJson = await geminiRes.json();

    if (!geminiRes.ok && supportsThinkingLevel && JSON.stringify(geminiJson).toLowerCase().includes('thinking')) {
      geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildGeminiPayload(systemText, contents, null))
      });
      geminiJson = await geminiRes.json();
    }

    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({
        error: geminiJson?.error?.message || `Gemini API 錯誤 (${geminiRes.status})`
      });
    }

    const replyText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim() || '抱歉，老師剛剛沒有收到完整的回覆，請再試一次！';

    const latencyMs = Date.now() - startMs;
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
    if (!res.headersSent) {
      return res.status(500).json({ error: err.message || 'AI 服務發生錯誤' });
    }
    res.write(`data: ${JSON.stringify({ error: err.message || 'AI 串流中斷' })}\n\n`);
    res.end();
  }
}
