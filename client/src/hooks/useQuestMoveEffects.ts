import { useEffect, useState } from 'react'
import {
  type ActiveMoveEffect,
  buildMoveEffectPlayback,
  type MoveEffectConfig,
  type MoveEffectPlayback,
  type MoveEffectScreen,
} from '@/components/quest/moveEffects'
import type { QuestRunDetailResponse } from '@/schema/quest'

const emptyEffects = new Map<string, ActiveMoveEffect>()

type PlaybackProgress = {
  playback: MoveEffectPlayback
  /** 今流している段（まだ始まっていなければ null） */
  stepIndex: number | null
  /** HP の増減を表示に反映し終えた行動の位置（actions の添字。-1 はまだなし） */
  hpAppliedThrough: number
  /** 倒れたことを表示に反映し終えた行動の位置 */
  deathAppliedThrough: number
  isFinished: boolean
}

type DisplayState = { hp: number; isDead: boolean }

export type QuestMoveEffectsState = {
  /** キャラのキー（moveEffectParticipantKey / moveEffectEnemyKey）→ 今かかっているエフェクト */
  effects: Map<string, ActiveMoveEffect>
  /**
   * エフェクトを流しているあいだに表示する HP と生死。
   * ラン詳細はターン解決後の値なので、まだエフェクトが流れていない行動の分を巻き戻す。
   */
  resolveDisplayState: (key: string, hp: number, maxHp: number | null, isDead: boolean) => DisplayState
  /**
   * resolveDisplayState の逆向き。ターン開始前の HP と生死に、エフェクトが流れ終わった行動の分を足していく。
   * フロアをクリアして敵が入れ替わったときに、前のフロアの敵を表示するのに使う。
   */
  resolveForwardState: (
    key: string,
    hpBeforeTurn: number,
    maxHp: number | null,
    isDeadBeforeTurn: boolean,
  ) => DisplayState
  /** 今流している段の画面全体の演出（なければ null） */
  screen: MoveEffectScreen | null
  /** エフェクトを流している最中か */
  isPlaying: boolean
}

function createProgress(
  lastTurnResults: QuestRunDetailResponse['lastTurnResults'],
  config: MoveEffectConfig | null,
): PlaybackProgress | null {
  // 設定（スプレッドシートの値）が取れていないあいだは流さない
  if (lastTurnResults == null || config == null) {
    return null
  }
  const playback = buildMoveEffectPlayback(lastTurnResults, config)
  if (playback.steps.length === 0) {
    return null
  }
  return { playback, stepIndex: null, hpAppliedThrough: -1, deathAppliedThrough: -1, isFinished: false }
}

/**
 * ターンが解決されるたびに、そのターンの技エフェクトを行動の順に流す。
 * 画面を開いたときにすでにあるターン結果は流さない。
 */
export function useQuestMoveEffects(
  lastTurnResults: QuestRunDetailResponse['lastTurnResults'],
  config: MoveEffectConfig | null,
): QuestMoveEffectsState {
  // ラン詳細は SignalR の更新のたびに作り直されるので、解決時刻でターンを見分ける
  const playKey = lastTurnResults?.resolvedAt ?? null
  const [seenKey, setSeenKey] = useState(playKey)
  const [progress, setProgress] = useState<PlaybackProgress | null>(null)

  if (playKey !== seenKey) {
    setSeenKey(playKey)
    setProgress(createProgress(lastTurnResults, config))
  }

  const playback = progress?.playback ?? null

  useEffect(() => {
    if (playback == null) {
      return
    }

    const update = (change: (current: PlaybackProgress) => PlaybackProgress) =>
      setProgress((current) => (current?.playback === playback ? change(current) : current))

    const timers: number[] = []
    playback.steps.forEach((step, stepIndex) => {
      // エフェクトのない行動（通常攻撃など）は、次のエフェクトが始まるときにまとめて反映する
      timers.push(
        window.setTimeout(
          () =>
            update((current) => ({
              ...current,
              stepIndex,
              hpAppliedThrough: Math.max(current.hpAppliedThrough, step.actionIndex - 1),
              deathAppliedThrough: Math.max(current.deathAppliedThrough, step.actionIndex - 1),
            })),
          step.startMs,
        ),
      )
      timers.push(
        window.setTimeout(
          () =>
            update((current) => ({
              ...current,
              hpAppliedThrough: Math.max(current.hpAppliedThrough, step.actionIndex),
            })),
          step.hitMs,
        ),
      )
      timers.push(
        window.setTimeout(
          () =>
            update((current) => ({
              ...current,
              deathAppliedThrough: Math.max(current.deathAppliedThrough, step.actionIndex),
            })),
          step.endMs,
        ),
      )
    })
    timers.push(window.setTimeout(() => update((current) => ({ ...current, isFinished: true })), playback.totalMs))

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [playback])

  if (progress == null || progress.isFinished) {
    const passThrough = (_key: string, hp: number, _maxHp: number | null, isDead: boolean) => ({ hp, isDead })
    return {
      effects: emptyEffects,
      resolveDisplayState: passThrough,
      resolveForwardState: passThrough,
      screen: null,
      isPlaying: false,
    }
  }

  const currentStep = progress.stepIndex != null ? progress.playback.steps[progress.stepIndex] : undefined
  const effects = currentStep?.effects ?? emptyEffects
  const screen = currentStep?.screen ?? null

  const resolveDisplayState = (key: string, hp: number, maxHp: number | null, isDead: boolean): DisplayState => {
    let pendingHpChange = 0
    let isDeathPending = false
    progress.playback.actionChanges.forEach((changes, actionIndex) => {
      const change = changes.get(key)
      if (change == null) {
        return
      }
      if (actionIndex > progress.hpAppliedThrough) {
        pendingHpChange += change.hpChange
      }
      if (actionIndex > progress.deathAppliedThrough && change.isDeadAfterAction) {
        isDeathPending = true
      }
    })

    const displayHp = Math.min(Math.max(hp - pendingHpChange, 0), maxHp ?? Number.POSITIVE_INFINITY)
    return { hp: displayHp, isDead: isDead && !isDeathPending }
  }

  const resolveForwardState = (
    key: string,
    hpBeforeTurn: number,
    maxHp: number | null,
    isDeadBeforeTurn: boolean,
  ): DisplayState => {
    let appliedHpChange = 0
    let isDead = isDeadBeforeTurn
    progress.playback.actionChanges.forEach((changes, actionIndex) => {
      const change = changes.get(key)
      if (change == null) {
        return
      }
      if (actionIndex <= progress.hpAppliedThrough) {
        appliedHpChange += change.hpChange
      }
      if (actionIndex <= progress.deathAppliedThrough) {
        isDead = change.isDeadAfterAction
      }
    })

    const displayHp = Math.min(Math.max(hpBeforeTurn + appliedHpChange, 0), maxHp ?? Number.POSITIVE_INFINITY)
    return { hp: displayHp, isDead }
  }

  return { effects, resolveDisplayState, resolveForwardState, screen, isPlaying: true }
}
