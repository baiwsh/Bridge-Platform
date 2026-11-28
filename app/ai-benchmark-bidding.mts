// 叫牌质量量化对照（v1.9.1）
// 用法：npx tsx ai-benchmark-bidding.mts [副数]
// 同一批固定种子的牌，四家分别用「旧叫牌引擎 chooseBidBasic」与「增强版 chooseBid」完成拍卖，
// 然后都用同一个（增强版）打牌引擎打完，比较定约得分——隔离出叫牌水平的差异。
import { dealHands, type CardT } from './src/lib/cards'
import {
  chooseBid, chooseBidBasic, choosePlay, auctionOver, getContract,
  legalPlays, nextSeat, partnerOf, trickWinner,
  type AuctionEntry, type TrickPlay,
} from './src/lib/game'
import { seatPartnership, contractScore, boardVul, boardDealer, type Seat, type Suit } from './src/lib/bridge'
import type { BiddingSystem } from './src/lib/data'

const BOARDS = Number(process.argv[2] ?? 300)

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type BidEngine = (hand: CardT[], auction: AuctionEntry[], seat: Seat, system: BiddingSystem, ctx: { vul: ReturnType<typeof boardVul>; scoring: 'mp'; boardNo: number }) => ReturnType<typeof chooseBid>

/** 用指定叫牌引擎完成拍卖并打完，返回庄家方得分与定约信息 */
function playBoard(hands: Record<Seat, CardT[]>, system: BiddingSystem, boardNo: number, engine: BidEngine) {
  const auction: AuctionEntry[] = []
  let turn: Seat = boardDealer(boardNo)
  for (let i = 0; i < 40 && !auctionOver(auction); i++) {
    const call = engine(hands[turn], auction, turn, system, { vul: boardVul(boardNo), scoring: 'mp', boardNo })
    auction.push({ seat: turn, call })
    turn = nextSeat(turn)
  }
  const contract = getContract(auction)
  if (!contract) return null
  const trump: Suit | null = contract.strain === 'NT' ? null : (contract.strain as Suit)
  const declarer = contract.declarer
  const dummy = partnerOf(declarer)
  const declarerSideSeats = new Set<Seat>([declarer, dummy])

  const h: Record<Seat, CardT[]> = { N: [...hands.N], E: [...hands.E], S: [...hands.S], W: [...hands.W] }
  const played: CardT[] = []
  const trickHistory: TrickPlay[][] = []
  let lead: Seat = nextSeat(declarer)
  let decTricks = 0
  for (let t = 0; t < 13; t++) {
    const trick: TrickPlay[] = []
    let seat: Seat = lead
    for (let k = 0; k < 4; k++) {
      const partnerHand = declarerSideSeats.has(seat) ? h[seat === declarer ? dummy : declarer] : null
      const ctx = {
        played, history: trickHistory, declarer, strain: contract.strain,
        vul: boardVul(boardNo), scoring: 'mp' as const, tricksNS: 0, tricksEW: 0, boardNo,
        ...(partnerHand ? { partnerHand } : {}),
      }
      const card = choosePlay(h[seat], trick, trump, seat, ctx)
      const legal = legalPlays(h[seat], trick)
      const chosen = legal.some((c) => c.suit === card.suit && c.rank === card.rank) ? card : legal[0]
      h[seat] = h[seat].filter((c) => !(c.suit === chosen.suit && c.rank === chosen.rank))
      trick.push({ seat, card: chosen })
      played.push(chosen)
      seat = nextSeat(seat)
    }
    const winner = trickWinner(trick, trump)
    if (seatPartnership(winner) === seatPartnership(declarer)) decTricks++
    trickHistory.push(trick)
    lead = winner
  }
  const scored = contractScore({ level: contract.level, strain: contract.strain, doubled: contract.doubled, declarer, tricks: decTricks, vul: boardVul(boardNo) })
  const need = 6 + contract.level
  const isGame = (contract.strain === 'NT' && contract.level >= 3) || ((contract.strain === 'H' || contract.strain === 'S') && contract.level >= 4) || contract.level >= 5
  return {
    score: scored.score,
    made: decTricks >= need,
    isGame,
    isSlam: contract.level >= 6,
    contract: `${contract.level}${contract.strain}${contract.doubled === 'none' ? '' : contract.doubled}`,
  }
}

interface Stat { total: number; n: number; made: number; games: number; slams: number; slamMade: number; doubled: number; wins: number; losses: number }
const stat = (): Stat => ({ total: 0, n: 0, made: 0, games: 0, slams: 0, slamMade: 0, doubled: 0, wins: 0, losses: 0 })

const oldS = stat()
const newS = stat()
let paired = 0
let pairedDiff = 0

for (let b = 1; b <= BOARDS; b++) {
  const hands = dealHands(mulberry32(1000 + b))
  const system: BiddingSystem = b % 2 === 0 ? 'precision' : 'natural'
  const rOld = playBoard(hands, system, b, chooseBidBasic)
  const rNew = playBoard(hands, system, b, chooseBid)
  if (!rOld || !rNew) continue
  for (const [r, s] of [[rOld, oldS], [rNew, newS]] as const) {
    s.total += r.score
    s.n++
    if (r.made) s.made++
    if (r.isGame) s.games++
    if (r.isSlam) { s.slams++; if (r.made) s.slamMade++ }
    if (r.contract.includes('X')) s.doubled++
  }
  paired++
  pairedDiff += rNew.score - rOld.score
  if (rNew.score > rOld.score) newS.wins++
  else if (rNew.score < rOld.score) newS.losses++
}

const avg = (s: Stat) => (s.total / s.n).toFixed(1)
const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`
console.log(`\n===== 叫牌质量对照：${BOARDS} 副固定牌（同一打牌引擎，仅叫牌不同）=====`)
console.log(`                      旧引擎        新引擎`)
console.log(`  庄家方均分        : ${avg(oldS).padStart(8)}    ${avg(newS).padStart(8)}   (配对均差 ${(pairedDiff / paired).toFixed(1)})`)
console.log(`  定约完成率        : ${pct(oldS.made, oldS.n).padStart(8)}    ${pct(newS.made, newS.n).padStart(8)}`)
console.log(`  成局率            : ${pct(oldS.games, oldS.n).padStart(8)}    ${pct(newS.games, newS.n).padStart(8)}`)
console.log(`  满贯叫出/做成     : ${oldS.slams}/${oldS.slamMade}       ${newS.slams}/${newS.slamMade}`)
console.log(`  含加倍的定约      : ${String(oldS.doubled).padStart(8)}    ${String(newS.doubled).padStart(8)}`)
console.log(`  逐副胜负          :  新胜 ${newS.wins} / 负 ${newS.losses} / 平 ${paired - newS.wins - newS.losses}`)
const ok = pairedDiff > 0 && newS.made / newS.n >= oldS.made / oldS.n
console.log(`\n  结论：${ok ? '✓ 新叫牌引擎整体收益更高' : '✘ 未体现收益，需复盘叫牌策略'}`)
if (!ok) process.exit(1)
