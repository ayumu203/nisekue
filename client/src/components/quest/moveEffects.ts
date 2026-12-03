import { resolvePublicAssetPath } from '@/lib/assets'
import type {
  GetQuestMoveVisualEffectsResponse,
  QuestMoveVisualEffect,
  QuestMoveVisualEffectAnchor,
  QuestMoveVisualEffectSettings,
  QuestRunDetailResponse,
} from '@/schema/quest'

/**
 * 技エフェクト（クエスト戦闘）の再生の段取りを、ターン結果から組み立てる処理。
 * 時間・大きさ・技ごとの定義は、マスタデータのスプレッドシート
 * （move_visual_effect_settings／move_visual_effects）から GET /quest/move-visual-effects で受け取る。
 * 絵は image/move-effect/*.png（32×32 ドット × frameCount コマの横並び）。tools/move-effects/generate.mjs で作る。
 */

/** 絵を置く場所。center：体の中心／ground：足元／overhead：頭上／front：体の前（相手側） */
export type MoveEffectAnchor = 'center' | 'ground' | 'overhead' | 'front'
export type MoveEffectMotion = 'step' | 'hop' | 'shake' | 'shakeStrong' | 'twitch'

export type MoveEffectConfig = GetQuestMoveVisualEffectsResponse
export type MoveEffectSettings = QuestMoveVisualEffectSettings

const anchorByApiValue: Record<QuestMoveVisualEffectAnchor, MoveEffectAnchor> = {
  Center: 'center',
  Ground: 'ground',
  Overhead: 'overhead',
  Front: 'front',
}

const casterMotionByApiValue: Record<QuestMoveVisualEffect['casterMotion'], MoveEffectMotion> = {
  Step: 'step',
  Hop: 'hop',
}

const targetMotionByApiValue: Record<NonNullable<QuestMoveVisualEffect['targetMotion']>, MoveEffectMotion> = {
  Shake: 'shake',
  ShakeStrong: 'shakeStrong',
  Twitch: 'twitch',
}

/** 絵 1 枚を出している時間（最後のコマを残す時間を含む） */
export function getMoveEffectSpriteDurationMs(settings: MoveEffectSettings, frameCount: number): number {
  return (frameCount - 1) * settings.frameMs + settings.lastFrameMs
}

export type ActiveMoveEffectSprite = {
  key: string
  src: string
  anchor: MoveEffectAnchor
  delayMs: number
  frameCount: number
}

/** 1 体のキャラに今かかっているエフェクト */
export type ActiveMoveEffect = {
  key: string
  sprites: ActiveMoveEffectSprite[]
  motion: { kind: MoveEffectMotion; delayMs: number } | null
  /** 時間・大きさ・動く距離 */
  settings: MoveEffectSettings
  /** 絵を大きくする倍率（%、100 で等倍） */
  sizeScalePercent: number
}

/** 画面全体の演出（4 次職）。divine：金の光が差す／ominous：赤黒く暗くなる */
export type MoveEffectScreen = {
  key: string
  tone: 'divine' | 'ominous'
  /** 当たった瞬間に画面を揺らすか */
  shake: boolean
  /** 段の始まりから当たるまで */
  hitOffsetMs: number
  /** 段の始まりから終わりまで */
  durationMs: number
  /** 続けて揺らすときにアニメーションを始め直すための、段の番号の偶奇 */
  parity: 0 | 1
  settings: MoveEffectSettings
}

const screenByApiValue: Record<
  NonNullable<QuestMoveVisualEffect['screenEffect']>,
  Pick<MoveEffectScreen, 'tone' | 'shake'>
