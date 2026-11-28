// 账号与令牌存储：scrypt 密码散列 + JSON 文件持久化
// 说明：演示级实现。生产环境建议换 SQLite/PostgreSQL，并加限流、邮箱验证等。
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DATA_DIR = process.env.BRIDGEHUB_DATA ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
const DB_FILE = join(DATA_DIR, 'users.json')

export interface ServerUser {
  id: string
  username: string
  nickname: string
  color: string
  passwordHash: string // scrypt:salt:hash
  createdAt: string
  rating: number
  gamesPlayed: number
  bestPct: number
}

interface Session {
  token: string
  userId: string
  expiresAt: number
}

interface FriendRequest {
  id: string
  fromId: string
  toId: string
  createdAt: string
}

interface Friendship {
  a: string
  b: string
  createdAt: string
}

interface Db {
  users: ServerUser[]
  sessions: Session[]
  friendRequests: FriendRequest[]
  friendships: Friendship[]
}

const AVATAR_COLORS = ['#e11d48', '#0ea5e9', '#f59e0b', '#8b5cf6', '#10b981', '#f97316', '#d946ef', '#22d3ee']

let db: Db = { users: [], sessions: [], friendRequests: [], friendships: [] }

function load() {
  try {
    const stored = JSON.parse(readFileSync(DB_FILE, 'utf-8')) as Partial<Db>
    db = {
      users: stored.users ?? [],
      sessions: stored.sessions ?? [],
      friendRequests: stored.friendRequests ?? [],
      friendships: stored.friendships ?? [],
    }
  } catch {
    db = { users: [], sessions: [], friendRequests: [], friendships: [] }
  }
}

let saveTimer: NodeJS.Timeout | null = null
function save() {
  // 简单防抖写盘
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    mkdirSync(DATA_DIR, { recursive: true })
    const tmp = DB_FILE + '.tmp'
    writeFileSync(tmp, JSON.stringify(db, null, 1))
    renameSync(tmp, DB_FILE)
  }, 200)
}

function hashPassword(pw: string, salt?: string): string {
  const s = salt ?? randomBytes(16).toString('hex')
  const h = scryptSync(pw, s, 32).toString('hex')
  return `scrypt:${s}:${h}`
}

function verifyPassword(pw: string, stored: string): boolean {
  const [algo, salt, h] = stored.split(':')
  if (algo !== 'scrypt' || !salt || !h) return false
  const test = scryptSync(pw, salt, 32)
  const ref = Buffer.from(h, 'hex')
  return test.length === ref.length && timingSafeEqual(test, ref)
}

export function publicUser(u: ServerUser) {
  const { passwordHash, ...rest } = u
  return rest
}

export function registerUser(username: string, nickname: string, password: string): { user?: ServerUser; error?: string } {
  const name = username.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,16}$/.test(name)) return { error: '用户名需为 3–16 位字母、数字或下划线' }
  if (password.length < 6) return { error: '密码至少 6 位' }
  if (db.users.some((u) => u.username === name)) return { error: '该用户名已被注册' }
  const user: ServerUser = {
    id: 'u-' + randomBytes(6).toString('hex'),
    username: name,
    nickname: nickname.trim() || name,
    color: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
    rating: 1200,
    gamesPlayed: 0,
    bestPct: 0,
  }
  db.users.push(user)
  save()
  return { user }
}

/**
 * v1.9.0：修改昵称。昵称允许中文，1–16 个字符（按 Unicode 码点计），
 * 去掉控制字符与尖括号（避免桌名/日志里出现换行或标签）；不要求唯一。
 */
export function updateNickname(userId: string, raw: string): { user?: ServerUser; error?: string } {
  const u = db.users.find((x) => x.id === userId)
  if (!u) return { error: '账号不存在' }
  const nickname = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
  const len = [...nickname].length
  if (len < 1 || len > 16) return { error: '昵称需为 1–16 个字符' }
  u.nickname = nickname
  save()
  return { user: u }
}

export function loginUser(username: string, password: string): { user?: ServerUser; error?: string } {
  const u = db.users.find((x) => x.username === username.trim().toLowerCase())
  if (!u) return { error: '账号不存在，请先注册' }
  if (!verifyPassword(password, u.passwordHash)) return { error: '密码不正确' }
  return { user: u }
}

export function createSession(userId: string): string {
  const token = randomBytes(24).toString('hex')
  db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now())
  db.sessions.push({ token, userId, expiresAt: Date.now() + 30 * 24 * 3600 * 1000 })
  save()
  return token
}

export function userByToken(token: string | undefined): ServerUser | null {
  if (!token) return null
  const s = db.sessions.find((x) => x.token === token && x.expiresAt > Date.now())
  if (!s) return null
  return db.users.find((u) => u.id === s.userId) ?? null
}

export function bumpGamesPlayed(userId: string) {
  const u = db.users.find((x) => x.id === userId)
  if (u) {
    u.gamesPlayed += 1
    save()
  }
}

