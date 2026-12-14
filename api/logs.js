import { requireAuth } from './_lib/auth.js';
import {
  appendActivityLogs,
  getActivityLogs,
  readJsonBody
} from './_lib/storage.js';

export default async function handler(req, res) {
  const session = requireAuth(req, res);
  if (!session) return;

  try {
    if (req.method === 'GET') {
      const result = await getActivityLogs(session.sub, {
        limit: req.query?.limit,
        testId: req.query?.testId
      });
      return res.status(200).json(result);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const entries = Array.isArray(body.logs) ? body.logs : [body];
      const result = await appendActivityLogs(session.sub, entries);
      return res.status(200).json(result);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/logs error:', err);
    return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
  }
}
