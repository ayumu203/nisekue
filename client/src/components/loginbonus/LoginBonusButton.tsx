import { useEffect, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { Box, Button, Dialog, DialogContent, Stack, Typography } from '@mui/material'
import { claimLoginBonus, getLoginBonusStatus } from '@/api/loginBonus'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { loginBonusSWRKey } from '@/lib/loginBonus'
import { formatReward, formatRewardAmount } from '@/lib/rewardText'
import RewardIcon from '@/components/loginbonus/RewardIcon'
import type { LoginBonusReward, LoginBonusStatusResponse } from '@/schema/loginBonus'
import { font, palette, withAlpha } from '@/theme/tokens'
import locale from '../../../locale/login-bonus/LoginBonus.json'

type LoginBonusButtonProps = {
  // true のとき、受け取り待ちがあればその日の最初に 1 回だけモーダルを開く（ホームでチュートリアルを終えているときに使う）
  autoOpen?: boolean
}

const AUTO_OPENED_STORAGE_PREFIX = 'nisekue:loginBonusAutoOpened:'

const VISIBLE_DAY_COUNT = 10

type VisibleDay = { dayNo: number; rewards: LoginBonusReward[] }

// 10 日分ずつ並べる。今の累計ログイン日数が入る 10 日を出す。初心者コースのあとは毎日分を繰り返す
function visibleDays(status: LoginBonusStatusResponse): VisibleDay[] {
  const beginner = status.schedule.filter((day) => day.course === 'Beginner')
  const daily = status.schedule.filter((day) => day.course === 'Daily')
  const firstDay = Math.floor(Math.max(status.loginDayCount - 1, 0) / VISIBLE_DAY_COUNT) * VISIBLE_DAY_COUNT + 1
  const days: VisibleDay[] = []
  for (let dayNo = firstDay; dayNo < firstDay + VISIBLE_DAY_COUNT; dayNo++) {
    const rewards =
      dayNo <= beginner.length
        ? beginner[dayNo - 1].rewards
        : daily.length > 0
          ? daily[(dayNo - beginner.length - 1) % daily.length].rewards
          : []
    days.push({ dayNo, rewards })
  }

  return days
}

function readAutoOpened(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

function writeAutoOpened(key: string) {
  try {
    window.localStorage.setItem(key, '1')
  } catch {
    // 保存できなくても、同じタブの中では開き直さないので問題ない
  }
}

export default function LoginBonusButton({ autoOpen = false }: LoginBonusButtonProps) {
  const { session } = useAuth()
  const notify = useNotify()
  const { mutate: mutateGlobal } = useSWRConfig()
  const userId = session?.user.id ?? null
  const accessToken = session?.access_token ?? null
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null)
  const [isClaiming, setIsClaiming] = useState(false)
  const [autoOpenedKey, setAutoOpenedKey] = useState<string | null>(null)

  const { data, error, isLoading, mutate } = useSWR(userId && accessToken ? loginBonusSWRKey(userId) : null, () =>
    getLoginBonusStatus(accessToken ?? ''),
  )

  const pendingDay = data?.pendingDay ?? null
  const choiceReward = data?.pendingRewards.find((reward) => reward.type === 'ChangeJobItem') ?? null

  // 受け取り待ちがあれば、その日数につき 1 回だけ自動で開く
  useEffect(() => {
    if (!autoOpen || !userId || pendingDay === null || !data) {
      return
    }

    const key = `${AUTO_OPENED_STORAGE_PREFIX}${userId}:${data.loginDayCount}`
    if (autoOpenedKey === key || readAutoOpened(key)) {
      return
    }

    writeAutoOpened(key)
    setAutoOpenedKey(key)
    setIsOpen(true)
  }, [autoOpen, userId, pendingDay, data, autoOpenedKey])

  const handleClaim = async () => {
    if (!accessToken || !userId || pendingDay === null) {
      return
    }

    setIsClaiming(true)
    try {
      const result = await claimLoginBonus(
        { dayNo: pendingDay, selectedItemId: choiceReward ? (selectedItemId ?? undefined) : undefined },
        accessToken,
      )
      notify.success(`${locale.receivedPrefix}${result.rewards.map(formatReward).join('、')}`)
      setSelectedItemId(null)
      await mutate()
      await mutateGlobal(['player', userId])
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.loadError)
    } finally {
      setIsClaiming(false)
    }
  }

  const canClaim = pendingDay !== null && !isClaiming && (!choiceReward || selectedItemId !== null)

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        aria-label={locale.button}
        sx={{
          '&&': {
            position: 'relative',
            alignSelf: 'stretch',
            minHeight: 56,
            px: 2.5,
            borderRadius: 0,
            borderLeft: `1px solid ${withAlpha(palette.brown900, 0.25)}`,
            bgcolor: palette.blue300,
            color: palette.blue900,
            fontWeight: 700,
            fontSize: font.sm,
            whiteSpace: 'nowrap',
            boxShadow: 'none',
            transition: 'none',
          },
          '& .MuiTouchRipple-root': {
            display: 'none',
          },
        }}
      >
        {locale.button}
        {pendingDay !== null && (
          <Box
            component="span"
            sx={{
              position: 'absolute',
              top: 6,
              right: 6,
              width: 12,
              height: 12,
              borderRadius: '50%',
              bgcolor: palette.red700,
              border: `2px solid ${palette.white}`,
            }}
          />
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
                {locale.loginDayCount}：{data.loginDayCount}
              </Typography>
            )}
          </Box>

          {data && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                gap: 0.75,
                px: 1.5,
                py: 1.5,
              }}
            >
              {visibleDays(data).map((day) => {
                const isClaimed = day.dayNo <= data.claimedDay
                const isPending = day.dayNo === pendingDay
                return (
                  <Box
                    key={day.dayNo}
                    sx={{
                      position: 'relative',
                      border: `2px solid ${isPending ? palette.yellow : palette.blue300}`,
                      bgcolor: palette.sky,
                      display: 'flex',
                      flexDirection: 'column',
                      minWidth: 0,
                    }}
                  >
                    <Typography
                      sx={{
                        bgcolor: palette.blue700,
                        color: palette.white,
                        fontSize: font.xxs,
                        fontWeight: 900,
                        textAlign: 'center',
                        py: 0.25,
                      }}
                    >
                      {day.dayNo}
                      {locale.dayUnit}
                    </Typography>
                    <Stack
                      direction="row"
                      justifyContent="center"
                      alignItems="flex-end"
                      spacing={0.25}
                      sx={{ flex: 1, px: 0.25, py: 0.75 }}
                    >
                      {day.rewards.map((reward, index) => (
                        <Stack key={index} alignItems="center" sx={{ minWidth: 0 }}>
                          <RewardIcon reward={reward} size={day.rewards.length > 1 ? 24 : 36} />
                          <Typography
                            sx={{ fontSize: font.xxs, color: palette.blue900, fontWeight: 900, whiteSpace: 'nowrap' }}
                          >
                            {formatRewardAmount(reward)}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>
                    {isClaimed && (
                      <Box
                        sx={{
                          position: 'absolute',
                          inset: 0,
                          bgcolor: withAlpha(palette.black, 0.75),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Typography sx={{ fontSize: font.xxs, color: palette.white, fontWeight: 900 }}>
                          {locale.claimed}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )
              })}
            </Box>
          )}

          <Box sx={{ borderTop: `1px solid ${palette.brown900}`, px: 3, py: 2 }}>
            {!data ? (
              <Typography sx={{ fontSize: font.sm, color: palette.gray300, textAlign: 'center' }}>
                {isLoading ? locale.loading : error instanceof Error ? error.message : locale.loadError}
              </Typography>
            ) : pendingDay === null ? (
              <Typography sx={{ fontSize: font.sm, color: palette.gray300, textAlign: 'center' }}>
                {locale.noPending}
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                <Typography sx={{ fontSize: font.sm, color: palette.white, fontWeight: 900, textAlign: 'center' }}>
                  {locale.pendingTitle}：{pendingDay}
                  {locale.dayUnit}
                </Typography>
                {choiceReward && (
                  <Box>
                    <Typography sx={{ fontSize: font.xs, color: palette.gray300, mb: 0.75 }}>
                      {locale.choiceLabel}
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                      {choiceReward.choices.map((choice) => {
                        const isSelected = selectedItemId === choice.itemId
                        return (
                          <Button
                            key={choice.itemId}
                            onClick={() => setSelectedItemId(choice.itemId)}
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
              </Stack>
            )}
            <Stack direction="row" spacing={2} justifyContent="center" sx={{ mt: 2 }}>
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
              {pendingDay !== null && (
                <Button
                  onClick={() => void handleClaim()}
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
                      py: 0.75,
                    },
                    '&&.Mui-disabled': {
                      color: palette.gray600,
                      bgcolor: palette.gray300,
                      borderColor: palette.gray600,
                    },
                  }}
                >
                  {isClaiming ? locale.claiming : locale.claim}
                </Button>
              )}
            </Stack>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  )
}
