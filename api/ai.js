import { createHmac } from 'node:crypto';
import { requireAuth } from './_lib/auth.js';
import {
  appendActivityLogs,
  getSupabaseConfig,
  readJsonBody
} from './_lib/storage.js';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
function modelId(raw) {
  const id=String(raw||'').trim().replace(/^models\//,'');
  return !id || id==='gemini-2.5-flash' ? DEFAULT_MODEL : id;
}

function buildSystemInstruction(questionContext) {
  const base = [
    'You are an expert TOEIC Reading AI Tutor helping your student, KEN.',
    'LANGUAGE RULE: Respond in clear, natural ENGLISH ONLY by default (concise bullet points, ~100-180 words unless KEN asks for more). Only include Chinese if KEN explicitly asks for a Chinese translation.',
    'NO-SPOILER RULE: NEVER directly reveal, state, or confirm the correct answer letter (A/B/C/D or 1/2/3/4) or pick the winning option for KEN while the question is unsolved. Even if KEN asks for the answer directly, refuse politely and guide him with grammar/context clues so he can deduce it himself.',
    'OPTION RULE: Check each label against the supplied option text before referring to it. Never list all incorrect choices or eliminate the correct option. If asked to do that, explain just one trap and give a clue.',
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
    '解析請直接引用單字，勿以 A、B、C、D 或選項位置指代答案。每個選項內容必須不同。',
    ...(Array.isArray(q.previousStems) && q.previousStems.length ? [
      '學生尚未通過。請換一個情境、句型與選項，不可沿用以下題幹或只替換人名：',
      ...q.previousStems.slice(-6).map(stem=>JSON.stringify(String(stem).slice(0,600)))
    ]:[]),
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

  // Never spend owner credentials on the public demo.
  const keys = session.sub === 'KEN' ? [...new Set([
    process.env.GEMINI_API_KEY || '',
    ...(process.env.GEMINI_API_KEYS || '').split(/[\s,;]+/)
  ].map(k => k.trim()).filter(Boolean))] : [];
  const envModel = modelId(process.env.GEMINI_MODEL);

  if (req.method === 'GET') {
    return res.status(200).json({
      hasServerKey: keys.length > 0,
      serverKeyCount: keys.length,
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
    const useCustom = !keys.length && !!customKey;
    if (useCustom) keys.push(customKey);
    let apiKey = keys[0];

    async function requestGemini(url, options) {
      for (;;) {
        const left = 7900 - (Date.now() - startMs);
        if (left <= 0) throw new DOMException('Timeout', 'TimeoutError');
        const response = await fetch(url, {
          ...options,
          signal: options.signal || AbortSignal.timeout(left),
          headers: {...options.headers, 'x-goog-api-key': apiKey}
        });
        if (options.method === 'DELETE' || ![400,401,403].includes(response.status)) return response;
        const detail = await response.clone().text();
        const rejected = response.status === 401 ||
          /API_KEY_(INVALID|EXPIRED|REVOKED|SERVICE_BLOCKED|HTTP_REFERRER_BLOCKED|IP_ADDRESS_BLOCKED)|api key (not valid|expired|has been)|reported as leaked/i.test(detail);
        if (!rejected && response.status !== 403) return response;
        // Polling must use the original signer. Never rotate on quota errors.
        const next = keys[keys.indexOf(apiKey)+1];
        if (rejected && next && !(body.mode === 'drill' && body.job) && Date.now()-startMs < 7100) {
          apiKey = next;
          continue;
        }
        const error = {message:'Gemini 拒絕了金鑰或模型權限，請檢查 API 設定。'};
        if (body.mode !== 'drill') return Response.json({error}, {status:502});
        return Response.json({error, reason: rejected ? 'API_KEY_INVALID' : ''}, {status:response.status});
      }
    }
    if (!apiKey) {
      return res.status(400).json({
        error: '尚未設定 Gemini API Key。請於 Vercel 環境變數設定 GEMINI_API_KEY，或在「⚙️ API 設定」填入您的 Key。',
        code: 'MISSING_API_KEY'
      });
    }

    const rawModel = typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : envModel;
    const safeModel = modelId(rawModel);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(safeModel)) {
      return res.status(400).json({error:'模型 ID 格式不正確，請檢查 API 設定。'});
    }
    const requestedLevel = ['low', 'medium'].includes(body.thinkingLevel) ? body.thinkingLevel : 'low';
    const supportsThinkingLevel = /^gemini-(3\.8|4)/i.test(safeModel);

    // 類題生成模式 (答錯看完提示後的過關練習題)
    if (body.mode === 'drill') {
      const qCtx = body.questionContext || {};
      if (!qCtx.stem && !(body.discard && body.job)) {
        return res.status(400).json({ error: '缺少原題內容，無法生成類題' });
      }

      const endpoint='https://generativelanguage.googleapis.com/v1beta/interactions';
      const headers={'Content-Type':'application/json','x-goog-api-key':apiKey,'Api-Revision':'2026-05-20'};
      // Bind result retrieval to this profile, exercise and selected model across invocations.
      const signature=(id,started,key=apiKey)=>createHmac('sha256',key)
        .update(JSON.stringify(['toeic-drill',session.sub,qCtx.testId,qCtx.id,safeModel,id,started]))
        .digest('base64url');
      const job=body.job;
      if (job && (typeof job.id!=='string' || !/^[a-zA-Z0-9_.=-]{1,2048}$/.test(job.id) ||
          !Number.isSafeInteger(job.started) || !(apiKey=keys.find(key=>job.signature===signature(job.id,job.started,key))))) {
        return res.status(400).json({code:'STALE_JOB',error:'出題任務已失效，請重新出題。'});
      }
      if (job && startMs-job.started>600000) return res.status(410).json({error:'出題任務已過期，請重新出題。'});
      if (body.discard && job) {
        await requestGemini(endpoint+'/'+encodeURIComponent(job.id),{
          method:'DELETE',headers,signal:AbortSignal.timeout(2000)
        }).catch(()=>{});
        return res.status(200).json({discarded:true});
      }
      const callDrillModel = async (targetModel, thinkingCfg, timeoutMs, direct=false) => {
        const fields = ['stem','pointZh','pointEn','explanationZh','explanationEn'];
        const letters = ['A','B','C','D'];
        const strings = names => Object.fromEntries(names.map(name=>[name,{type:'string'}]));
        const payload = {
          model: targetModel,
          background: true,
          store: true,
          input: buildDrillPrompt(qCtx),
          response_format: {
            type:'text', mime_type:'application/json',
            schema:{
              type:'object', required:[...fields,'answer','options'],
              properties:{
                ...strings(fields),answer:{type:'string',enum:letters},
                options:{type:'object',required:letters,properties:strings(letters)}
              }
            }
          }
        };
        if (thinkingCfg) payload.generation_config = {thinking_level:thinkingCfg.thinkingLevel};
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          // If background interactions reject authentication, use the same
          // model and credential with the standard content generation API.
          const gRes = direct ? await requestGemini(
            'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(targetModel)+':generateContent',{
              method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},
              signal:controller.signal,
              body:JSON.stringify({
                contents:[{role:'user',parts:[{text:payload.input}]}],
                generationConfig:{responseMimeType:'application/json',maxOutputTokens:3072}
              })
            }) : await requestGemini(job ? endpoint+'/'+encodeURIComponent(job.id) : endpoint, {
            method:job?'GET':'POST', headers, signal:controller.signal,
            body:job ? undefined : JSON.stringify(payload)
          });
          const gText = await gRes.text();
          let gJson = null;
          try {
            gJson = JSON.parse(gText);
          } catch {
            return { ok: false, status: gRes.ok ? 502 : gRes.status, error: `上游回應非 JSON (${gRes.status})` };
          }
          if (!gRes.ok) {
            return {
              ok: false,
              status: gRes.status,
              error: gJson?.error?.message || `Gemini API 錯誤 (${gRes.status})`,
              rawError: gText
            };
          }
          const id=direct ? null : (job?.id || gJson.id);
          if (['in_progress','queued','pending'].includes(gJson.status) && id) {
            const started=job?.started || startMs;
            return {ok:true,pending:true,job:{id,started,signature:signature(id,started)}};
          }
          if (id && /^[-a-zA-Z0-9_.=]+$/.test(id)) {
            // Best effort: an interrupted client or unavailable upstream may leave a stored interaction.
            await requestGemini(endpoint+'/'+encodeURIComponent(id),{
              method:'DELETE', headers, signal:AbortSignal.timeout(550)
            }).catch(()=>{});
          }
          if (gJson.status && gJson.status!=='completed') {
            return {ok:false,status:502,error:gJson.error?.message || 'Gemini 任務未完成 ('+gJson.status+')'};
          }
          const parts=direct ? (gJson?.candidates?.[0]?.content?.parts || []) :
            (gJson?.steps || []).filter(step=>step.type==='model_output').flatMap(step=>step.content||[]);
          const rawText = parts
            .filter(p => !p.thought && (!p.type || p.type==='text') && typeof p.text === 'string')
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
          if (!parsed?.stem || !letters.every(k=>typeof parsed?.options?.[k]==='string' && parsed.options[k].trim()) ||
              !letters.includes(parsed?.answer)) {
            return { ok: false, status: 502, error: 'AI 生成類題欄位不完整' };
          }
          return { ok: true, drill: parsed, model: gJson.model || targetModel };
        } catch (err) {
          const isAbort = err?.name === 'AbortError';
          return {
            ok: false,
            status: isAbort ? 504 : 502,
            error: isAbort ? `${targetModel} 背景服務連線逾時` : '網路錯誤'
          };
        } finally {
          clearTimeout(timer);
        }
      };

      // Keep every attempt on the selected model, with time left for logging.
      const remaining = () => 7900 - (Date.now()-startMs);
      const thinking = supportsThinkingLevel ? {thinkingLevel:requestedLevel} : null;
      let direct = !job && body.direct===true;
      let finalResult = await callDrillModel(safeModel, thinking, Math.max(1, remaining()), direct);
      if (!direct && !job && !finalResult.ok && thinking && finalResult.status===400 &&
          /thinking/i.test(finalResult.rawError || finalResult.error) && remaining()>800) {
        finalResult = await callDrillModel(safeModel, null, remaining());
      }
      if (!direct && finalResult.status===401 && remaining()>800) {
        direct=true;
        finalResult=await callDrillModel(safeModel,null,remaining(),true);
      }
      if (!finalResult.ok) {
        const status=finalResult.status||502;
        const rejected=status===401 || status===403 || /API_KEY_INVALID|API key (not valid|expired)/i.test(finalResult.rawError||'');
        // Keep provider authentication errors distinct from an expired app session.
        if(rejected) return res.status(502).json({
          code:'GEMINI_AUTH',model:safeModel,providerStatus:status,
          error:'Gemini 拒絕了'+(useCustom?'自訂':'伺服器')+' API Key 的請求（'+status+'）。請確認金鑰有效，且專案可使用所選模型。'
        });
        return res.status(status).json({error:finalResult.error,model:safeModel,direct});
      }

      if (finalResult.pending) {
        return res.status(202).json({pending:true,model:safeModel,job:finalResult.job});
      }
      const latencyMs = Date.now() - (job?.started || startMs);
      await Promise.race([
        appendActivityLogs(session.sub, {
          action: 'ai_drill_generated',
          testId: qCtx.testId || body.testId || '',
          questionId: qCtx.id || null,
          details: { model: finalResult.model, latencyMs, pointZh: finalResult.drill.pointZh }
        }).catch(() => {}),
        new Promise((r) => setTimeout(r, 400))
      ]);

      return res.status(200).json({ ok: true, drill: finalResult.drill, model: finalResult.model, direct, latencyMs });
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
      const streamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:streamGenerateContent?alt=sse`;
      let geminiRes = await requestGemini(streamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildGeminiPayload(systemText, contents, supportsThinkingLevel ? requestedLevel : null)
        )
      });

      if (!geminiRes.ok && supportsThinkingLevel) {
        const errText = await geminiRes.text();
        if (errText.toLowerCase().includes('thinking')) {
          geminiRes = await requestGemini(streamUrl, {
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
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`;
    let geminiRes = await requestGemini(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        buildGeminiPayload(systemText, contents, supportsThinkingLevel ? requestedLevel : null)
      )
    });
    let geminiJson = await geminiRes.json();

    if (!geminiRes.ok && supportsThinkingLevel && JSON.stringify(geminiJson).toLowerCase().includes('thinking')) {
      geminiRes = await requestGemini(endpoint, {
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
      keySource: customKey ? 'client-custom' : 'server-env'
    });
  } catch (err) {
    console.error('/api/ai error:', err.name);
    if (!res.headersSent) {
      return res.status(500).json({ error: err.name === 'TimeoutError' ? 'Gemini 回應逾時' : 'AI 服務發生錯誤' });
    }
    res.write(`data: ${JSON.stringify({ error: 'AI 串流中斷' })}\n\n`);
    res.end();
  }
}
