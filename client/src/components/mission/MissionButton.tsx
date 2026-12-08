import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { SURVEY_URL } from '@/components/home/homeMenu'
import RewardIcon from '@/components/loginbonus/RewardIcon'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { formatReward } from '@/lib/rewardText'
import type { LoginBonusReward } from '@/schema/loginBonus'
import type { Mission } from '@/schema/mission'
import { font, palette, withAlpha } from '@/theme/tokens'
import { Button as MakoButton } from '@bruceblay/materia-ui'
import { makoColors } from '@/components/materia/makoTheme'
import { toMakoButtonVariant } from '@/components/materia/variants'
import homeLocale from '../../../locale/home/Home.json'
import locale from '../../../locale/mission/Mission.json'

type MissionButtonProps = {
  // header：PC のヘッダーの項目。icon：スマホのパネルの見出しに置く白いアイコン
  // mako：materia-ui のヘッダー（PoC）の項目。押したあとのモーダルは MUI のまま
  variant?: 'header' | 'icon' | 'mako'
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

// 行の右に置く「受け取り」「移動」ボタン
const actionButtonSx = { '&&': { flexShrink: 0, minWidth: 88, borderRadius: 999, fontSize: font.sm, px: 1.5 } } as const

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

// 「移動」で開く画面（条件の種類ごと）。全体チャットはホームにあるので閉じるだけ
type MissionDestination = { to: string } | { href: string } | { close: true }

const MISSION_DESTINATIONS: Record<string, MissionDestination> = {
  QuestChallengeCount: { to: '/quest' },
  TreasureMapCount: { to: '/treasure-map' },
  MoveSetChange: { to: '/move-setting' },
  Level: { to: '/training' },
  RebirthCount: { to: '/rebirth' },
  MarketListAndPurchase: { to: '/items' },
  SurveyAnswer: { href: SURVEY_URL },
  GlobalChatPost: { close: true },
}

// アイコンの右下に出す量（例：「1,000」「×3」）
function rewardAmount(reward: LoginBonusReward): string {
  return reward.type === 'Gold' ? reward.goldAmount.toLocaleString() : `×${reward.quantity}`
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
  const navigate = useNavigate()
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

  const handleMove = (destination: MissionDestination) => {
    setIsOpen(false)
    if ('to' in destination) {
      navigate(destination.to)
    } else if ('href' in destination) {
      window.open(destination.href, '_blank', 'noopener,noreferrer')
    }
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
      {variant === 'mako' ? (
        <MakoButton variant={toMakoButtonVariant('text')} onClick={handleOpen} style={{ position: 'relative' }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ whiteSpace: 'nowrap' }}>
            <Box sx={{ display: 'flex', color: makoColors.label }}>
              <MissionIcon sx={{ fontSize: font.xxl }} />
            </Box>
            <span>{locale.button}</span>
          </Stack>
          {claimableCount > 0 && <ClaimableBadge count={claimableCount} top={0} right={0} />}
        </MakoButton>
      ) : variant === 'icon' ? (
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
              const destination = MISSION_DESTINATIONS[mission.conditionType]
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
                  <Typography sx={{ fontSize: font.md, color: homePanelColors.text, fontWeight: 900 }}>
                    {mission.name}
                  </Typography>
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1 }}>
                    {/* 報酬のアイコン。右下に量を出す */}
                    <Box
                      title={mission.rewards.map(formatReward).join('、')}
                      sx={{
                        position: 'relative',
                        flexShrink: 0,
                        width: 56,
                        height: 56,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: homePanelColors.ground,
                        border: `2px solid ${homePanelColors.divider}`,
                        borderRadius: 2,
                      }}
                    >
                      {mission.rewards[0] && <RewardIcon reward={mission.rewards[0]} size={36} />}
                      {mission.rewards[0] && (
                        <Box
                          component="span"
                          sx={{
                            position: 'absolute',
                            right: -2,
                            bottom: -2,
                            px: 0.5,
                            borderRadius: 1,
                            bgcolor: homePanelColors.text,
                            color: palette.white,
                            fontSize: font.xxs,
                            fontWeight: 900,
                            lineHeight: 1.5,
                          }}
                        >
                          {rewardAmount(mission.rewards[0])}
                        </Box>
                      )}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: font.xs, color: homePanelColors.label, fontWeight: 700 }}>
                        {locale.reward}：{mission.rewards.map(formatReward).join('、')}
                      </Typography>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, (mission.current / mission.target) * 100)}
                        sx={{
                          mt: 0.5,
                          height: 8,
                          borderRadius: 999,
                          bgcolor: homePanelColors.divider,
                          '& .MuiLinearProgress-bar': {
                            borderRadius: 999,
                            bgcolor: isClaimable ? palette.gold700 : homePanelColors.band,
                          },
                        }}
                      />
                      <Typography
                        sx={{
                          fontSize: font.xs,
                          color: homePanelColors.label,
                          fontWeight: 700,
                          textAlign: 'center',
                          mt: 0.25,
                        }}
                      >
                        {mission.current} / {mission.target}
                      </Typography>
                    </Box>
                    {isClaimable ? (
                      <Button
                        onClick={() => void handleClaim(mission)}
                        disabled={!canClaim}
                        sx={[panelPrimaryButtonSx, actionButtonSx]}
                      >
                        {claimingId === mission.missionId ? locale.claiming : locale.claim}
                      </Button>
                    ) : destination ? (
                      <Button onClick={() => handleMove(destination)} sx={[panelOutlinedButtonSx, actionButtonSx]}>
                        {locale.move}
                      </Button>
                    ) : null}
                  </Stack>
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
