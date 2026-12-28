import { Box, ButtonBase, Typography } from '@mui/material'
import { homePanelColors } from '@/constants/styles'
import { resolveJobBustAssetPath } from '@/lib/assets'
import type { ChangeJobItemChoice } from '@/schema/loginBonus'
import { font, palette } from '@/theme/tokens'
import locale from '../../../locale/login-bonus/LoginBonus.json'

type ChangeJobItemChoiceListProps = {
  choices: ChangeJobItemChoice[]
  selectedItemId: number | null | undefined
  onSelect: (itemId: number) => void
  // PC で一覧を中央に寄せる（折り返した最後の段も含む）
  centered?: boolean
}

// 報酬の転職アイテム（証）を選ぶ一覧。転職先のジョブの絵と、前提のジョブを出す
export default function ChangeJobItemChoiceList({
  choices,
  selectedItemId,
  onSelect,
  centered = false,
}: ChangeJobItemChoiceListProps) {
  return (
    <Box
      sx={{
        display: { xs: 'grid', sm: centered ? 'flex' : 'grid' },
        gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(auto-fill, minmax(132px, 1fr))' },
        flexWrap: 'wrap',
        justifyContent: centered ? 'center' : undefined,
        gap: 1,
      }}
    >
      {choices.map((choice) => {
        const isSelected = selectedItemId === choice.itemId
        const jobImage = resolveJobBustAssetPath(choice.jobCode)
        const required = choice.requiredJobs.map((job) => job.name).join('・')
        return (
          <ButtonBase
            key={choice.itemId}
            onClick={() => onSelect(choice.itemId)}
            aria-pressed={isSelected}
            disableRipple
            sx={{
              width: centered ? { sm: 136 } : undefined,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              textAlign: 'center',
              bgcolor: palette.white,
              border: `3px solid ${isSelected ? palette.yellow : homePanelColors.divider}`,
              boxShadow: isSelected ? `0 0 0 2px ${palette.gold700}` : 'none',
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            {/* 上半身の絵は顔が上から 25〜55% あたりにあるので、4:3 で上下を少しだけ切って顔が入るようにする */}
            <Box sx={{ aspectRatio: '4 / 3', bgcolor: homePanelColors.ground, overflow: 'hidden' }}>
              {jobImage && (
                <Box
                  component="img"
                  src={jobImage}
                  alt=""
                  sx={{
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 40%',
                  }}
                />
              )}
            </Box>
            <Box sx={{ px: 0.75, py: 0.75 }}>
              <Typography sx={{ fontSize: { xs: font.sm, sm: font.md }, color: homePanelColors.text, fontWeight: 900 }}>
                {choice.jobName}
              </Typography>
              <Typography sx={{ fontSize: font.xxs, color: homePanelColors.label, lineHeight: 1.4 }}>
                {choice.name}
              </Typography>
              {required && (
                <Typography
                  sx={{
                    mt: 0.5,
                    fontSize: font.xxs,
                    fontWeight: 700,
                    lineHeight: 1.4,
                    color: choice.isReady ? homePanelColors.bandSelected : palette.red700,
                  }}
                >
                  {required}
                  {locale.requiredSuffix}
                </Typography>
              )}
            </Box>
          </ButtonBase>
        )
      })}
    </Box>
  )
}
