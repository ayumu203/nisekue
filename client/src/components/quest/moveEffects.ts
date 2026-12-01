import { resolvePublicAssetPath } from '@/lib/assets'
import type { QuestRunDetailResponse } from '@/schema/quest'

/**
 * 技エフェクト（クエスト戦闘）の定義と、ターン結果から再生の段取りを組み立てる処理。
 * 絵は image/move-effect/*.png（32×32 ドット × 5 コマの横並び）。tools/move-effects/generate.mjs で作る。
 */

export const MOVE_EFFECT_FRAME_COUNT = 5
export const MOVE_EFFECT_FRAME_MS = 100
/** 最後のコマを残す時間（1 コマ分を含む） */
const MOVE_EFFECT_LAST_FRAME_MS = 300
export const MOVE_EFFECT_SPRITE_MS = (MOVE_EFFECT_FRAME_COUNT - 1) * MOVE_EFFECT_FRAME_MS + MOVE_EFFECT_LAST_FRAME_MS
/** 技と技のあいだの間 */
const ACTION_GAP_MS = 150
/** 絵が出てから対象が揺れるまで（2 コマ目あたりで当たったように見せる） */
const HIT_DELAY_MS = 200

/** 絵を置く場所。center：体の中心／ground：足元／overhead：頭上／front：体の前（相手側） */
export type MoveEffectAnchor = 'center' | 'ground' | 'overhead' | 'front'
export type MoveEffectMotion = 'step' | 'hop' | 'shake' | 'shakeStrong' | 'twitch'

type MoveEffectDefinition = {
  /** 対象に出す絵（image/move-effect/ のファイル名） */
  sprites: Array<{ fileName: string; anchor: MoveEffectAnchor }>
  casterMotion: 'step' | 'hop'
  targetMotion: 'shake' | 'shakeStrong' | 'twitch' | null
  /** 対象が複数のとき、1 体ごとにずらす時間 */
  staggerMs: number
}

const physical = { casterMotion: 'step' } as const
const magical = { casterMotion: 'hop' } as const

// 見習い・1 次職の技
const moveEffectDefinitions: Record<number, MoveEffectDefinition> = {
  // ルーキーストライク
  101: { ...physical, sprites: [{ fileName: '101.png', anchor: 'center' }], targetMotion: 'shake', staggerMs: 0 },
  // スラッシュ
  102: { ...physical, sprites: [{ fileName: '102.png', anchor: 'center' }], targetMotion: 'shake', staggerMs: 100 },
  // ブレイク
  103: { ...physical, sprites: [{ fileName: '103.png', anchor: 'center' }], targetMotion: 'shakeStrong', staggerMs: 0 },
  // シールドバッシュ
  105: { ...physical, sprites: [{ fileName: '105.png', anchor: 'center' }], targetMotion: 'shake', staggerMs: 0 },
  // ちょうはつ
  501: {
    ...magical,
    sprites: [
      { fileName: '501.png', anchor: 'overhead' },
      { fileName: '501-shield.png', anchor: 'front' },
    ],
    targetMotion: null,
    staggerMs: 0,
  },
  // ヴズルイフ
  106: { ...magical, sprites: [{ fileName: '106.png', anchor: 'center' }], targetMotion: 'shake', staggerMs: 100 },
  // プチプラーミヤ
  108: { ...magical, sprites: [{ fileName: '108.png', anchor: 'ground' }], targetMotion: 'shake', staggerMs: 0 },
  // テラピー
  301: { ...magical, sprites: [{ fileName: '301.png', anchor: 'center' }], targetMotion: null, staggerMs: 0 },
  // シルト
  402: { ...magical, sprites: [{ fileName: '402.png', anchor: 'center' }], targetMotion: null, staggerMs: 100 },
  // パラライズ
  502: { ...magical, sprites: [{ fileName: '502.png', anchor: 'center' }], targetMotion: 'twitch', staggerMs: 0 },
  // ポイズンミスト
  503: { ...magical, sprites: [{ fileName: '503.png', anchor: 'ground' }], targetMotion: null, staggerMs: 200 },
}

export type ActiveMoveEffectSprite = {
  key: string
  src: string
  anchor: MoveEffectAnchor
  delayMs: number
}

/** 1 体のキャラに今かかっているエフェクト */
export type ActiveMoveEffect = {
  key: string
  sprites: ActiveMoveEffectSprite[]
  motion: { kind: MoveEffectMotion; delayMs: number } | null
}

