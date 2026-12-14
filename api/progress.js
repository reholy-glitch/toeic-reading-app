import { requireAuth } from './_lib/auth.js';
import {
  deleteProgress,
  getProgress,
  readJsonBody,
  sanitizeId,
  saveProgress
} from './_lib/storage.js';

export default async function handler(req, res) {
  const session = requireAuth(req, res);
  if (!session) return;
  const profileId = session.sub; // 單一使用者固定為 KEN

  try {
    if (req.method === 'GET') {
      const testId = sanitizeId(req.query?.testId || '');
      if (!testId) {
        return res.status(400).json({ error: '缺少或無效的 testId' });
      }
      const result = await getProgress(profileId, testId);
      return res.status(200).json(result);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const testId = sanitizeId(body.testId || '');
      if (!testId) {
        return res.status(400).json({ error: '缺少或無效的 testId' });
      }
      const result = await saveProgress(profileId, testId, body);
      return res.status(200).json(result);
    }

    if (req.method === 'DELETE') {
      const testId = sanitizeId(req.query?.testId || '');
      if (!testId) {
        return res.status(400).json({ error: '缺少或無效的 testId' });
      }
      const result = await deleteProgress(profileId, testId);
      return res.status(200).json(result);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/progress error:', err);
    return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
  }
}
