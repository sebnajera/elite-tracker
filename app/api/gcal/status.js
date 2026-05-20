import { getRefreshToken, json, clearToken } from '../_util.js'

export default async function handler(req, res) {
  if (req.method === 'DELETE') {
    await clearToken()
    return json(res, 200, { connected: false })
  }
  const rt = await getRefreshToken()
  return json(res, 200, { connected: !!rt })
}
