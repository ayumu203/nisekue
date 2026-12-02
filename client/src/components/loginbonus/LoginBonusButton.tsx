import { useEffect, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { Box, Button, Dialog, DialogContent, Stack, Typography } from '@mui/material'
import { claimLoginBonus, getLoginBonusStatus } from '@/api/loginBonus'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { loginBonusSWRKey } from '@/lib/loginBonus'
import type { GrantedReward, LoginBonusReward } from '@/schema/loginBonus'
import { font, palette, withAlpha } from '@/theme/tokens'
import locale from '../../../locale/login-bonus/LoginBonus.json'

type LoginBonusButtonProps = {
  // true のとき、受け取り待ちがあればその日の最初に 1 回だけモーダルを開く（ホームでチュートリアルを終えているときに使う）
  autoOpen?: boolean
}

const AUTO_OPENED_STORAGE_PREFIX = 'nisekue:loginBonusAutoOpened:'

function formatReward(reward: LoginBonusReward | GrantedReward): string {
  switch (reward.type) {
    case 'Gold':
      return `${reward.goldAmount.toLocaleString()} ${locale.goldUnit}`
    case 'ChangeJobItem':
      return `${'jobRank' in reward && reward.jobRank !== null ? reward.jobRank : ''}${locale.changeJobItem} ${locale.quantityPrefix}${reward.quantity}`
    default:
      return `${reward.name} ${locale.quantityPrefix}${reward.quantity}`
  }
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
            <Stack spacing={0.5} sx={{ px: 2, py: 1.5 }}>
              {data.schedule.map((day) => {
                const absoluteDay = day.course === 'Beginner' ? day.dayNo : data.beginnerDays + day.dayNo
                const isDaily = day.course === 'Daily'
                const isClaimed = !isDaily && absoluteDay <= data.claimedDay
                const isPending = !isDaily && absoluteDay === pendingDay
                return (
                  <Stack
                    key={`${day.course}-${day.dayNo}`}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{
                      px: 1,
                      py: 0.75,
                      border: `1px solid ${isPending ? palette.yellow : palette.brown900}`,
                      bgcolor: isClaimed ? withAlpha(palette.white, 0.1) : 'transparent',
                    }}
                  >
                    <Typography
                      sx={{ fontSize: font.xs, color: palette.gold300, fontWeight: 900, minWidth: 72, flexShrink: 0 }}
                    >
                      {isDaily
                        ? `${data.beginnerDays + 1}${locale.dayUnit}${locale.dailyLabel}`
                        : `${absoluteDay}${locale.dayUnit}`}
                    </Typography>
                    <Typography sx={{ fontSize: font.xs, color: palette.white, flex: 1 }}>
                      {day.rewards.map(formatReward).join('、')}
                    </Typography>
                    {isClaimed && (
                      <Typography sx={{ fontSize: font.xxs, color: palette.gray300, flexShrink: 0 }}>
                        {locale.claimed}
                      </Typography>
                    )}
                  </Stack>
                )
              })}
            </Stack>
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
