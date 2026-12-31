'use strict';

/**
 * 自动登录状态机。verify 必须请求受保护接口，login 返回新 Token。
 * token 有效则直接复用；token 为空/失效且存在密码时，静默登录并再次校验。
 */
async function ensureAuthenticated({ token, password, login, verify }) {
  if (typeof verify !== 'function') throw new TypeError('verify is required');
  if (token) {
    try {
      await verify(token);
      return { token, relogin: false, verified: true };
    } catch (err) {
      if (!password) throw err;
    }
  }
  if (!password) throw new Error('尚未登录');
  if (typeof login !== 'function') throw new Error('缺少自动登录能力');
  const fresh = await login();
  if (!fresh) throw new Error('登录响应中未找到 Token');
  await verify(fresh);
  return { token: fresh, relogin: true, verified: true };
}

module.exports = { ensureAuthenticated };
