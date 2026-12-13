import {
  deleteProgress,
  getProgress,
  readJsonBody,
  sanitizeId,
  saveProgress
} from './_lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const profileId = sanitizeId(req.query?.profileId || '');
      const testId = sanitizeId(req.query?.testId || '');
      if (!profileId || !testId) {
        return res
          .status(400)
          .json({ error: '缺少或無效的 profileId 或 testId' });
      }
      const result = await getProgress(profileId, testId);
      return res.status(200).json(result);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const profileId = sanitizeId(body.profileId || '');
      const testId = sanitizeId(body.testId || '');
      if (!profileId || !testId) {
        return res
          .status(400)
          .json({ error: '缺少或無效的 profileId 或 testId' });
      }
      const result = await saveProgress(profileId, testId, body);
      return res.status(200).json(result);
    }

    if (req.method === 'DELETE') {
      const profileId = sanitizeId(req.query?.profileId || '');
      const testId = sanitizeId(req.query?.testId || '');
      if (!profileId || !testId) {
        return res
          .status(400)
          .json({ error: '缺少或無效的 profileId 或 testId' });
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
