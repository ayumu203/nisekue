import { keyframes } from '@mui/material/styles'
import {
  type ActiveMoveEffect,
  getMoveEffectSpriteDurationMs,
  type MoveEffectMotion,
  type MoveEffectScreen,
  type MoveEffectSettings,
} from '@/components/quest/moveEffects'

const spriteFramesCache = new Map<string, ReturnType<typeof keyframes>>()

/**
 * frameCount コマを横に並べた画像を 1 コマずつ送る keyframes。
 * 1 コマ frameMs、最後のコマは lastFrameMs 残してから消し、そのまま残す（step-end・forwards で使う）
 */
export function getSpriteFramesKeyframes(settings: MoveEffectSettings, frameCount: number) {
  const cacheKey = `${frameCount}-${settings.frameMs}-${settings.lastFrameMs}`
  const cached = spriteFramesCache.get(cacheKey)
  if (cached != null) {
    return cached
  }

  const totalMs = getMoveEffectSpriteDurationMs(settings, frameCount)
  const toPercent = (ms: number) => `${((ms / totalMs) * 100).toFixed(3)}%`
  const toPosition = (frameIndex: number) => `${((frameIndex / (frameCount - 1)) * 100).toFixed(3)}%`
  const steps = Array.from(
    { length: frameCount },
    (_, frameIndex) =>
      `${toPercent(frameIndex * settings.frameMs)} { background-position: ${toPosition(frameIndex)} 0;${frameIndex === 0 ? ' opacity: 1;' : ''} }`,
  )
  const created = keyframes`
    ${steps.join(' ')}
    100% { background-position: 100% 0; opacity: 0; }
  `
  spriteFramesCache.set(cacheKey, created)
  return created
}

// --move-effect-direction：相手のいる向き（味方は 1、敵は -1）
// --move-effect-step／--move-effect-hop：踏み込む距離・跳ねる高さ（スプレッドシートの値）
const stepMotion = keyframes`
  0%, 100% { transform: translateX(0); }
  40% { transform: translateX(calc(var(--move-effect-direction) * var(--move-effect-step))); }
`
const hopMotion = keyframes`
  0%, 100% { transform: translateY(0); }
  35% { transform: translateY(calc(-1 * var(--move-effect-hop))); }
`
const shakeMotion = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-5px); }
  50% { transform: translateX(5px); }
  80% { transform: translateX(-3px); }
`
const shakeStrongMotion = keyframes`
  0%, 100% { transform: translateX(0); }
  15% { transform: translateX(-9px); }
  40% { transform: translateX(9px); }
  65% { transform: translateX(-6px); }
  85% { transform: translateX(3px); }
`

// 動きを減らす設定のときは、エフェクトも動きも出さない
export const reducedMotionSx = {
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
} as const

const motionAnimations: Record<
  MoveEffectMotion,
  { name: ReturnType<typeof keyframes>; durationMs: number; iterations: number }
> = {
  step: { name: stepMotion, durationMs: 400, iterations: 1 },
  hop: { name: hopMotion, durationMs: 350, iterations: 1 },
  shake: { name: shakeMotion, durationMs: 300, iterations: 1 },
  shakeStrong: { name: shakeStrongMotion, durationMs: 400, iterations: 1 },
  twitch: { name: shakeMotion, durationMs: 150, iterations: 3 },
}

/** キャラの絵の枠に付ける動き（踏み込み・跳ねる・揺れる） */
export function getMoveEffectMotionSx(effect: ActiveMoveEffect | null | undefined, isEnemy: boolean) {
  if (effect?.motion == null) {
    return {}
  }
  const motion = motionAnimations[effect.motion.kind]
  return {
    '--move-effect-direction': isEnemy ? -1 : 1,
    '--move-effect-step': `${effect.settings.stepDistancePx}px`,
    '--move-effect-hop': `${effect.settings.hopHeightPx}px`,
    animation: `${motion.name} ${motion.durationMs}ms ease ${effect.motion.delayMs}ms ${motion.iterations}`,
    ...reducedMotionSx,
  }
}

// --move-effect-screen-shake：画面が揺れる幅（スプレッドシートの値）
// 続けて揺らすときに始め直せるよう、同じ動きを 2 つ用意して段ごとに入れ替える
const screenShakeFrames = `
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(calc(-1 * var(--move-effect-screen-shake)), calc(0.5 * var(--move-effect-screen-shake))); }
  40% { transform: translate(var(--move-effect-screen-shake), calc(-0.5 * var(--move-effect-screen-shake))); }
  60% { transform: translate(calc(-0.66 * var(--move-effect-screen-shake)), 0); }
  80% { transform: translate(calc(0.5 * var(--move-effect-screen-shake)), 0); }
`
// 中身が同じだと同じ名前になって始め直せないので、2 つ目は 1% の行を足して別の keyframes にする
const screenShakes = [
  keyframes`
    ${screenShakeFrames}
  `,
  keyframes`
    ${screenShakeFrames}
    1% { transform: translate(0, 0); }
  `,
]

/** 戦場全体を揺らす動き（戦場の枠に付ける） */
export function getMoveScreenShakeSx(screen: MoveEffectScreen | null) {
  if (screen == null || !screen.shake) {
    return {}
  }
  return {
    '--move-effect-screen-shake': `${screen.settings.screenShakePx}px`,
    animation: `${screenShakes[screen.parity]} 500ms ease ${screen.hitOffsetMs}ms 1`,
    ...reducedMotionSx,
  }
}
