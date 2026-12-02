import { useEffect } from 'react'
import { recordDailyLogin } from '@/api/player'
import { useAuth } from '@/contexts/useAuth'

// タブに戻ったときに呼び直す最短の間隔。日付が変わったかどうかはサーバーが判定する
const REVISIT_INTERVAL_MS = 30 * 60 * 1000

/**
 * ゲームを開いた日をサーバーに記録する。サーバーはゲーム内の日付が変わって最初の 1 回だけ書き込む。
 * プレイヤーを作り終えてから呼ぶため、enabled はプレイヤー情報を読み込めたときに true にする。
 */
export function useDailyLogin(enabled: boolean) {
  const { session } = useAuth()
  const accessToken = session?.access_token ?? null

  useEffect(() => {
    if (!enabled || !accessToken) {
      return
    }

    let lastRecordedAt = 0

    const record = () => {
      lastRecordedAt = Date.now()
      // 記録に失敗してもゲームは続けられるので、エラーは表示しない
      recordDailyLogin(accessToken).catch(() => undefined)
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
  }, [enabled, accessToken])
}
