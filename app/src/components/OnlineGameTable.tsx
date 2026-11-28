// 联机牌桌：状态全部来自服务端推送的 ViewState，操作通过 WebSocket 发送
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { LogOut, Play, Users, Wifi, Eye, Hand, RotateCcw } from 'lucide-react'
import { VUL_LABEL, describeContract, type Seat } from '@/lib/bridge'
import { cardId, hcp, SUIT_LABEL, type CardT } from '@/lib/cards'
import { useSocket } from '@/lib/socket'
import { AuctionSection, BiddingBox, BiddingOverlay, CallInfoCard, PlayingCard, ResultCard, SEAT_CN, SeatArea, seatCallChips } from './game-ui'
import { cn } from '@/lib/utils'

const SEATS: Seat[] = ['N', 'E', 'S', 'W']
const DIR_CN: Seat[] = ['N', 'E', 'S', 'W']

export default function OnlineGameTable({ tableId, onExit }: { tableId: string; onExit: () => void }) {
  const { view, send, lastError, connected } = useSocket()
  const [infoIdx, setInfoIdx] = useState<number | null>(null) // 查看叫品含义
  const [reviewing, setReviewing] = useState(true) // v1.9.0：结算后默认停在牌面复盘，点「查看结果卡」看结果卡

  // 打开牌桌页即订阅该桌视图（未入座也可看到大厅阶段）
  useEffect(() => {
    if (connected) send({ t: 'watch', tableId })
  }, [connected, tableId, send])

  const v = view && view.tableId === tableId ? view : null

  const nsTotal = useMemo(() => (v ? v.scores.reduce((s, r) => s + r.nsScore, 0) : 0), [v])
  // 队式赛（IMP）：逐副换算后累计；双人赛（MP）：不计
  const impMode = v?.scoring === 'imp'
  const impTotal = useMemo(
    () => (impMode && v ? v.scores.reduce((s, r) => s + (r.imp ?? 0), 0) : 0),
    [impMode, v]
  )
  const boardNo = v?.boardNo
  // 进入新一副后自动回到复盘牌面并关掉含义弹卡
  useEffect(() => {
    setReviewing(true)
    setInfoIdx(null)
  }, [boardNo])

  if (!v) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        <Wifi className="mx-auto mb-2 h-6 w-6 animate-pulse" />
        正在连接牌桌…
      </div>
    )
  }

  const mySeat = v.mySeat
  const posOf = (seat: Seat): 'bottom' | 'left' | 'top' | 'right' => {
    const base = mySeat ?? 'S'
    const rel = (SEATS.indexOf(seat) - SEATS.indexOf(base) + 4) % 4
    return (['bottom', 'left', 'top', 'right'] as const)[rel]
  }

  // 桥牌规则：明手在首攻（第一张牌）打出之后才摊牌；服务端同样会据此裁剪，此处为展示侧判断
  const dummyRevealed = v.phase === 'scored' || v.trick.length > 0 || v.tricksNS + v.tricksEW > 0

  // 每个座位可见的牌
  const cardsFor = (seat: Seat): { cards: CardT[] | null; faceUp: boolean } => {
    if (v.phase === 'scored' && v.allHands) return { cards: v.allHands[seat], faceUp: true }
    if (seat === mySeat) return { cards: v.myHand, faceUp: true }
    if ((v.phase === 'play' || v.phase === 'scored') && seat === v.dummySeat && dummyRevealed && v.dummyHand) {
      return { cards: v.dummyHand, faceUp: true }
    }
    // 代打 AI 庄家：庄家的牌对我可见
    if (v.proxyOn && seat === v.proxySeat && v.proxyHand) return { cards: v.proxyHand, faceUp: true }
    return { cards: null, faceUp: false }
  }

  const legalIds = new Set(v.legalPlayIds)

  // ---------- 大厅阶段（未开始） ----------
  if (v.phase === 'lobby') {
    return (
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-lg font-bold">
            <Users className="h-5 w-5 text-emerald-700" /> {v.tableName}
            <Badge variant="outline">{v.system === 'precision' ? '精确制' : '自然制'}</Badge>
            <Badge variant="outline">{v.scoring === 'mp' ? '双人赛 · MP' : '队式赛 · IMP'}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
            {DIR_CN.map((seat) => {
              const p = v.players[seat]
              const mine = seat === mySeat
              return (
                <div key={seat} className={cn('rounded-lg border p-3', mine ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30' : p.name ? 'bg-emerald-50 dark:bg-emerald-900/30' : 'border-dashed text-muted-foreground')}>
                  <div className="font-medium">{SEAT_CN[seat]}</div>
                  <div className="mt-1 truncate">{p.name || '空位'}</div>
                  {p.name && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {p.bot ? (p.managed ? 'AI 托管' : 'AI') : p.online === false ? '离线' : '真人'}
                    </div>
                  )}
                  {p.bot && !p.managed && mySeat === null && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-6 px-2 text-[11px] text-amber-700 hover:bg-amber-50"
                      onClick={() => send({ t: 'takeover', tableId, seat })}
                    >
                      接管
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground">真人入座后任意玩家可开始；空位由 AI 自动补满，中途掉线自动 AI 托管、重连恢复。</p>
          <div className="flex gap-2">
            {mySeat === null ? (
              <Button className="bg-emerald-700 hover:bg-emerald-600" onClick={() => send({ t: 'join', tableId })}>入座</Button>
            ) : (
              <>
                <Button className="bg-amber-400 text-emerald-950 hover:bg-amber-300" onClick={() => send({ t: 'start' })}>
                  <Play className="mr-1 h-4 w-4" /> 开始牌局（AI 补位）
                </Button>
                <Button variant="outline" onClick={() => { send({ t: 'leave' }); onExit() }}>离开牌桌</Button>
              </>
            )}
            <Button variant="ghost" onClick={onExit}>返回大厅</Button>
          </div>
          {lastError && <p className="text-sm text-rose-600">{lastError}</p>}
        </CardContent>
      </Card>
    )
  }

  // ---------- 对局阶段 ----------
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="bridge-table relative h-[calc(100dvh-4.5rem)] min-h-[500px] overflow-hidden rounded-none bg-gradient-to-br from-emerald-700 via-emerald-800 to-emerald-900 p-2 shadow-inner ring-0 ring-amber-900/50 sm:h-auto sm:min-h-[800px] sm:rounded-2xl sm:p-3 sm:ring-8">
        <div className="absolute left-2 top-2 flex max-w-[62%] flex-wrap gap-1 sm:left-3 sm:top-3 sm:gap-1.5 [&>*]:max-sm:text-[10px]">
          <Badge className="bg-emerald-950/70 text-emerald-100">第 {v.boardNo}/{v.boards} 副</Badge>
          <Badge className="bg-emerald-950/70 text-emerald-100">{VUL_LABEL[v.vul]}</Badge>
          <Badge className="bg-emerald-950/70 text-emerald-100">{SEAT_CN[v.dealer]} 开叫</Badge>
          {v.difficulty && <Badge className="bg-emerald-950/70 text-emerald-100">AI 难度 · {v.difficulty === 'low' ? '低' : '高'}</Badge>}
          {v.passedOut && <Badge className="bg-amber-500 text-emerald-950">上把流局 · 已重发</Badge>}
          <Badge className="bg-emerald-950/70 text-emerald-300"><Wifi className="mr-1 h-3 w-3" />联机</Badge>
          {!mySeat && <Badge className="bg-sky-600 text-white"><Eye className="mr-1 h-3 w-3" />旁观中</Badge>}
        </div>
        <div className="absolute right-2 top-2 flex max-w-[34%] flex-wrap justify-end gap-1 sm:right-3 sm:top-3 sm:gap-1.5 [&>*]:max-sm:text-[10px]">
          <Badge variant="outline" className="border-emerald-300/40 text-emerald-100">NS {v.tricksNS} 墩</Badge>
          <Badge variant="outline" className="border-emerald-300/40 text-emerald-100">EW {v.tricksEW} 墩</Badge>
        </div>

        {SEATS.map((seat) => {
          const { cards, faceUp } = cardsFor(seat)
          return (
            <SeatArea
              key={seat}
              seat={seat}
              pos={posOf(seat)}
              player={v.players[seat]}
              cards={cards}
              faceUp={faceUp}
              cardCount={v.counts[seat]}
              active={v.turn === seat && v.phase !== 'scored'}
              userPlayTurn={v.phase === 'play' && v.myTurn && v.turn === seat}
              legalIds={legalIds}
              onPlay={(card) => send({ t: 'play', card })}
              isUser={seat === mySeat}
              isDummy={seat === v.dummySeat && v.phase === 'play'}
              hcp={seat === mySeat && v.myHand.length > 0 ? hcp(v.myHand) : null}
              onTakeover={
                !mySeat && v.players[seat].bot && !v.players[seat].managed
                  ? () => send({ t: 'takeover', tableId, seat })
                  : undefined
              }
              calls={seatCallChips(v.auction, seat, v.system)}
              onCallInfo={setInfoIdx}
              mobileReview={v.phase === 'scored' && reviewing}
            />
          )
        })}

        {/* 叫牌阶段：面板与叫牌盘锚定在自己手牌上方，全程不遮挡手牌 */}
        {v.phase === 'bidding' && (
          <BiddingOverlay>
            <AuctionSection
              auction={v.auction}
              dealer={v.dealer}
              system={v.system}
              waiting={v.myTurn && mySeat ? undefined : `等待 ${v.turn ? SEAT_CN[v.turn] : ''} 叫牌…`}
              onCallInfo={setInfoIdx}
            />
            {v.myTurn && mySeat && (
              <>
                <div className="text-center text-xs font-medium text-amber-300">轮到你叫牌</div>
                <BiddingBox auction={v.auction} seat={mySeat} onCall={(call) => send({ t: 'bid', call })} />
              </>
            )}
          </BiddingOverlay>
        )}

        <div className={cn('absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2', !(v.phase === 'scored' && v.result && !reviewing) && 'pointer-events-none')}>
          {v.phase === 'bidding' ? null : v.phase === 'scored' && v.result && !reviewing ? (
            <ResultCard
              row={v.result}
              boardNo={v.boardNo}
              boards={v.boards}
              nsTotal={nsTotal}
              gameOver={v.gameOver}
              onNext={() => send({ t: 'next' })}
              onRestart={() => send({ t: 'restart' })}
              onExit={() => { if (mySeat) send({ t: 'leave' }); else send({ t: 'unwatch' }); onExit() }}
              spectator={!mySeat}
              onReview={() => setReviewing(true)}
            />
          ) : (
            <div className="pointer-events-none flex flex-col items-center gap-2">
              <div className="flex flex-col items-center gap-2 max-sm:flex-row max-sm:flex-wrap max-sm:justify-center">
              {v.contract && (
                <div className="rounded-full bg-emerald-950/80 px-3 py-1 text-xs whitespace-nowrap text-emerald-100 shadow">
                  定约 <b className={cn((v.contract.strain === 'H' || v.contract.strain === 'D') && 'text-rose-300')}>
                    {describeContract({ ...v.contract, tricks: 0, vul: v.vul }).split(' ').slice(0, -1).join(' ')}
                  </b> · {SEAT_CN[v.contract.declarer]} 庄
                </div>
              )}
              {/* AI 同伴做庄：明手可代打本副 */}
              {v.phase === 'play' && (v.canProxy || v.proxyOn) && (
                <Button
                  size="sm"
                  variant={v.proxyOn ? 'default' : 'outline'}
                  className={cn('pointer-events-auto h-7 px-2.5 text-xs', v.proxyOn ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300' : 'border-amber-300/60 bg-emerald-950/60 text-amber-200 hover:bg-emerald-900')}
                  onClick={() => send({ t: 'proxy', on: !v.proxyOn })}
                >
                  <Hand className="mr-1 h-3 w-3" />
                  {v.proxyOn ? '交还 AI 出牌' : '代打同伴（AI 庄家）'}
                </Button>
              )}
              {/* 打牌阶段可摊牌（明牌）：开启后本副持续明放，直至收起 */}
              {v.phase === 'play' && v.contract && mySeat !== null && (mySeat === v.contract.declarer || v.players[v.contract.declarer].bot) && (
                <Button
                  size="sm"
                  variant={v.exposeOn ? 'default' : 'outline'}
                  className={cn('pointer-events-auto h-7 px-2.5 text-xs', v.exposeOn ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300' : 'border-amber-300/60 bg-emerald-950/60 text-amber-200 hover:bg-emerald-900')}
                  onClick={() => send({ t: 'expose', on: !v.exposeOn })}
                >
                  <Eye className="mr-1 h-3 w-3" />
                  {v.exposeOn ? '收起摊牌' : '摊牌（明牌）'}
                </Button>
              )}
              </div>
              <div className="trick-area relative h-[200px] w-[calc(100vw-166px)] sm:h-[316px] sm:w-[376px]">
                {v.trick.map((p) => {
                  const pos = posOf(p.seat)
                  const offset = { bottom: 'trick-bottom left-1/2 top-[58%] -translate-x-1/2', top: 'left-1/2 top-[6%] -translate-x-1/2', left: 'left-0 top-1/2 -translate-y-1/2 sm:left-[8%]', right: 'right-0 top-1/2 -translate-y-1/2 sm:right-[8%]' }[pos]
                  return (
                    <div key={cardId(p.card)} className={cn('absolute', offset)}>
                      <PlayingCard card={p.card} trick />
                    </div>
                  )
                })}
                {v.trick.length === 0 && (
                  <div className="flex h-full items-center justify-center text-center text-xs text-emerald-200/60">
                    {v.myTurn ? '轮到你出牌' : '对局进行中…'}
                  </div>
                )}
              </div>
              {/* 摊牌区：庄家手牌明放桌面（本副持续），轮到庄家手出且由我决策时可从摊牌中点选 */}
              {v.exposeOn && v.exposeHand && v.contract && (
                <div className="pointer-events-auto flex spread-h spread-sm [&>*:not(:first-child)]:ml-[var(--ovx,0px)] [&>*:not(:first-child)]:mt-[var(--ovy,0px)]">
                  {v.exposeHand.map((c) => (
                    <PlayingCard
                      key={cardId(c)}
                      card={c}
                      small
                      corner="stack"
                      playable={v.myTurn && v.turn === v.contract!.declarer && legalIds.has(cardId(c))}
                      onClick={v.myTurn && v.turn === v.contract!.declarer && legalIds.has(cardId(c)) ? () => send({ t: 'play', card: c }) : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {v.phase === 'play' && v.myTurn && (
          <div className="absolute bottom-[152px] left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-bold whitespace-nowrap text-emerald-950 shadow sm:bottom-[192px] sm:px-3 sm:text-xs">
            轮到你{v.turn !== mySeat ? (v.proxyOn && v.turn === v.proxySeat ? '（代打庄家）' : '（明手）') : ''}出牌
            {v.trick.length > 0 && ` · 必须跟出${SUIT_LABEL[v.trick[0].card.suit]}`}
          </div>
        )}

        {lastError && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-rose-600 px-3 py-1 text-xs text-white shadow">
            {lastError}
          </div>
        )}

        {/* 复盘模式（v1.9.0 默认）：最后四张牌与四家牌无限期定格，点「下一副」才继续 */}
        {v.phase === 'scored' && reviewing && (
          <div className="absolute bottom-2 left-1/2 z-20 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-emerald-950/90 px-2 py-1.5 shadow-lg">
            <span className="hidden whitespace-nowrap px-1 text-[11px] text-emerald-200/80 sm:inline">本副已暂停 · 可复盘</span>
            <Button size="sm" variant="ghost" className="h-7 px-2.5 text-xs text-emerald-100 hover:bg-emerald-800" onClick={() => setReviewing(false)}>
              查看结果卡
            </Button>
            {!mySeat ? (
              <Button size="sm" variant="ghost" className="h-7 px-2.5 text-xs text-emerald-100 hover:bg-emerald-800" onClick={() => { send({ t: 'unwatch' }); onExit() }}>
                退出旁观
              </Button>
            ) : v.gameOver ? (
              <Button size="sm" className="h-7 bg-amber-400 px-2.5 text-xs text-emerald-950 hover:bg-amber-300" onClick={() => send({ t: 'restart' })}>
                <RotateCcw className="mr-1 h-3 w-3" /> 再来一局
              </Button>
            ) : (
              <Button size="sm" className="h-7 bg-amber-400 px-2.5 text-xs text-emerald-950 hover:bg-amber-300" onClick={() => send({ t: 'next' })}>
                下一副（{v.boardNo + 1}/{v.boards}）
              </Button>
            )}
          </div>
        )}

        {/* 叫品含义弹卡 */}
        {infoIdx !== null && v.auction[infoIdx] && (
          <CallInfoCard
            auction={v.auction}
            idx={infoIdx}
            system={v.system}
            seatName={v.players[v.auction[infoIdx].seat]?.name}
            bot={v.players[v.auction[infoIdx].seat]?.bot}
            onClose={() => setInfoIdx(null)}
          />
        )}
      </div>

      <div className="space-y-3">
        <Card>
          <CardContent className="p-3">
            <div className="mb-2 text-sm font-semibold">记分板（{impMode ? 'IMP' : '复式分'}）</div>
            {v.scores.length === 0 ? (
              <p className="text-xs text-muted-foreground">每副结束后记录南北得分。</p>
            ) : (
              <div className="space-y-1 text-xs">
                {v.scores.map((r) => (
                  <div key={r.board} className="flex items-center justify-between rounded bg-muted/60 px-2 py-1">
                    <span>#{r.board} {r.contract}</span>
                    <span className="flex items-center gap-2">
                      {impMode && (
                        <span className={cn('rounded bg-background px-1.5 py-0.5 font-bold tabular-nums', (r.imp ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                          {(r.imp ?? 0) > 0 ? '+' : ''}{r.imp ?? 0} IMP
                        </span>
                      )}
                      <span className={cn('font-bold tabular-nums', r.nsScore >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                        {r.nsScore > 0 ? '+' : ''}{r.nsScore}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2 flex justify-between border-t pt-2 text-sm font-bold">
              <span>南北合计{impMode ? '（IMP）' : ''}</span>
              <span className={cn('tabular-nums', impMode && (impTotal >= 0 ? 'text-emerald-600' : 'text-rose-600'))}>
                {impMode
                  ? `${impTotal >= 0 ? '+' : ''}${impTotal} IMP`
                  : `${nsTotal >= 0 ? '+' : ''}${nsTotal}`}
              </span>
            </div>
            {impMode && (
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>累计净分</span>
                <span className="tabular-nums">{nsTotal >= 0 ? '+' : ''}{nsTotal}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" onClick={() => { if (mySeat) send({ t: 'leave' }); else send({ t: 'unwatch' }); onExit() }}>
          <LogOut className="mr-1 h-4 w-4" /> {mySeat ? '离开牌桌' : '退出旁观'}
        </Button>
      </div>
    </div>
  )
}
