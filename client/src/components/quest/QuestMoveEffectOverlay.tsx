import { Box } from '@mui/material'
import { reducedMotionSx, spriteFrames } from '@/components/quest/moveEffectStyles'
import { type ActiveMoveEffect, type MoveEffectAnchor, MOVE_EFFECT_SPRITE_MS } from '@/components/quest/moveEffects'

const anchorSx: Record<MoveEffectAnchor, (isEnemy: boolean) => object> = {
  center: () => ({ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }),
  // 炎や泡の根元（絵の下から 1 割ほど）を足元にそろえる
  ground: () => ({ left: '50%', bottom: '-12%', transform: 'translateX(-50%)' }),
  overhead: () => ({ left: '50%', bottom: '80%', transform: 'translateX(-50%)' }),
  // 体の前（相手のいる側）に重ねる
  front: (isEnemy) => ({ left: isEnemy ? '20%' : '80%', top: '55%', transform: 'translate(-50%, -50%)' }),
}

// キャラの絵の枠の横幅に対するエフェクトの大きさ。
// 味方の絵は縦長（横:縦 が平均 0.67:1）で、枠の横幅の 7 割ほどにしか描かれないので、
// 正方形の敵の絵と見た目の比率がそろうよう小さめにする
const allySizePercent = 90
const defaultSizePercent = 120

type QuestMoveEffectOverlayProps = {
  effect: ActiveMoveEffect | null | undefined
  isAlly: boolean
  isEnemy: boolean
}

/** キャラの絵の枠の中に、技エフェクトの絵を重ねる */
export default function QuestMoveEffectOverlay({ effect, isAlly, isEnemy }: QuestMoveEffectOverlayProps) {
  if (effect == null || effect.sprites.length === 0) {
    return null
  }

  return (
    <>
      {effect.sprites.map((sprite) => (
        <Box
          key={sprite.key}
          aria-hidden="true"
          sx={{
            position: 'absolute',
            width: `${isAlly ? allySizePercent : defaultSizePercent}%`,
            aspectRatio: '1',
            ...anchorSx[sprite.anchor](isEnemy),
            zIndex: 3,
            pointerEvents: 'none',
            backgroundImage: `url(${sprite.src})`,
            backgroundSize: '500% 100%',
            backgroundRepeat: 'no-repeat',
            imageRendering: 'pixelated',
            opacity: 0,
            animation: `${spriteFrames} ${MOVE_EFFECT_SPRITE_MS}ms step-end ${sprite.delayMs}ms 1 forwards`,
            ...reducedMotionSx,
          }}
        />
      ))}
    </>
  )
}
