import { useEffect } from 'react'
import { useSWRConfig } from 'swr'
import { recordDailyLogin } from '@/api/player'
import { useAuth } from '@/contexts/useAuth'
import { loginBonusSWRKey } from '@/lib/loginBonus'

// タブに戻ったときに呼び直す最短の間隔。日付が変わったかどうかはサーバーが判定する
const REVISIT_INTERVAL_MS = 30 * 60 * 1000

/**
 * ゲームを開いた日をサーバーに記録する。サーバーはゲーム内の日付が変わって最初の 1 回だけ書き込む。
 * プレイヤーを作り終えてから呼ぶため、enabled はプレイヤー情報を読み込めたときに true にする。
 */
export function useDailyLogin(enabled: boolean) {
  const { session } = useAuth()
  const accessToken = session?.access_token ?? null
  const userId = session?.user.id ?? null
  const { mutate } = useSWRConfig()

  useEffect(() => {
    if (!enabled || !accessToken || !userId) {
      return
    }

    let lastRecordedAt = 0

    const record = () => {
      lastRecordedAt = Date.now()
      // 記録に失敗してもゲームは続けられるので、エラーは表示しない
      recordDailyLogin(accessToken)
        // 日付が変わって最初の記録のあとは、ログインボーナスの受け取り待ちを読み直す
        .then((result) => (result.isFirstLoginToday ? mutate(loginBonusSWRKey(userId)) : undefined))
        .catch(() => undefined)
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRecordedAt >= REVISIT_INTERVAL_MS) {
        record()
      }
    }

    record()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [enabled, accessToken, userId, mutate])
}
