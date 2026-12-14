import {
  ALLOWED_USERS,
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
        return res.status(200).json({ authenticated: false, allowedUsers: ALLOWED_USERS });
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
            details: { message: `使用者 ${session.sub} 登出系統` }
          }).catch(() => {});
        }
        clearSessionCookie(res);
        return res.status(200).json({ ok: true, authenticated: false });
      }

      const { username, password } = body;
      const verifiedUser = verifyCredentials(username, password);
      if (!verifiedUser) {
        return res.status(401).json({ error: '帳號或密碼錯誤（僅限 KEN 或 TEST）' });
      }

      const token = signSessionToken(verifiedUser);
      setSessionCookie(res, token);
      await appendActivityLogs(verifiedUser, {
        action: 'login',
        details: { message: `使用者 ${verifiedUser} 登入系統` }
      }).catch(() => {});

      return res.status(200).json({
        ok: true,
        authenticated: true,
        username: verifiedUser,
        token
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/auth error:', err);
    return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
  }
}
