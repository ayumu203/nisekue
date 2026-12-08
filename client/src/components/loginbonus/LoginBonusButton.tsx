import { useEffect, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  SvgIcon,
  type SvgIconProps,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { homePanelColors, panelOutlinedButtonSx, panelPrimaryButtonSx } from '@/constants/styles'
import { claimLoginBonus, getLoginBonusStatus } from '@/api/loginBonus'
import HomeNavIconButton from '@/components/common/HomeNavIconButton'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { loginBonusSWRKey } from '@/lib/loginBonus'
import { formatReward } from '@/lib/rewardText'
import RewardIcon from '@/components/loginbonus/RewardIcon'
import { font, palette, withAlpha } from '@/theme/tokens'
import { Button as MakoButton } from '@bruceblay/materia-ui'
import { makoColors } from '@/components/materia/makoTheme'
import { toMakoButtonVariant } from '@/components/materia/variants'
import { resolvePublicAssetPath } from '@/lib/assets'
import homeLocale from '../../../locale/home/Home.json'
import locale from '../../../locale/login-bonus/LoginBonus.json'
import { getGuidePortraitPlacement, TUTORIAL_GUIDES, type TutorialGuideId } from '@/components/common/tutorialGuides'
import ChangeJobItemChoiceList from '@/components/loginbonus/ChangeJobItemChoiceList'

type LoginBonusButtonProps = {
  // true のとき、受け取り待ちがあればその日の最初に 1 回だけモーダルを開く（ホームでチュートリアルを終えているときに使う）
  autoOpen?: boolean
  // header：PC のヘッダーの項目。icon：スマホのパネルの見出しに置く白いアイコン
  // mako：materia-ui のヘッダー（PoC）の項目。押したあとのモーダルは MUI のまま
  variant?: 'header' | 'icon' | 'mako'
}

const AUTO_OPENED_STORAGE_PREFIX = 'nisekue:loginBonusAutoOpened:'

// 案内役は、チュートリアルのキャラを累計ログイン日数で日替わりにする
const HOST_IDS = Object.keys(TUTORIAL_GUIDES) as TutorialGuideId[]

function hostFor(loginDayCount: number) {
  const id = HOST_IDS[Math.max(loginDayCount - 1, 0) % HOST_IDS.length]
  // セリフはキャラごとに口調を変える（チュートリアルと同じ話し方）
  return { ...TUTORIAL_GUIDES[id], messages: locale.hosts[id] }
}

// マスを W の形に並べる。横 6 マスの格子で、n 日目を n 列目から 2 列分、奇数日は上の段・偶数日は下の段に置く
const W_COLUMN_COUNT = 6

function wPlacement(index: number) {
  return { gridColumn: `${index + 1} / span 2`, gridRow: index % 2 === 0 ? 1 : 2 }
}

const BAR_DIVIDER_COLOR = withAlpha(palette.brown900, 0.25)

function GiftIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M20 6h-2.18c.11-.31.18-.65.18-1a3 3 0 0 0-5.5-1.65l-.5.67-.5-.68A3 3 0 0 0 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2m-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1M9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1m11 15H4v-2h16zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20z" />
    </SvgIcon>
  )
}

