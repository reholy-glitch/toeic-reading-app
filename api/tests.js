import { requireAuth } from './_lib/auth.js';
import { getTestBank, getTestList, sanitizeId } from './_lib/storage.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = requireAuth(req, res);
  if (!session) return;

  try {
    const testId = sanitizeId(req.query?.testId || '');
    if (!testId || req.query?.list === '1') {
      const list = await getTestList();
      return res.status(200).json(list);
    }

    const bank = await getTestBank(testId);
    if (!bank) {
      return res.status(404).json({ error: `找不到測驗題庫: ${testId}` });
    }
    return res.status(200).json(bank);
  } catch (err) {
    console.error('/api/tests error:', err);
    return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
  }
}
