import { useEffect, useState } from 'react'
import { type ActiveMoveEffect, buildMoveEffectPlayback, type MoveEffectPlayback } from '@/components/quest/moveEffects'
import type { QuestRunDetailResponse } from '@/schema/quest'

const emptyEffects = new Map<string, ActiveMoveEffect>()

/**
 * ターンが解決されるたびに、そのターンの技エフェクトを行動の順に流す。
 * 画面を開いたときにすでにあるターン結果は流さない。
 * 返り値はキャラのキー（moveEffectParticipantKey / moveEffectEnemyKey）→ 今かかっているエフェクト。
 */
export function useQuestMoveEffects(
  lastTurnResults: QuestRunDetailResponse['lastTurnResults'],
): Map<string, ActiveMoveEffect> {
  // ラン詳細は SignalR の更新のたびに作り直されるので、解決時刻でターンを見分ける
  const playKey = lastTurnResults?.resolvedAt ?? null
  const [seenKey, setSeenKey] = useState(playKey)
  const [playback, setPlayback] = useState<MoveEffectPlayback | null>(null)
  const [current, setCurrent] = useState<{ playback: MoveEffectPlayback; stepIndex: number } | null>(null)

  if (playKey !== seenKey) {
    setSeenKey(playKey)
    setPlayback(lastTurnResults != null ? buildMoveEffectPlayback(lastTurnResults) : null)
  }

  useEffect(() => {
    if (playback == null || playback.steps.length === 0) {
      return
    }

    const timers = playback.steps.map((step, stepIndex) =>
      window.setTimeout(() => setCurrent({ playback, stepIndex }), step.startMs),
    )
    timers.push(window.setTimeout(() => setCurrent(null), playback.totalMs))

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [playback])

  if (current == null || current.playback !== playback) {
    return emptyEffects
  }

  return current.playback.steps[current.stepIndex]?.effects ?? emptyEffects
}