> = {
  Divine: { tone: 'divine', shake: false },
  DivineShake: { tone: 'divine', shake: true },
  Ominous: { tone: 'ominous', shake: false },
  OminousShake: { tone: 'ominous', shake: true },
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
  /** 画面全体の演出（なければ null） */
  screen: MoveEffectScreen | null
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
export function buildMoveEffectPlayback(
  lastTurnResults: LastTurnResults,
  config: MoveEffectConfig,
): MoveEffectPlayback {
  const { settings } = config
  const definitions = new Map(config.effects.map((effect) => [effect.moveId, effect]))
  const steps: MoveEffectStep[] = []
  let cursorMs = 0

  lastTurnResults.actions.forEach((action, actionIndex) => {
    if (action.actionKind !== 'UseMove' || action.moveId == null) {
      return
    }
    const definition = definitions.get(action.moveId)
    const actorKey = toKey(action.actorParticipantId, action.actorEnemyInstanceId)
    if (definition == null || actorKey == null) {
      return
    }

    const stepKey = `${lastTurnResults.resolvedAt}-${actionIndex}`
    const sizeScalePercent = definition.sizeScalePercent ?? 100
    // 4 次職は、先に使用者の足元に「ため」を出してから、技の本体を出す
    const leadMs = definition.chargeSpriteFileName != null ? settings.chargeLeadMs : 0
    const effects = new Map<string, ActiveMoveEffect>()
    effects.set(actorKey, {
      key: `${stepKey}-${actorKey}`,
      sprites:
        definition.chargeSpriteFileName != null
          ? [
              {
                key: `${stepKey}-${actorKey}-charge`,
                src: resolvePublicAssetPath(`image/move-effect/${definition.chargeSpriteFileName}`),
                anchor: 'ground',
                delayMs: 0,
                frameCount: definition.frameCount,
              },
            ]
          : [],
      motion: { kind: casterMotionByApiValue[definition.casterMotion], delayMs: leadMs },
      settings,
      sizeScalePercent,
    })

    action.targetSummaries.forEach((target, targetIndex) => {
      const targetKey = toKey(target.targetParticipantId, target.targetEnemyInstanceId)
      if (targetKey == null) {
        return
      }
      const delayMs = leadMs + targetIndex * definition.staggerMs
      const current = effects.get(targetKey) ?? {
        key: `${stepKey}-${targetKey}`,
        sprites: [],
        motion: null,
        settings,
        sizeScalePercent,
      }
      const isMiss = target.resultType === 'Miss'
      effects.set(targetKey, {
        ...current,
        sprites: [
          ...current.sprites,
          ...definition.sprites.map((sprite, spriteIndex) => ({
            key: `${stepKey}-${targetKey}-${spriteIndex}`,
            src: resolvePublicAssetPath(`image/move-effect/${sprite.fileName}`),
            anchor: anchorByApiValue[sprite.anchor],
            delayMs,
            frameCount: definition.frameCount,
          })),
        ],
        // 使用者自身が対象のとき（ちょうはつなど）は使用者の動きを残す。外れたときは揺らさない
        motion:
          current.motion ??
          (definition.targetMotion != null && !isMiss
            ? { kind: targetMotionByApiValue[definition.targetMotion], delayMs: delayMs + settings.hitDelayMs }
            : null),
      })
    })

    const targetCount = Math.max(1, action.targetSummaries.length)
    const lastSpriteEndMs =
      cursorMs +
      leadMs +
      (targetCount - 1) * definition.staggerMs +
      getMoveEffectSpriteDurationMs(settings, definition.frameCount)
    const hitMs = cursorMs + leadMs + (targetCount - 1) * definition.staggerMs + settings.hitDelayMs
    steps.push({
      actionIndex,
      startMs: cursorMs,
      hitMs,
      endMs: lastSpriteEndMs,
      effects,
      screen:
        definition.screenEffect != null
          ? {
              key: `${stepKey}-screen`,
              ...screenByApiValue[definition.screenEffect],
              hitOffsetMs: hitMs - cursorMs,
              durationMs: lastSpriteEndMs - cursorMs,
              parity: steps.length % 2 === 0 ? 0 : 1,
              settings,
            }
          : null,
    })
    cursorMs = lastSpriteEndMs + settings.actionGapMs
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