/** 赛事完赛结算：参赛数 +1，刷新最佳百分比 */
export function recordEventResult(userId: string, pct: number) {
  const u = db.users.find((x) => x.id === userId)
  if (!u) return
  u.gamesPlayed += 1
  u.bestPct = Math.max(u.bestPct, Math.round(pct * 10) / 10)
  save()
}

// ---------------------------------------------------------------------------
// 好友关系：申请需对方接受；关系与账号保存在同一 JSON，沿用原子写盘与备份

export type PresenceLookup = (userId: string) => boolean

function friendView(u: ServerUser, isOnline: PresenceLookup) {
  return { id: u.id, username: u.username, nickname: u.nickname, color: u.color, online: isOnline(u.id) }
}

function areFriends(a: string, b: string) {
  return db.friendships.some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a))
}

/** 按用户名或昵称搜索，只返回好友功能所需的公开字段与双方关系 */
export function searchFriendUsers(userId: string, rawQuery: string, isOnline: PresenceLookup) {
  const q = rawQuery.trim().toLowerCase().slice(0, 16)
  if (!q) return []
  return db.users
    .filter((u) => u.id !== userId && (u.username.includes(q) || u.nickname.toLowerCase().includes(q)))
    .slice(0, 8)
    .map((u) => {
      const incoming = db.friendRequests.find((r) => r.fromId === u.id && r.toId === userId)
      const outgoing = db.friendRequests.find((r) => r.fromId === userId && r.toId === u.id)
      return {
        ...friendView(u, isOnline),
        relation: areFriends(userId, u.id) ? 'friend' : incoming ? 'incoming' : outgoing ? 'outgoing' : 'none',
        requestId: incoming?.id ?? outgoing?.id,
      }
    })
}

function requestView(r: FriendRequest, fromIncoming: boolean, isOnline: PresenceLookup) {
  const otherId = fromIncoming ? r.fromId : r.toId
  const other = db.users.find((u) => u.id === otherId)
  return other ? { id: r.id, user: friendView(other, isOnline), createdAt: r.createdAt } : null
}

/** 某个用户的完整好友视图；在线状态由 WebSocket 连接集合实时计算 */
export function friendData(userId: string, isOnline: PresenceLookup) {
  const friends = db.friendships
    .filter((f) => f.a === userId || f.b === userId)
    .map((f) => db.users.find((u) => u.id === (f.a === userId ? f.b : f.a)))
    .filter((u): u is ServerUser => !!u)
    .map((u) => friendView(u, isOnline))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.nickname.localeCompare(b.nickname, 'zh-CN'))
  const incoming = db.friendRequests
    .filter((r) => r.toId === userId)
    .map((r) => requestView(r, true, isOnline))
    .filter((r) => r !== null)
  const outgoing = db.friendRequests
    .filter((r) => r.fromId === userId)
    .map((r) => requestView(r, false, isOnline))
    .filter((r) => r !== null)
  return { friends, incoming, outgoing }
}

export function sendFriendRequest(fromId: string, toId: string): { error?: string } {
  if (fromId === toId) return { error: '不能添加自己为好友' }
  const target = db.users.find((u) => u.id === toId)
  if (!target) return { error: '该用户不存在' }
  if (areFriends(fromId, toId)) return { error: '你们已经是好友了' }
  if (db.friendRequests.some((r) => r.fromId === fromId && r.toId === toId)) return { error: '好友申请已发送，请等待对方处理' }
  if (db.friendRequests.some((r) => r.fromId === toId && r.toId === fromId)) return { error: '对方已向你发出申请，请直接接受' }
  if (db.friendRequests.filter((r) => r.fromId === fromId).length >= 50) return { error: '待处理申请过多，请先取消部分申请' }
  db.friendRequests.push({ id: 'fr-' + randomBytes(6).toString('hex'), fromId, toId, createdAt: new Date().toISOString() })
  save()
  return {}
}

export function acceptFriendRequest(userId: string, requestId: string): { error?: string } {
  const request = db.friendRequests.find((r) => r.id === requestId)
  if (!request || request.toId !== userId) return { error: '好友申请不存在或已处理' }
  db.friendRequests = db.friendRequests.filter((r) => r.id !== requestId)
  if (!areFriends(request.fromId, request.toId)) {
    db.friendships.push({ a: request.fromId, b: request.toId, createdAt: new Date().toISOString() })
  }
  save()
  return {}
}

/** 接收方可拒绝，发送方可取消；其他账号无权操作 */
export function cancelFriendRequest(userId: string, requestId: string): { error?: string } {
  const request = db.friendRequests.find((r) => r.id === requestId)
  if (!request || (request.fromId !== userId && request.toId !== userId)) return { error: '好友申请不存在或已处理' }
  db.friendRequests = db.friendRequests.filter((r) => r.id !== requestId)
  save()
  return {}
}

load()
