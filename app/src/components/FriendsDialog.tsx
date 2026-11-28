import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, Search, UserPlus, X } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useMaybeSocket } from '@/lib/socket'
import type { FriendSearchResult, FriendsState, FriendUser } from '@/lib/protocol'

function Person({ user }: { user: FriendUser }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="relative shrink-0">
        <Avatar className="h-10 w-10">
          <AvatarFallback style={{ backgroundColor: user.color }} className="text-sm text-white">
            {user.nickname.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <span
          aria-hidden="true"
          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background ${user.online ? 'bg-emerald-500' : 'bg-slate-400'}`}
        />
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">{user.nickname}</div>
        <div className="truncate text-xs text-muted-foreground">@{user.username}</div>
      </div>
    </div>
  )
}

function Presence({ online }: { online: boolean }) {
  return (
    <Badge variant={online ? 'default' : 'secondary'} className={online ? 'bg-emerald-600 hover:bg-emerald-600' : ''}>
      <span className={`mr-1 h-1.5 w-1.5 rounded-full ${online ? 'bg-white' : 'bg-slate-400'}`} />
      {online ? '在线' : '离线'}
    </Badge>
  )
}

const EMPTY: FriendsState = { friends: [], incoming: [], outgoing: [] }

export function FriendsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const socket = useMaybeSocket()
  const [data, setData] = useState<FriendsState | null>(socket?.friends ?? null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FriendSearchResult[]>([])
  const [searched, setSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const next = socket?.friends ?? null
    setData(next)
    if (!next) return
    // 对方在自己的页面接受/拒绝申请时，旧搜索结果也同步关系，避免仍显示“取消申请”
    setResults((prev) => prev.map((result) => {
      const friend = next.friends.find((u) => u.id === result.id)
      const incoming = next.incoming.find((r) => r.user.id === result.id)
      const outgoing = next.outgoing.find((r) => r.user.id === result.id)
      const related = friend ?? incoming?.user ?? outgoing?.user
      return {
        ...result,
        online: related?.online ?? result.online,
        relation: friend ? 'friend' : incoming ? 'incoming' : outgoing ? 'outgoing' : 'none',
        requestId: incoming?.id ?? outgoing?.id,
      }
    }))
    setNotice('')
  }, [socket?.friends])

  const refresh = useCallback(async () => {
    const response = await api.friends()
    setData(response.friends)
  }, [])

  useEffect(() => {
    if (!open) return
    refresh().catch((e) => setError(e instanceof Error ? e.message : '好友列表加载失败'))
  }, [open, refresh])

  const changeOpen = (next: boolean) => {
    if (!next) {
      setQuery('')
      setResults([])
      setSearched(false)
      setError('')
      setNotice('')
      setBusy(null)
    }
    onOpenChange(next)
  }

  const runSearch = async (event?: FormEvent) => {
    event?.preventDefault()
    const q = query.trim()
    if (!q) return
    setSearching(true)
    setError('')
    setNotice('')
    try {
      const response = await api.searchFriends(q)
      setResults(response.users)
      setSearched(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : '搜索失败')
    } finally {
      setSearching(false)
    }
  }

  const action = async (id: string, operation: () => Promise<unknown>, message: string) => {
    setBusy(id)
    setError('')
    setNotice('')
    try {
      await operation()
      await refresh()
      if (query.trim()) {
        const response = await api.searchFriends(query.trim())
        setResults(response.users)
      }
      setNotice(message)
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy(null)
    }
  }

  const searchAction = (result: FriendSearchResult) => {
    if (result.relation === 'none') {
      return (
        <Button size="sm" className="h-10 bg-emerald-700 hover:bg-emerald-600 sm:h-9" disabled={busy === result.id} onClick={() => action(result.id, () => api.sendFriendRequest(result.id), '好友申请已发送')}>
          <UserPlus className="mr-1 h-4 w-4" /> 加好友
        </Button>
      )
    }
    if (result.relation === 'incoming' && result.requestId) {
      return (
        <Button size="sm" className="h-10 bg-emerald-700 hover:bg-emerald-600 sm:h-9" disabled={busy === result.requestId} onClick={() => action(result.requestId!, () => api.acceptFriendRequest(result.requestId!), '已添加好友')}>
          <Check className="mr-1 h-4 w-4" /> 接受申请
        </Button>
      )
    }
    if (result.relation === 'outgoing' && result.requestId) {
      return <Button size="sm" variant="outline" className="h-10 sm:h-9" disabled={busy === result.requestId} onClick={() => action(result.requestId!, () => api.cancelFriendRequest(result.requestId!), '已取消申请')}>取消申请</Button>
    }
    return <Badge variant="secondary">已是好友</Badge>
  }

  const state = data ?? EMPTY
  const onlineCount = state.friends.filter((friend) => friend.online).length

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>好友</DialogTitle>
          <DialogDescription>添加牌友，接受申请后即可查看对方的实时在线状态。</DialogDescription>
        </DialogHeader>

        <form className="flex gap-2" onSubmit={runSearch}>
          <Input
            aria-label="搜索用户名或昵称"
            className="h-11"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="输入用户名或昵称"
            maxLength={16}
          />
          <Button type="submit" className="h-11 shrink-0 bg-emerald-700 hover:bg-emerald-600" disabled={searching || !query.trim()}>
            <Search className="mr-1 h-4 w-4" /> {searching ? '搜索中' : '搜索'}
          </Button>
        </form>

        {error && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
        {notice && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">{notice}</p>}

        {searched && (
          <section aria-label="搜索结果" className="space-y-2">
            <h3 className="text-sm font-semibold">搜索结果</h3>
            {results.map((result) => (
              <div key={result.id} className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-0">
                <Person user={result} />
                <Presence online={result.online} />
                {searchAction(result)}
              </div>
            ))}
            {results.length === 0 && <p className="text-sm text-muted-foreground">没有找到匹配的用户，请检查用户名或昵称。</p>}
          </section>
        )}

        {state.incoming.length > 0 && (
          <section aria-label="收到的好友申请" className="space-y-2">
            <h3 className="text-sm font-semibold">收到的申请（{state.incoming.length}）</h3>
            {state.incoming.map((request) => (
              <div key={request.id} className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 p-2 dark:bg-amber-950/20">
                <Person user={request.user} />
                <Button size="sm" className="h-10 bg-emerald-700 hover:bg-emerald-600 sm:h-9" disabled={busy === request.id} onClick={() => action(request.id, () => api.acceptFriendRequest(request.id), '已添加好友')}>
                  <Check className="mr-1 h-4 w-4" /> 接受
                </Button>
                <Button size="sm" variant="outline" className="h-10 sm:h-9" disabled={busy === request.id} onClick={() => action(request.id, () => api.cancelFriendRequest(request.id), '已拒绝申请')}>
                  <X className="mr-1 h-4 w-4" /> 拒绝
                </Button>
              </div>
            ))}
          </section>
        )}

        {state.outgoing.length > 0 && (
          <section aria-label="发出的好友申请" className="space-y-2">
            <h3 className="text-sm font-semibold">发出的申请（{state.outgoing.length}）</h3>
            {state.outgoing.map((request) => (
              <div key={request.id} className="flex items-center gap-2 border-b pb-2 last:border-0">
                <Person user={request.user} />
                <Button size="sm" variant="ghost" className="h-10 sm:h-9" disabled={busy === request.id} onClick={() => action(request.id, () => api.cancelFriendRequest(request.id), '已取消申请')}>取消</Button>
              </div>
            ))}
          </section>
        )}

        <section aria-label="我的好友" className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">我的好友（{state.friends.length}）</h3>
            <span className="text-xs text-muted-foreground">{onlineCount} 人在线</span>
          </div>
          {!data && <p className="py-4 text-center text-sm text-muted-foreground">正在同步好友状态…</p>}
          {data && state.friends.length === 0 && <p className="rounded-md border border-dashed py-5 text-center text-sm text-muted-foreground">还没有好友，先搜索用户名发送申请吧。</p>}
          {state.friends.map((friend) => (
            <div key={friend.id} className="flex items-center gap-3 border-b pb-2 last:border-0">
              <Person user={friend} />
              <Presence online={friend.online} />
            </div>
          ))}
        </section>
      </DialogContent>
    </Dialog>
  )
}
