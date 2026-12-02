import { useMemo, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { Box, Button, Dialog, DialogContent, LinearProgress, Stack, Typography } from '@mui/material'
import { claimMission, getMissions } from '@/api/mission'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { formatReward } from '@/lib/rewardText'
import type { Mission } from '@/schema/mission'
import { font, palette, withAlpha } from '@/theme/tokens'
import locale from '../../../locale/mission/Mission.json'

// ログインボーナスと同じく、バーの高さいっぱいに置く
const headerButtonSx = {
  '&&': {
    position: 'relative',
    alignSelf: 'stretch',
    minHeight: 56,
    px: 2.5,
    borderRadius: 0,
    borderLeft: `1px solid ${withAlpha(palette.brown900, 0.25)}`,
    bgcolor: withAlpha(palette.brown500, 0.9),
    color: palette.white,
    fontWeight: 700,
    fontSize: font.sm,
    whiteSpace: 'nowrap',
    boxShadow: 'none',
    transition: 'none',
  },
  '& .MuiTouchRipple-root': {
    display: 'none',
  },
} as const

// 同じ条件の種類（クエスト挑戦 1〜10 回など）は、受け取っていない最初の 1 つだけを出す
function pickVisibleMissions(missions: Mission[]): Mission[] {
  const seen = new Set<string>()
  const visible: Mission[] = []
  for (const mission of missions) {
    if (mission.state === 'Claimed' || seen.has(mission.conditionType)) {
      continue
    }

    seen.add(mission.conditionType)
    visible.push(mission)
  }

  return visible
}

export default function MissionButton() {
  const { session } = useAuth()
  const notify = useNotify()
  const { mutate: mutateGlobal } = useSWRConfig()
  const userId = session?.user.id ?? null
  const accessToken = session?.access_token ?? null
  const [isOpen, setIsOpen] = useState(false)
  const [claimingId, setClaimingId] = useState<number | null>(null)
  const [selectedItemIds, setSelectedItemIds] = useState<Record<number, number>>({})

  const { data, mutate } = useSWR(userId && accessToken ? ['missions', userId] : null, () =>
    getMissions(accessToken ?? ''),
  )

  const missions = useMemo(() => data?.missions ?? [], [data])
  const visibleMissions = useMemo(() => pickVisibleMissions(missions), [missions])
  const claimableCount = missions.filter((mission) => mission.state === 'Claimable').length
  const claimedCount = missions.filter((mission) => mission.state === 'Claimed').length

  const handleOpen = () => {
    setIsOpen(true)
    void mutate()
  }

  const handleClaim = async (mission: Mission) => {
    if (!accessToken || !userId) {
      return
    }

    setClaimingId(mission.missionId)
    try {
      const result = await claimMission(
        mission.missionId,
        { selectedItemId: selectedItemIds[mission.missionId] },
        accessToken,
      )
      notify.success(`${locale.receivedPrefix}${result.rewards.map(formatReward).join('、')}`)
      await mutate()
      await mutateGlobal(['player', userId])
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.loadError)
    } finally {
      setClaimingId(null)
    }
  }

  return (
    <>
      <Button onClick={handleOpen} aria-label={locale.button} sx={headerButtonSx}>
        {locale.button}
        {claimableCount > 0 && (
          <Box
            component="span"
            sx={{
              position: 'absolute',
              top: 4,
              right: 4,
              minWidth: 20,
              height: 20,
              px: 0.5,
              borderRadius: '10px',
              bgcolor: palette.red700,
              border: `2px solid ${palette.white}`,
              color: palette.white,
              fontSize: font.xxs,
              fontWeight: 900,
              lineHeight: '16px',
              textAlign: 'center',
            }}
          >
            {claimableCount}
          </Box>
        )}
      </Button>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: palette.black,
            border: `3px solid ${palette.white}`,
            borderRadius: 0,
            boxShadow: `4px 4px 0 ${palette.gray600}, inset 0 0 0 1px ${palette.brown900}`,
          },
        }}
      >
        <DialogContent sx={{ p: 0 }}>
          <Box sx={{ px: 3, pt: 2.5, pb: 2, borderBottom: `1px solid ${palette.brown900}`, textAlign: 'center' }}>
            <Typography fontWeight={900} color={palette.white} sx={{ fontSize: font.lg }}>
              {locale.title}
            </Typography>
            {data && (
              <Typography sx={{ fontSize: font.xs, color: palette.gray300, mt: 0.5 }}>
                {locale.claimedCount}：{claimedCount}／{missions.length}
              </Typography>
            )}
          </Box>

          <Stack spacing={1} sx={{ px: 2, py: 1.5 }}>
            {data && visibleMissions.length === 0 && (
              <Typography sx={{ fontSize: font.sm, color: palette.gray300, textAlign: 'center' }}>
                {locale.allClaimed}
              </Typography>
            )}
            {visibleMissions.map((mission) => {
              const isClaimable = mission.state === 'Claimable'
              const choiceReward = mission.rewards.find((reward) => reward.type === 'ChangeJobItem')
              const selectedItemId = selectedItemIds[mission.missionId]
              const canClaim = isClaimable && claimingId === null && (!choiceReward || selectedItemId !== undefined)
              return (
                <Box
                  key={mission.missionId}
                  sx={{ border: `1px solid ${isClaimable ? palette.yellow : palette.brown900}`, px: 1.5, py: 1 }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontSize: font.sm, color: palette.white, fontWeight: 900, flex: 1 }}>
                      {mission.name}
                    </Typography>
                    <Typography sx={{ fontSize: font.xs, color: palette.gray300, flexShrink: 0 }}>
                      {mission.current}／{mission.target}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, (mission.current / mission.target) * 100)}
                    sx={{
                      mt: 0.75,
                      height: 6,
                      bgcolor: palette.brown900,
                      '& .MuiLinearProgress-bar': { bgcolor: isClaimable ? palette.yellow : palette.green400 },
                    }}
                  />
                  <Typography sx={{ fontSize: font.xs, color: palette.gold300, mt: 0.75 }}>
                    {locale.reward}：{mission.rewards.map(formatReward).join('、')}
                  </Typography>
                  {isClaimable && choiceReward && (
                    <Box sx={{ mt: 1 }}>
                      <Typography sx={{ fontSize: font.xs, color: palette.gray300, mb: 0.5 }}>
                        {locale.choiceLabel}
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {choiceReward.choices.map((choice) => {
                          const isSelected = selectedItemId === choice.itemId
                          return (
                            <Button
                              key={choice.itemId}
                              onClick={() =>
                                setSelectedItemIds((current) => ({ ...current, [mission.missionId]: choice.itemId }))
                              }
                              aria-pressed={isSelected}
                              sx={{
                                '&&': {
                                  border: `2px solid ${isSelected ? palette.yellow : palette.gray600}`,
                                  borderRadius: 0,
                                  color: isSelected ? palette.black : palette.white,
                                  bgcolor: isSelected ? palette.yellow : palette.black,
                                  fontSize: font.xs,
                                  fontWeight: 700,
                                  px: 1,
                                  py: 0.5,
                                  minWidth: 0,
                                },
                              }}
                            >
                              {choice.name}
                            </Button>
                          )
                        })}
                      </Box>
                    </Box>
                  )}
                  {isClaimable && (
                    <Box sx={{ mt: 1, textAlign: 'right' }}>
                      <Button
                        onClick={() => void handleClaim(mission)}
                        disabled={!canClaim}
                        sx={{
                          '&&': {
                            minWidth: 80,
                            border: `2px solid ${palette.white}`,
                            borderRadius: 0,
                            color: palette.black,
                            bgcolor: palette.white,
                            fontWeight: 900,
                            fontSize: font.sm,
                            py: 0.5,
                          },
                          '&&.Mui-disabled': {
                            color: palette.gray600,
                            bgcolor: palette.gray300,
                            borderColor: palette.gray600,
                          },
                        }}
                      >
                        {claimingId === mission.missionId ? locale.claiming : locale.claim}
                      </Button>
                    </Box>
                  )}
                </Box>
              )
            })}
          </Stack>

          <Box sx={{ borderTop: `1px solid ${palette.brown900}`, px: 3, py: 2, textAlign: 'center' }}>
            <Button
              onClick={() => setIsOpen(false)}
              sx={{
                '&&': {
                  minWidth: 80,
                  border: `2px solid ${palette.gray600}`,
                  borderRadius: 0,
                  color: palette.gray300,
                  bgcolor: palette.black,
                  fontWeight: 900,
                  fontSize: font.sm,
                  py: 0.75,
                },
              }}
            >
              {locale.close}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  )
}