export type MoveEffectStep = {
  /** ターン結果の actions での位置 */
  actionIndex: number
  startMs: number
  /** この行動の HP の増減を表示に反映する時刻（当たった瞬間） */
  hitMs: number
  /** この行動で倒れたことを表示に反映する時刻（エフェクトの絵が消えたあと） */
  endMs: number
  /** キャラのキー（moveEffectParticipantKey / moveEffectEnemyKey）→ エフェクト */
  effects: Map<string, ActiveMoveEffect>
}

/** 1 回の行動で 1 体のキャラに起きた変化 */
export type MoveEffectTargetChange = {
  hpChange: number
  isDeadAfterAction: boolean
}

export type MoveEffectPlayback = {
  steps: MoveEffectStep[]
  totalMs: number
  /** 行動ごと（actions と同じ順）の、キャラのキー → 変化 */
  actionChanges: Array<Map<string, MoveEffectTargetChange>>
}

export function moveEffectParticipantKey(participantId: string): string {
  return `p:${participantId}`
}

export function moveEffectEnemyKey(enemyInstanceId: string): string {
  return `e:${enemyInstanceId}`
}

function toKey(participantId: string | null, enemyInstanceId: string | null): string | null {
  if (participantId != null) {
    return moveEffectParticipantKey(participantId)
  }
  if (enemyInstanceId != null) {
    return moveEffectEnemyKey(enemyInstanceId)
  }
  return null
}

type LastTurnResults = NonNullable<QuestRunDetailResponse['lastTurnResults']>

/** ターン結果の行動の順に、エフェクトのある技だけを並べて再生の段取りにする */
export function buildMoveEffectPlayback(lastTurnResults: LastTurnResults): MoveEffectPlayback {
  const steps: MoveEffectStep[] = []
  let cursorMs = 0

  lastTurnResults.actions.forEach((action, actionIndex) => {
    if (action.actionKind !== 'UseMove' || action.moveId == null) {
      return
    }
    const definition = moveEffectDefinitions[action.moveId]
    const actorKey = toKey(action.actorParticipantId, action.actorEnemyInstanceId)
    if (definition == null || actorKey == null) {
      return
    }

    const stepKey = `${lastTurnResults.resolvedAt}-${actionIndex}`
    const effects = new Map<string, ActiveMoveEffect>()
    effects.set(actorKey, {
      key: `${stepKey}-${actorKey}`,
      sprites: [],
      motion: { kind: definition.casterMotion, delayMs: 0 },
    })

    action.targetSummaries.forEach((target, targetIndex) => {
      const targetKey = toKey(target.targetParticipantId, target.targetEnemyInstanceId)
      if (targetKey == null) {
        return
      }
      const delayMs = targetIndex * definition.staggerMs
      const current = effects.get(targetKey) ?? { key: `${stepKey}-${targetKey}`, sprites: [], motion: null }
      const isMiss = target.resultType === 'Miss'
      effects.set(targetKey, {
        ...current,
        sprites: [
          ...current.sprites,
          ...definition.sprites.map((sprite, spriteIndex) => ({
            key: `${stepKey}-${targetKey}-${spriteIndex}`,
            src: resolvePublicAssetPath(`image/move-effect/${sprite.fileName}`),
            anchor: sprite.anchor,
            delayMs,
          })),
        ],
        // 使用者自身が対象のとき（ちょうはつなど）は使用者の動きを残す。外れたときは揺らさない
        motion:
          current.motion ??
          (definition.targetMotion != null && !isMiss
            ? { kind: definition.targetMotion, delayMs: delayMs + HIT_DELAY_MS }
            : null),
      })
    })

    const targetCount = Math.max(1, action.targetSummaries.length)
    const lastSpriteEndMs = cursorMs + (targetCount - 1) * definition.staggerMs + MOVE_EFFECT_SPRITE_MS
    steps.push({
      actionIndex,
      startMs: cursorMs,
      hitMs: cursorMs + (targetCount - 1) * definition.staggerMs + HIT_DELAY_MS,
      endMs: lastSpriteEndMs,
      effects,
    })
    cursorMs = lastSpriteEndMs + ACTION_GAP_MS
  })

  const actionChanges = lastTurnResults.actions.map((action) => {
    const changes = new Map<string, MoveEffectTargetChange>()
    action.targetSummaries.forEach((target) => {
      const targetKey = toKey(target.targetParticipantId, target.targetEnemyInstanceId)
      if (targetKey == null) {
        return
      }
      const current = changes.get(targetKey)
      changes.set(targetKey, {
        hpChange: (current?.hpChange ?? 0) + target.hpChange,
        isDeadAfterAction: target.isDeadAfterAction,
      })
    })
    return changes
  })

  return { steps, totalMs: cursorMs, actionChanges }
}
