import { Box } from '@mui/material'
import { getSpriteFramesKeyframes, reducedMotionSx } from '@/components/quest/moveEffectStyles'
import {
  type ActiveMoveEffect,
  getMoveEffectSpriteDurationMs,
  type MoveEffectAnchor,
} from '@/components/quest/moveEffects'

const anchorSx: Record<MoveEffectAnchor, (isEnemy: boolean) => object> = {
  center: () => ({ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }),
  // 炎や泡の根元（絵の下から 1 割ほど）を足元にそろえる
  ground: () => ({ left: '50%', bottom: '-12%', transform: 'translateX(-50%)' }),
  overhead: () => ({ left: '50%', bottom: '80%', transform: 'translateX(-50%)' }),
  // 体の前（相手のいる側）に重ねる
  front: (isEnemy) => ({ left: isEnemy ? '20%' : '80%', top: '55%', transform: 'translate(-50%, -50%)' }),
}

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

  // 枠の横幅に対する大きさ。味方の絵は縦長で枠の 7 割ほどにしか描かれないので、敵より小さめの値にしてある
  // 4 次職など、技ごとに大きくする倍率がある
  const sizePercent =
    ((isAlly ? effect.settings.allySizePercent : effect.settings.defaultSizePercent) * effect.sizeScalePercent) / 100

  return (
    <>
      {effect.sprites.map((sprite) => (
        <Box
          key={sprite.key}
          aria-hidden="true"
          sx={{
            position: 'absolute',
            width: `${sizePercent}%`,
            aspectRatio: '1',
            ...anchorSx[sprite.anchor](isEnemy),
            zIndex: 3,
            pointerEvents: 'none',
            backgroundImage: `url(${sprite.src})`,
            backgroundSize: `${sprite.frameCount * 100}% 100%`,
            backgroundRepeat: 'no-repeat',
            imageRendering: 'pixelated',
            opacity: 0,
            animation: `${getSpriteFramesKeyframes(effect.settings, sprite.frameCount)} ${getMoveEffectSpriteDurationMs(effect.settings, sprite.frameCount)}ms step-end ${sprite.delayMs}ms 1 forwards`,
            ...reducedMotionSx,
          }}
        />
      ))}
    </>
  )
}
