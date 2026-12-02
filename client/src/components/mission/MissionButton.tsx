import { useMemo, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  LinearProgress,
  Stack,
  SvgIcon,
  type SvgIconProps,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { claimMission, getMissions } from '@/api/mission'
import { homePanelColors, panelOutlinedButtonSx, panelPrimaryButtonSx } from '@/constants/styles'
import ChangeJobItemChoiceList from '@/components/loginbonus/ChangeJobItemChoiceList'
import HomeNavIconButton from '@/components/common/HomeNavIconButton'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { formatReward } from '@/lib/rewardText'
import type { Mission } from '@/schema/mission'
import { font, palette, withAlpha } from '@/theme/tokens'
import homeLocale from '../../../locale/home/Home.json'
import locale from '../../../locale/mission/Mission.json'

type MissionButtonProps = {
  // header：PC のヘッダーの項目。icon：スマホのパネルの見出しに置く白いアイコン
  variant?: 'header' | 'icon'
}

function MissionIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1m-2 14-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9z" />
    </SvgIcon>
  )
}

// ヘッダーのほかの項目（クエストなど）と同じ見た目にする
const headerButtonSx = {
  '&&': {
    position: 'relative',
    alignSelf: 'stretch',
    minHeight: 56,
    px: 2.5,
    borderRadius: 0,
    // 左はログインボーナスのボタンの区切り線があるので、右にだけ付ける
    borderRight: `1px solid ${withAlpha(palette.brown900, 0.25)}`,
    color: palette.brown900,
    fontWeight: 700,
    fontSize: font.md,
    whiteSpace: 'nowrap',
    transition: 'none',
  },
  '& .MuiTouchRipple-root': {
    display: 'none',
  },
  '& .MuiButton-startIcon': {
    color: palette.green400,
  },
  '& .MuiButton-startIcon > *:nth-of-type(1)': {
    fontSize: font.xxl,
  },
} as const

// 受け取れるミッションの数
function ClaimableBadge({ count, top, right }: { count: number; top: number; right: number }) {
  return (
    <Box
      component="span"
      sx={{
        position: 'absolute',
        top,
        right,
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
      {count}
    </Box>
  )
}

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

export default function MissionButton({ variant = 'header' }: MissionButtonProps) {
  const { session } = useAuth()
  const notify = useNotify()
  const { mutate: mutateGlobal } = useSWRConfig()
  const userId = session?.user.id ?? null
  const accessToken = session?.access_token ?? null
  const [isOpen, setIsOpen] = useState(false)
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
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
      {variant === 'icon' ? (
        <IconButton
          onClick={handleOpen}
          aria-label={locale.button}
          sx={{ position: 'relative', width: 44, height: 44, borderRadius: 0, color: palette.white }}
        >
          <MissionIcon sx={{ fontSize: font.xxl }} />
          {claimableCount > 0 && <ClaimableBadge count={claimableCount} top={0} right={0} />}
        </IconButton>
      ) : (
        <Button onClick={handleOpen} startIcon={<MissionIcon />} sx={headerButtonSx}>
          {locale.button}
          {claimableCount > 0 && <ClaimableBadge count={claimableCount} top={4} right={4} />}
        </Button>
      )}
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        maxWidth="sm"
        fullWidth
        fullScreen={fullScreen}
        PaperProps={{
          sx: {
            bgcolor: homePanelColors.ground,
            borderRadius: fullScreen ? 0 : 4,
            overflow: 'hidden',
          },
        }}
      >
        <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column' }}>
          <Box
            sx={{
              position: 'relative',
              bgcolor: homePanelColors.band,
              color: palette.white,
              px: 3,
              py: 1.5,
              textAlign: 'center',
            }}
          >
            {/* スマホは全画面で開くので、ほかの画面と同じくホームへ戻るボタンを左上に置く（押すと閉じる） */}
            {fullScreen && (
              <Box sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}>
                <HomeNavIconButton ariaLabel={homeLocale.backToHome} onClick={() => setIsOpen(false)} />
              </Box>
            )}
            <Typography fontWeight={900} sx={{ fontSize: { xs: font.xl, sm: font.xxl } }}>
              {locale.title}
            </Typography>
            {data && (
              <Typography sx={{ fontSize: font.sm, color: withAlpha(palette.white, 0.9), mt: 0.25 }}>
                {locale.claimedCount}：{claimedCount}／{missions.length}
              </Typography>
            )}
          </Box>

          <Stack spacing={1} sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}>
            {data && visibleMissions.length === 0 && (
              <Typography sx={{ fontSize: font.md, color: homePanelColors.label, textAlign: 'center' }}>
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
                  sx={{
                    bgcolor: palette.white,
                    border: `3px solid ${isClaimable ? palette.yellow : homePanelColors.divider}`,
                    boxShadow: isClaimable ? `0 0 0 2px ${palette.gold700}` : 'none',
                    borderRadius: 2,
                    px: 2,
                    py: 1.5,
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontSize: font.md, color: homePanelColors.text, fontWeight: 900, flex: 1 }}>
                      {mission.name}
                    </Typography>
                    <Typography
                      sx={{ fontSize: font.sm, color: homePanelColors.label, fontWeight: 700, flexShrink: 0 }}
                    >
                      {mission.current}／{mission.target}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, (mission.current / mission.target) * 100)}
                    sx={{
                      mt: 1,
                      height: 8,
                      borderRadius: 999,
                      bgcolor: homePanelColors.ground,
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 999,
                        bgcolor: isClaimable ? palette.gold700 : homePanelColors.band,
                      },
                    }}
                  />
                  <Typography sx={{ fontSize: font.sm, color: homePanelColors.label, mt: 1 }}>
                    {locale.reward}：{mission.rewards.map(formatReward).join('、')}
                  </Typography>
                  {isClaimable && choiceReward && (
                    <Box sx={{ mt: 1 }}>
                      <Typography sx={{ fontSize: font.sm, color: homePanelColors.label, mb: 0.75 }}>
                        {locale.choiceLabel}
                      </Typography>
                      <ChangeJobItemChoiceList
                        choices={choiceReward.choices}
                        selectedItemId={selectedItemId}
                        onSelect={(itemId) =>
                          setSelectedItemIds((current) => ({ ...current, [mission.missionId]: itemId }))
                        }
                      />
                    </Box>
                  )}
                  {isClaimable && (
                    <Box sx={{ mt: 1, textAlign: 'right' }}>
                      <Button
                        onClick={() => void handleClaim(mission)}
                        disabled={!canClaim}
                        sx={[panelPrimaryButtonSx, { '&&': { minWidth: 120, borderRadius: 999, fontSize: font.md } }]}
                      >
                        {claimingId === mission.missionId ? locale.claiming : locale.claim}
                      </Button>
                    </Box>
                  )}
                </Box>
              )
            })}
          </Stack>

          <Box
            sx={{ borderTop: `2px dotted ${homePanelColors.divider}`, px: 3, py: 2.5, mt: 'auto', textAlign: 'center' }}
          >
            <Button
              onClick={() => setIsOpen(false)}
              sx={[panelOutlinedButtonSx, { '&&': { minWidth: 120, borderRadius: 999, fontSize: font.md } }]}
            >
              {locale.close}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  )
}
