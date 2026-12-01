import { keyframes } from '@mui/material/styles'
import type { ActiveMoveEffect, MoveEffectMotion } from '@/components/quest/moveEffects'

// 5 コマを横に並べた画像を 1 コマずつ送る（1 コマ 100ms、最後のコマは 300ms 残す。全体 700ms）。
// 最後に消して、そのまま残す
export const spriteFrames = keyframes`
  0% { background-position: 0% 0; opacity: 1; }
  14.29% { background-position: 25% 0; }
  28.57% { background-position: 50% 0; }
  42.86% { background-position: 75% 0; }
  57.14% { background-position: 100% 0; }
  100% { background-position: 100% 0; opacity: 0; }
`

// --move-effect-direction：相手のいる向き（味方は 1、敵は -1）
const stepMotion = keyframes`
  0%, 100% { transform: translateX(0); }
  40% { transform: translateX(calc(var(--move-effect-direction) * 14px)); }
`
const hopMotion = keyframes`
  0%, 100% { transform: translateY(0); }
  35% { transform: translateY(-8px); }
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
    animation: `${motion.name} ${motion.durationMs}ms ease ${effect.motion.delayMs}ms ${motion.iterations}`,
    ...reducedMotionSx,
  }
}
