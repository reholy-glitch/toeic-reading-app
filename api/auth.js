import {
  ALLOWED_USER,
  clearSessionCookie,
  getSessionFromRequest,
  setSessionCookie,
  signSessionToken,
  verifyCredentials
} from './_lib/auth.js';
import { appendActivityLogs, readJsonBody } from './_lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const session = getSessionFromRequest(req);
      if (!session) {
        return res.status(200).json({ authenticated: false, allowedUser: ALLOWED_USER });
      }
      return res.status(200).json({
        authenticated: true,
        username: session.sub
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (body.action === 'logout') {
        const session = getSessionFromRequest(req);
        if (session) {
          await appendActivityLogs(session.sub, {
            action: 'logout',
            details: { message: '使用者 KEN 登出系統' }
          }).catch(() => {});
        }
        clearSessionCookie(res);
        return res.status(200).json({ ok: true, authenticated: false });
      }

      const { username, password } = body;
      if (!verifyCredentials(username, password)) {
        return res.status(401).json({ error: '帳號必須為 KEN 且密碼正確' });
      }

      const token = signSessionToken();
      setSessionCookie(res, token);
      await appendActivityLogs(ALLOWED_USER, {
        action: 'login',
        details: { message: '使用者 KEN 登入系統' }
      }).catch(() => {});

      return res.status(200).json({
        ok: true,
        authenticated: true,
        username: ALLOWED_USER,
        token
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/auth error:', err);
    return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
  }
}