// 受け取り待ちがあることを示す赤い点
function PendingDot({ top, right }: { top: number; right: number }) {
  return (
    <Box
      component="span"
      sx={{
        position: 'absolute',
        top,
        right,
        width: 12,
        height: 12,
        borderRadius: '50%',
        bgcolor: palette.red700,
        border: `2px solid ${palette.white}`,
      }}
    />
  )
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

export default function LoginBonusButton({ autoOpen = false, variant = 'header' }: LoginBonusButtonProps) {
  const { session } = useAuth()
  const notify = useNotify()
  const { mutate: mutateGlobal } = useSWRConfig()
  const userId = session?.user.id ?? null
  const accessToken = session?.access_token ?? null
  const [isOpen, setIsOpen] = useState(false)
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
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

  const host = hostFor(data?.loginDayCount ?? 1)
  const hostPlacement = getGuidePortraitPlacement(host)
  const isFinished = data !== undefined && pendingDay === null && data.claimedDay >= data.schedule.length
  const hostMessage =
    pendingDay !== null ? host.messages.pending : isFinished ? host.messages.finished : host.messages.done

  const canClaim = pendingDay !== null && !isClaiming && (!choiceReward || selectedItemId !== null)

  return (
    <>
      {variant === 'mako' ? (
        <MakoButton
          variant={toMakoButtonVariant('text')}
          onClick={() => setIsOpen(true)}
          style={{ position: 'relative' }}
        >
          <Stack direction="row" alignItems="center" spacing={1} sx={{ whiteSpace: 'nowrap' }}>
            <Box sx={{ display: 'flex', color: makoColors.label }}>
              <GiftIcon sx={{ fontSize: font.xxl }} />
            </Box>
            <span>{locale.button}</span>
          </Stack>
          {pendingDay !== null && <PendingDot top={4} right={4} />}
        </MakoButton>
      ) : variant === 'icon' ? (
        <IconButton
          onClick={() => setIsOpen(true)}
          aria-label={locale.button}
          sx={{ position: 'relative', width: 44, height: 44, borderRadius: 0, color: palette.white }}
        >
          <GiftIcon sx={{ fontSize: font.xxl }} />
          {pendingDay !== null && <PendingDot top={6} right={6} />}
        </IconButton>
      ) : (
        // ヘッダーのほかの項目（クエストなど）と同じ見た目にする
        <Button
          onClick={() => setIsOpen(true)}
          startIcon={<GiftIcon />}
          sx={{
            '&&': {
              position: 'relative',
              alignSelf: 'stretch',
              minHeight: 56,
              px: 2.5,
              borderRadius: 0,
              borderLeft: `1px solid ${BAR_DIVIDER_COLOR}`,
              borderRight: `1px solid ${BAR_DIVIDER_COLOR}`,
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
          }}
        >
          {locale.button}
          {pendingDay !== null && <PendingDot top={8} right={8} />}
        </Button>
      )}
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        maxWidth="lg"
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
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="stretch">
            {/* 案内役のキャラと吹き出し。PC は左に立ち絵、スマホは上に顔と吹き出しを横に並べる */}
            <Box
              sx={{
                flex: { xs: 'none', sm: '0 0 320px' },
                display: 'flex',
                flexDirection: { xs: 'row', sm: 'column' },
                alignItems: { xs: 'center', sm: 'stretch' },
                gap: 1.5,
                px: { xs: 1.5, sm: 0 },
                pt: { xs: 2, sm: 3 },
                overflow: 'hidden',
              }}
            >
              <Box
                sx={{
                  order: { xs: 1, sm: 0 },
                  flex: { xs: 1, sm: 'none' },
                  mx: { sm: 2 },
                  bgcolor: palette.white,
                  border: `2px solid ${homePanelColors.divider}`,
                  borderRadius: 3,
                  px: 2,
                  py: 1.5,
                }}
              >
                <Typography
                  sx={{
                    fontSize: { xs: font.sm, sm: font.md },
                    color: homePanelColors.text,
                    fontWeight: 700,
                    lineHeight: 1.6,
                    // セリフは文の区切りで改行してある（1 行 15 文字まで）
                    whiteSpace: 'pre-line',
                  }}
                >
                  {hostMessage}
                </Typography>
              </Box>
              {/* スマホ：顔のあたりを丸く切り抜く（チュートリアルと同じ位置合わせ） */}
              <Box
                sx={{
                  display: { xs: 'block', sm: 'none' },
                  position: 'relative',
                  width: 88,
                  height: 88,
                  flexShrink: 0,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: `2px solid ${homePanelColors.divider}`,
                  bgcolor: palette.white,
                }}
              >
                <Box
                  component="img"
                  src={resolvePublicAssetPath(host.image)}
                  alt={host.name}
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: `${hostPlacement.left * 100}%`,
                    width: `${host.zoom * 100}%`,
                    maxWidth: 'none',
                    mt: `${hostPlacement.top * 100}%`,
                  }}
                />
              </Box>
              {/* PC：下に寄せた立ち絵 */}
              <Box
                component="img"
                src={resolvePublicAssetPath(host.image)}
                alt={host.name}
                sx={{
                  display: { xs: 'none', sm: 'block' },
                  width: '100%',
                  mt: 'auto',
                  objectFit: 'contain',
                  objectPosition: 'bottom',
                }}
              />
            </Box>
            {data && (
              <Box sx={{ flex: 1, minWidth: 0, position: 'relative', px: { xs: 1, sm: 3 }, py: { xs: 2, sm: 3 } }}>
                <Box
                  sx={{
                    position: 'relative',
                    display: 'grid',
                    gridTemplateColumns: `repeat(${W_COLUMN_COUNT}, 1fr)`,
                    // 上下の段の高さをそろえ、どのマスも同じ大きさにする
                    gridTemplateRows: 'repeat(2, 1fr)',
                    columnGap: { xs: 0.5, sm: 1 },
                    rowGap: { xs: 1.5, sm: 3 },
                  }}
                >
                  {/* マスどうしをつなぐ点線（W の線） */}
                  <Box
                    component="svg"
                    viewBox={`0 0 ${W_COLUMN_COUNT} 2`}
                    preserveAspectRatio="none"
                    aria-hidden
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                  >
                    <polyline
                      points={data.schedule.map((_, index) => `${index + 1},${index % 2 === 0 ? 0.5 : 1.5}`).join(' ')}
                      fill="none"
                      stroke={homePanelColors.divider}
                      strokeWidth={4}
                      strokeDasharray="2 8"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </Box>
                  {data.schedule.map((day, index) => {
                    const dayNo = index + 1
                    const isClaimed = dayNo <= data.claimedDay
                    const isPending = dayNo === pendingDay
                    return (
                      <Box
                        key={dayNo}
                        sx={{
                          ...wPlacement(index),
                          position: 'relative',
                          zIndex: 1,
                          border: `3px solid ${isPending ? palette.yellow : homePanelColors.divider}`,
                          boxShadow: isPending ? `0 0 0 2px ${palette.gold700}` : 'none',
                          borderRadius: 2,
                          bgcolor: palette.white,
                          display: 'flex',
                          flexDirection: 'column',
                          minWidth: 0,
                          overflow: 'hidden',
                        }}
                      >
                        <Typography
                          sx={{
                            bgcolor: isPending ? palette.gold700 : homePanelColors.bandSelected,
                            color: palette.white,
                            fontSize: { xs: font.sm, sm: font.lg },
                            fontWeight: 900,
                            textAlign: 'center',
                            py: 0.5,
                          }}
                        >
                          {dayNo}
                          {locale.dayUnit}
                        </Typography>
                        <Stack spacing={1} justifyContent="center" sx={{ flex: 1, px: 0.75, py: { xs: 1, sm: 1.5 } }}>
                          {day.rewards.map((reward, rewardIndex) => (
                            <Stack key={rewardIndex} alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
                              <RewardIcon reward={reward} size={fullScreen ? 40 : 56} />
                              <Typography
                                sx={{
                                  fontSize: { xs: font.xs, sm: font.md },
                                  color: homePanelColors.text,
                                  fontWeight: 900,
                                  lineHeight: 1.3,
                                  textAlign: 'center',
                                  wordBreak: 'keep-all',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                {formatReward(reward)}
                              </Typography>
                            </Stack>
                          ))}
                        </Stack>
                        {isClaimed && (
                          <Box
                            sx={{
                              position: 'absolute',
                              inset: 0,
                              bgcolor: withAlpha(palette.brown900, 0.75),
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Typography
                              sx={{ fontSize: { xs: font.sm, sm: font.lg }, color: palette.white, fontWeight: 900 }}
                            >
                              {locale.claimed}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    )
                  })}
                </Box>
              </Box>
            )}
          </Stack>

          <Box sx={{ borderTop: `2px dotted ${homePanelColors.divider}`, px: 3, py: 2.5, mt: 'auto' }}>
            {!data ? (
              <Typography sx={{ fontSize: font.md, color: homePanelColors.label, textAlign: 'center' }}>
                {isLoading ? locale.loading : error instanceof Error ? error.message : locale.loadError}
              </Typography>
            ) : pendingDay === null ? (
              <Typography sx={{ fontSize: font.md, color: homePanelColors.label, textAlign: 'center' }}>
                {isFinished ? locale.finished : locale.noPending}
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                <Typography
                  sx={{ fontSize: font.lg, color: homePanelColors.text, fontWeight: 900, textAlign: 'center' }}
                >
                  {locale.pendingTitle}：{pendingDay}
                  {locale.dayUnit}
                </Typography>
                {choiceReward && (
                  <Box>
                    <Typography sx={{ fontSize: font.sm, color: homePanelColors.label, mb: 0.75, textAlign: 'center' }}>
                      {locale.choiceLabel}
                    </Typography>
                    <ChangeJobItemChoiceList
                      choices={choiceReward.choices}
                      selectedItemId={selectedItemId}
                      onSelect={setSelectedItemId}
                    />
                  </Box>
                )}
              </Stack>
            )}
            <Stack direction="row" spacing={2} justifyContent="center" sx={{ mt: 2.5 }}>
              <Button
                onClick={() => setIsOpen(false)}
                sx={[panelOutlinedButtonSx, { '&&': { minWidth: 120, borderRadius: 999, fontSize: font.md } }]}
              >
                {locale.close}
              </Button>
              {pendingDay !== null && (
                <Button
                  onClick={() => void handleClaim()}
                  disabled={!canClaim}
                  sx={[panelPrimaryButtonSx, { '&&': { minWidth: 120, borderRadius: 999, fontSize: font.md } }]}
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
