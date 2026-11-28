// 联机协议：前后端共享的消息与视图类型
import type { Seat, Strain, Doubled, Vul } from './bridge'
import type { CardT, Suit } from './cards'
import type { AuctionEntry, Call, FinalContract, TrickPlay } from './game'
import type { BiddingSystem, ScoringMode, TableKind, AiDifficulty } from './data'

export type { Seat, CardT, Call, AuctionEntry, TrickPlay, FinalContract }

export interface SeatPlayerInfo {
  name: string
  bot: boolean
  color?: string
  online?: boolean
  /** 真人断线托管中（bot 为 true 但座位属于真人，不可被接管） */
  managed?: boolean
}

export interface TableSummary {
  id: string
  name: string
  kind: TableKind
  system: BiddingSystem
  scoring: ScoringMode
  boards: number
  seats: (string | null)[]
  status: 'waiting' | 'playing' | 'full'
  /** AI 牌手难度（空位补位与托管 AI） */
  difficulty?: AiDifficulty
}

export interface ScoreRowMsg {
  board: number
  contract: string
  nsScore: number
  tricksNS: number
  tricksEW: number
  /** 队式赛（IMP）模式下南北方本副所得 IMP；双人赛模式为 0/未设置 */
  imp?: number
}

/** 服务端推送给某个玩家的个性化牌局视图（只含自己能看到的牌） */
export interface ViewState {
  tableId: string
  tableName: string
  system: BiddingSystem
  scoring: ScoringMode
  boards: number
  boardNo: number
  /** 本桌 AI 难度（低/高），创建牌桌时选定 */
  difficulty?: AiDifficulty
  phase: 'lobby' | 'bidding' | 'play' | 'scored'
  dealer: Seat
  vul: Vul
  turn: Seat | null
  players: Record<Seat, SeatPlayerInfo>
  mySeat: Seat | null
  myHand: CardT[]
  dummySeat: Seat | null
  dummyHand: CardT[] | null
  /** 我是明手且庄家是纯 AI：可代打同伴（本副） */
  canProxy?: boolean
  /** 我已开启代打：proxySeat=庄家座位，proxyHand=庄家手牌（对我可见） */
  proxyOn?: boolean
  proxySeat?: Seat | null
  proxyHand?: CardT[] | null
  /** 庄家手出时开启摊牌：exposeHand=庄家剩余手牌（对全桌可见） */
  exposeOn?: boolean
  exposeHand?: CardT[] | null
  allHands: Record<Seat, CardT[]> | null
  counts: Record<Seat, number>
  auction: AuctionEntry[]
  contract: FinalContract | null
  trump: Suit | null
  trick: TrickPlay[]
  tricksNS: number
  tricksEW: number
  scores: ScoreRowMsg[]
  result: ScoreRowMsg | null
  /** 轮到我行动（叫牌或出牌，含庄家代明手） */
  myTurn: boolean
  legalPlayIds: string[]
  canStart: boolean
  gameOver: boolean
  passedOut: boolean
  msg?: string
}

// ---- 每日双人赛 ----

export interface DailyBoardStatus {
  board: number
  dealer: Seat
  vul: Vul
  hint: string
  played: boolean
  contract?: string
  nsScore?: number
  mp?: number
  maxMp?: number
}

export interface DailyLeaderboardRow {
  pairId: string
  name: string
  mp: number
  maxMp: number
  pct: number
  rank: number
  you?: boolean
}

export interface DailyLiveRow {
  name: string
  done: number
  you?: boolean
}

export interface DailyState {
  eventId: string
  date: string
  title: string
  system: BiddingSystem
  fieldSize: number
  boards: DailyBoardStatus[]
  myDone: number
  /** 完赛后的全场百分比；未完赛为 null */
  myPct: number | null
  leaderboard: DailyLeaderboardRow[]
  live: DailyLiveRow[]
}

// ---- 好友关系与在线状态 ----

export interface FriendUser {
  id: string
  username: string
  nickname: string
  color: string
  online: boolean
}

export type FriendRelation = 'friend' | 'incoming' | 'outgoing' | 'none'

export interface FriendSearchResult extends FriendUser {
  relation: FriendRelation
  requestId?: string
}

export interface FriendRequestView {
  id: string
  user: FriendUser
  createdAt: string
}

export interface FriendsState {
  friends: FriendUser[]
  incoming: FriendRequestView[]
  outgoing: FriendRequestView[]
}

// ---- 客户端 → 服务端 ----
export type ClientMsg =
  | { t: 'watch'; tableId: string }
  | { t: 'unwatch' }
  | { t: 'create'; name: string; system: BiddingSystem; scoring: ScoringMode; boards: number; kind: TableKind; difficulty?: AiDifficulty }
  | { t: 'join'; tableId: string }
  | { t: 'takeover'; tableId: string; seat: Seat }
  | { t: 'proxy'; on: boolean }
  | { t: 'expose'; on: boolean }
  | { t: 'leave' }
  | { t: 'start' }
  | { t: 'bid'; call: Call }
  | { t: 'play'; card: CardT }
  | { t: 'next' }
  | { t: 'restart' }
  | { t: 'daily' }
  | { t: 'dailyPlay'; board: number }

// ---- 服务端 → 客户端 ----
export type ServerMsg =
  | { t: 'tables'; tables: TableSummary[] }
  | { t: 'view'; view: ViewState | null }
  | { t: 'daily'; daily: DailyState }
  | { t: 'friends'; friends: FriendsState }
  | { t: 'error'; message: string }

export interface PublicUser {
  id: string
  username: string
  nickname: string
  color: string
  createdAt: string
  rating: number
  gamesPlayed: number
  bestPct: number
}

export type { Strain, Doubled }
