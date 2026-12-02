import { Box } from '@mui/material'
import { keyframes } from '@mui/material/styles'
import { reducedMotionSx } from '@/components/quest/moveEffectStyles'
import type { MoveEffectScreen } from '@/components/quest/moveEffects'
import { palette } from '@/theme/tokens'

// 神々しい：金の光を重ね、当たった瞬間に白く光る／禍々しい：暗くして、当たった瞬間に赤く光る
const toneColors: Record<MoveEffectScreen['tone'], { tint: string; flash: string }> = {
  divine: { tint: palette.gold300, flash: palette.white },
  ominous: { tint: palette.black, flash: palette.red700 },
}

const tintCache = new Map<string, ReturnType<typeof keyframes>>()

/** 段の始めに色を重ねていき、終わりに消す keyframes（濃さはスプレッドシートの値） */
function getTintKeyframes(percent: number) {
  const cached = tintCache.get(String(percent))
  if (cached != null) {
    return cached
  }
  const opacity = (percent / 100).toFixed(2)
  const created = keyframes`
    0% { opacity: 0; }
    15% { opacity: ${opacity}; }
    80% { opacity: ${opacity}; }
    100% { opacity: 0; }
  `
  tintCache.set(String(percent), created)
  return created
}

const flash = keyframes`
  0% { opacity: 0.85; }
  100% { opacity: 0; }
`

type QuestMoveScreenEffectProps = {
  screen: MoveEffectScreen | null
}

/** 4 次職の技の画面演出。戦場の背景の上、キャラの下に重ねる */
export default function QuestMoveScreenEffect({ screen }: QuestMoveScreenEffectProps) {
  if (screen == null) {
    return null
  }
  const colors = toneColors[screen.tone]
  const tintPercent = screen.tone === 'divine' ? screen.settings.divineTintPercent : screen.settings.ominousTintPercent

  return (
    <Box key={screen.key} aria-hidden="true" sx={{ position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none' }}>
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundColor: colors.tint,
          opacity: 0,
          animation: `${getTintKeyframes(tintPercent)} ${screen.durationMs}ms linear 0ms 1 forwards`,
          ...reducedMotionSx,
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundColor: colors.flash,
          opacity: 0,
          animation: `${flash} ${screen.settings.screenFlashMs}ms ease-out ${screen.hitOffsetMs}ms 1 forwards`,
          ...reducedMotionSx,
        }}
      />
    </Box>
  )
}
