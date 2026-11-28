// 好友关系与在线状态集成测试：双账号申请/接受、权限、取消/拒绝、实时上下线、持久化
// 用法：BRIDGEHUB_DATA=/tmp/bridgehub-friends npm run server（另一终端），然后 node friends-test.mjs
import WebSocket from 'ws'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BRIDGEHUB_URL ?? 'http://localhost:8100'
const WS = BASE.replace(/^http/, 'ws') + '/ws'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ok = (condition, label) => {
  if (!condition) throw new Error('失败：' + label)
  console.log('  ✓', label)
}
async function waitFor(fn, label, timeout = 10000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = fn()
    if (value) return value
    await sleep(80)
  }
  throw new Error('等待超时：' + label)
}
async function request(path, token, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}
async function register(username, nickname) {
  const { status, data } = await request('/api/register', null, {
    method: 'POST',
    body: JSON.stringify({ username, nickname, password: 'secret123' }),
  })
  if (status !== 200) throw new Error(data.error ?? '注册失败')
  return data
}
class FriendClient {
  constructor(token) {
    this.data = null
    this.ws = new WebSocket(`${WS}?token=${token}`)
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw))
      if (msg.t === 'friends') this.data = msg.friends
    })
  }
  close() { this.ws.close() }
}

const suffix = Math.random().toString(36).slice(2, 8)
const a = await register(`fa_${suffix}`, '好友甲' + suffix)
const b = await register(`fb_${suffix}`, '好友乙' + suffix)
const c = await register(`fc_${suffix}`, '好友丙' + suffix)
let ca
let cb
let cc
try {
  ca = new FriendClient(a.token)
  cb = new FriendClient(b.token)
  cc = new FriendClient(c.token)
  await waitFor(() => ca.data && cb.data && cc.data, '初始好友状态')
  ok(ca.data.friends.length === 0 && cb.data.incoming.length === 0, '新账号好友列表为空')
  ok((await request('/api/friends', null)).status === 401, '未登录不能读取好友列表')

  const found = await request(`/api/friends/search?q=${b.user.username}`, a.token)
  ok(found.data.users[0]?.id === b.user.id && found.data.users[0]?.relation === 'none', '按用户名搜索并返回关系状态')
  const byNickname = await request(`/api/friends/search?q=${encodeURIComponent(b.user.nickname)}`, a.token)
  ok(byNickname.data.users.some((u) => u.id === b.user.id), '按昵称搜索用户')
  const sent = await request('/api/friends/requests', a.token, { method: 'POST', body: JSON.stringify({ userId: b.user.id }) })
  ok(sent.status === 201, '发送好友申请')
  await waitFor(() => cb.data.incoming.length === 1 && ca.data.outgoing.length === 1, '双方收到申请广播')
  const requestId = cb.data.incoming[0].id
  ok(cb.data.incoming[0].user.id === a.user.id && ca.data.outgoing[0].user.id === b.user.id, '申请双方视角正确')
  ok((await request(`/api/friends/requests/${requestId}/accept`, c.token, { method: 'PUT' })).status === 400, '无关账号不能接受他人的申请')

  ok((await request(`/api/friends/requests/${requestId}/accept`, b.token, { method: 'PUT' })).status === 200, '接受好友申请')
  await waitFor(() => ca.data.friends.length === 1 && cb.data.friends.length === 1, '双方好友关系实时生效')
  ok(ca.data.friends[0].online && cb.data.friends[0].online, '双方连接时均显示在线')
  ok(ca.data.incoming.length === 0 && ca.data.outgoing.length === 0, '接受后待处理申请自动清除')
  ok((await request('/api/friends/requests', a.token, { method: 'POST', body: JSON.stringify({ userId: b.user.id }) })).status === 400, '不能重复添加好友')

  await request('/api/friends/requests', a.token, { method: 'POST', body: JSON.stringify({ userId: c.user.id }) })
  await waitFor(() => cc.data.incoming.length === 1, '第三人收到申请')
  const rejectId = cc.data.incoming[0].id
  await request(`/api/friends/requests/${rejectId}`, c.token, { method: 'DELETE' })
  await waitFor(() => ca.data.outgoing.length === 0 && cc.data.incoming.length === 0, '拒绝申请后双方状态同步')
  ok(true, '可以拒绝好友申请')
  await request('/api/friends/requests', a.token, { method: 'POST', body: JSON.stringify({ userId: c.user.id }) })
  await waitFor(() => ca.data.outgoing.length === 1, '再次发出申请')
  const cancelId = ca.data.outgoing[0].id
  await request(`/api/friends/requests/${cancelId}`, a.token, { method: 'DELETE' })
  await waitFor(() => ca.data.outgoing.length === 0 && cc.data.incoming.length === 0, '取消申请后双方状态同步')
  ok(true, '可以取消已发出的申请')

  cb.close()
  await waitFor(() => ca.data.friends[0]?.online === false, '好友断开后显示离线')
  ok(true, '断开 WebSocket 后实时显示离线')
  cb = new FriendClient(b.token)
  await waitFor(() => cb.data && ca.data.friends[0]?.online === true, '好友重连后显示在线')
  ok(true, '重新连接后实时恢复在线')

  if (process.env.BRIDGEHUB_DATA) {
    await sleep(350)
    const stored = JSON.parse(readFileSync(join(process.env.BRIDGEHUB_DATA, 'users.json'), 'utf8'))
    ok(stored.friendships.length === 1 && stored.friendRequests.length === 0, '好友关系已持久化到账号数据文件')
  }
  console.log('\n好友功能集成测试全部通过')
} finally {
  ca?.close()
  cb?.close()
  cc?.close()
}
