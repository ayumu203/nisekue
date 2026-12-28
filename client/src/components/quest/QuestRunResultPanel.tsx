import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material'
import { useEffect, useId, useState } from 'react'
import { softGoldButtonSx, softGreenButtonSx } from '@/constants/styles'
import { resolveCharacterAssetPath, resolvePublicAssetPath } from '@/lib/assets'
import { resolveEndlessBattlefield } from '@/lib/endless'
import questRoomLocale from '../../../locale/quest/QuestRoom.json'
import type { BattleColumn, BattleRow, QuestRunDetailResponse } from '@/schema/quest'
import { font, palette, withAlpha } from '@/theme/tokens'

// 同じステージへの再挑戦。出せないとき（マルチのオーナー以外など）は null
export type QuestRunResultRetry = {
  // クエスト参加のクールダウンの期限（ISO 8601）。null か過去なら押せる
  cooldownUntil: string | null
  // 期限を取り直している間は押せなくする（終了直後は前回の期限が残っているため）
  isCooldownLoading: boolean
  isSubmitting: boolean
  onRetry: () => void
}

type QuestRunResultPanelProps = {
  run: QuestRunDetailResponse
  battlefieldImagePath: string | null
  endlessBestFloor?: number | null
  retry?: QuestRunResultRetry | null
  onLeaveFinishedRun: () => void
  locale: {
    clearTitle: string
    clearSubtitle: string
    failedTitle: string
    failedSubtitle: string
    leaveFinishedRun: string
    retryStage: string
    retryStageCooldown: string
    noImage: string
    rewardTitle: string
    rewardExpLabel: string
    rewardGoldLabel: string
    rewardEquipmentLabel: string
    rewardItemLabel: string
    rewardNone: string
    rewardInventoryFullSkipped: string
  }
}

type LogTone = 'Default' | 'Damage' | 'Ailment' | 'Buff' | 'Heal'

const battleRowOrder: BattleRow[] = ['Front', 'Middle', 'Back']
const battleColumnOrder: BattleColumn[] = ['Left', 'Right']

// 黒い帯の上に出すので、バトル画面のログより明るい色にする
function getLogToneColor(tone: LogTone): string {
  switch (tone) {
    case 'Damage':
    case 'Buff':
      return palette.red300
    case 'Ailment':
      return palette.green400
    case 'Heal':
      return palette.blue300
    default:
      return palette.white
  }
}

// 戦場の背景の上に、黒い帯でタイトルを、その下にパーティを立たせる。下の帯に報酬と「再挑戦」「終了」を並べる
export default function QuestRunResultPanel({
  run,
  battlefieldImagePath,
  endlessBestFloor,
  retry,
  onLeaveFinishedRun,
  locale,
}: QuestRunResultPanelProps) {
  const [isLogOpen, setIsLogOpen] = useState(false)
  const logId = useId()

  // クールダウン中は「再挑戦」を押せなくし、残り秒数を 1 秒ごとに数え直す
  const cooldownUntilMs = retry?.cooldownUntil ? new Date(retry.cooldownUntil).getTime() : null
  const [nowMs, setNowMs] = useState(() => Date.now())
  const isCoolingDown = cooldownUntilMs != null && cooldownUntilMs > nowMs
  const cooldownRemainingSeconds = cooldownUntilMs != null ? Math.ceil((cooldownUntilMs - nowMs) / 1000) : 0

  useEffect(() => {
    if (!isCoolingDown) {
      return
    }

    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isCoolingDown])

  if (run.status !== 'Succeeded' && run.status !== 'Failed') {
    return null
  }

  const isEndless = run.floor.isEndless === true
  const isMirror = run.floor.isMirror === true
  const reachedFloor = run.floor.currentFloorNo
  const isSucceeded = run.status === 'Succeeded'
  const showRewards = isSucceeded || isEndless

  const partyMembers = [...run.partyMembers].sort((left, right) => {
    if (left.position.row !== right.position.row) {
      return battleRowOrder.indexOf(left.position.row) - battleRowOrder.indexOf(right.position.row)
    }

    return battleColumnOrder.indexOf(left.position.column) - battleColumnOrder.indexOf(right.position.column)
  })

  // エンドレスはテーマ帯ごとの背景（バトル画面と同じ）
  const effectiveBattlefieldImagePath = isEndless
    ? (resolveEndlessBattlefield(run.floor.themeNo) ?? battlefieldImagePath)
    : battlefieldImagePath
  const battlefieldImageSrc = resolvePublicAssetPath(
    effectiveBattlefieldImagePath ?? 'image/quest/dummy-battlefield.svg',
  )
  // 失敗は背景を少し暗くする
  const fieldBackground = isSucceeded
    ? `url("${battlefieldImageSrc}")`
    : `linear-gradient(${withAlpha(palette.black, 0.25)}, ${withAlpha(palette.black, 0.25)}), url("${battlefieldImageSrc}")`

  const logs = isSucceeded
    ? []
    : (run.lastTurnResults?.actions.flatMap((action) =>
        action.logEntries.length > 0
          ? action.logEntries
          : action.logs.map((log) => ({
              text: log,
              segments: [{ text: log, tone: 'Default' as const }],
            })),
      ) ?? [])

  const skippedCount = run.rewards.inventoryFullSkippedPlayerIds?.length ?? 0
  const rewardRows = [
    { label: locale.rewardExpLabel, value: `${run.rewards.exp}` },
    { label: locale.rewardGoldLabel, value: `${run.rewards.gold ?? 0}` },
    { label: locale.rewardEquipmentLabel, value: run.rewards.equipmentRewardName ?? locale.rewardNone },
    { label: locale.rewardItemLabel, value: run.rewards.itemRewardName ?? locale.rewardNone },
  ]

  return (
    // 白い箱（GamePanel）の中に端まで広げて置くので、外側の枠と角丸は付けない
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <Box
        sx={{
          flex: 1,
          minHeight: { xs: 400, md: 0 },
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 3,
          pt: { xs: 2, md: 4 },
          pb: 3,
          backgroundImage: fieldBackground,
          backgroundSize: 'cover',
          backgroundPosition: 'center 70%',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <Box
          sx={{
            alignSelf: 'stretch',
            px: { xs: 2, md: 4 },
            py: 2,
            textAlign: 'center',
            backgroundColor: withAlpha(palette.black, 0.5),
          }}
        >
          <Typography
            component="h3"
            sx={{
              fontWeight: 800,
              letterSpacing: '0.08em',
              lineHeight: 1.2,
              fontSize: { xs: font.xxxl, md: font.display },
              color: isSucceeded ? palette.blue300 : palette.red300,
              textShadow: `0 3px 0 ${isSucceeded ? palette.blue900 : palette.black}`,
            }}
          >
            {isSucceeded ? locale.clearTitle : locale.failedTitle}
          </Typography>
          <Typography sx={{ mt: 1, fontSize: { xs: font.sm, md: font.lg }, color: palette.white }}>
            {isSucceeded ? locale.clearSubtitle : locale.failedSubtitle}
          </Typography>

          {isEndless ? (
            <Stack direction="row" spacing={6} justifyContent="center" sx={{ mt: 1.5 }}>
              <Stack alignItems="center" spacing={0.5}>
                <Typography sx={{ fontSize: font.sm, color: palette.white }}>
                  {questRoomLocale.endless.reachedFloorLabel}
                </Typography>
                <Typography sx={{ fontSize: font.display, fontWeight: 900, lineHeight: 1, color: palette.gold300 }}>
                  {reachedFloor}
                </Typography>
              </Stack>
              {endlessBestFloor != null ? (
                <Stack alignItems="center" spacing={0.5}>
                  <Typography sx={{ fontSize: font.sm, color: palette.white }}>
                    {questRoomLocale.endless.bestFloorLabel}
                  </Typography>
                  <Typography sx={{ fontSize: font.display, fontWeight: 900, lineHeight: 1, color: palette.white }}>
                    {Math.max(endlessBestFloor, reachedFloor)}
                  </Typography>
                </Stack>
              ) : null}
            </Stack>
          ) : null}

          {logs.length > 0 ? (
            <>
              <ButtonBase
                disableRipple
                aria-expanded={isLogOpen}
                aria-controls={logId}
                onClick={() => setIsLogOpen((current) => !current)}
                sx={{
                  mt: 1.5,
                  px: 2,
                  height: 40,
                  gap: 1,
                  fontFamily: 'inherit',
                  fontSize: font.md,
                  color: palette.white,
                }}
              >
                {questRoomLocale.lastTurnLogTitle}
                <KeyboardArrowDownRoundedIcon
                  fontSize="small"
                  sx={{ transform: isLogOpen ? 'rotate(180deg)' : 'none' }}
                />
              </ButtonBase>
              {isLogOpen ? (
                // 帯の中に出して帯ごと下へ伸ばす（パーティには重ねない）
                <Box id={logId} sx={{ mt: 1 }}>
                  <Stack
                    spacing={0.75}
                    sx={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      px: { xs: 2, md: 4 },
                      py: 2.5,
                      border: `1px solid ${withAlpha(palette.white, 0.25)}`,
                    }}
                  >
                    {logs.map((log, index) => (
                      <Typography key={index} sx={{ fontSize: { xs: font.sm, md: font.md }, lineHeight: 1.4 }}>
                        {log.segments.map((segment, segmentIndex) => (
                          <Box
                            key={segmentIndex}
                            component="span"
                            sx={{ color: getLogToneColor(segment.tone), whiteSpace: 'pre-wrap' }}
                          >
                            {segment.text}
                          </Box>
                        ))}
                      </Typography>
                    ))}
                  </Stack>
                </Box>
              ) : null}
            </>
          ) : null}
        </Box>

        <Stack
          direction="row"
          useFlexGap
          flexWrap="wrap"
          justifyContent="center"
          alignItems="flex-end"
          sx={{ gap: { xs: 1.5, md: 6 }, px: 2 }}
        >
          {partyMembers.map((member) => {
            const imageSrc = resolveCharacterAssetPath(member.imagePath)

            return (
              <Stack
                key={member.participantId}
                alignItems="center"
                spacing={1}
                sx={{
                  opacity: isSucceeded ? 1 : member.isDead ? 0.55 : 0.82,
                  filter: isSucceeded ? 'none' : 'grayscale(0.2)',
                }}
              >
                {imageSrc ? (
                  <Box
                    component="img"
                    src={imageSrc}
                    alt={member.displayName}
                    sx={{ height: { xs: 120, sm: 160, md: 220 }, width: 'auto', display: 'block' }}
                  />
                ) : (
                  <Stack
                    alignItems="center"
                    justifyContent="center"
                    sx={{ width: 96, height: { xs: 120, sm: 160, md: 220 } }}
                  >
                    <Typography sx={{ fontSize: font.xs, color: palette.white }}>{locale.noImage}</Typography>
                  </Stack>
                )}
                <Typography
                  sx={{
                    maxWidth: 160,
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 1,
                    fontSize: { xs: font.xs, md: font.md },
                    fontWeight: 700,
                    textAlign: 'center',
                    wordBreak: 'break-word',
                    color: palette.brown900,
                    backgroundColor: withAlpha(palette.white, 0.9),
                  }}
                >
                  {member.displayName}
                </Typography>
              </Stack>
            )
          })}
        </Stack>
      </Box>

      <Box
        sx={{
          flex: 'none',
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: 'stretch',
          gap: { xs: 2, md: 3 },
          px: { xs: 2, md: 4 },
          py: 2.5,
          backgroundColor: isSucceeded ? palette.cream : palette.gray300,
          borderTop: `1px solid ${isSucceeded ? palette.brown200 : palette.gray600}`,
        }}
      >
        {showRewards ? (
          <>
            <Typography
              sx={{
                flex: 'none',
                display: 'flex',
                alignItems: 'center',
                fontSize: font.lg,
                fontWeight: 800,
                color: isSucceeded ? palette.gold700 : palette.brown900,
              }}
            >
              {locale.rewardTitle}
            </Typography>
            <Stack spacing={1} sx={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
              {isMirror ? (
                <Typography sx={{ fontSize: font.md, fontWeight: 700, color: palette.brown900 }}>
                  {questRoomLocale.mirror.noReward}
                </Typography>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                    gap: 1.5,
                  }}
                >
                  {rewardRows.map((reward) => (
                    <Stack
                      key={reward.label}
                      spacing={0.5}
                      sx={{
                        minWidth: 0,
                        px: 2,
                        py: 1.5,
                        borderRadius: 1.5,
                        border: `1px solid ${withAlpha(palette.gold700, 0.25)}`,
                        backgroundColor: palette.white,
                      }}
                    >
                      <Typography sx={{ fontSize: font.sm, fontWeight: 700, color: palette.gold700 }}>
                        {reward.label}
                      </Typography>
                      <Typography
                        noWrap
                        sx={{ fontSize: { xs: font.lg, md: font.xxl }, fontWeight: 700, color: palette.brown900 }}
                      >
                        {reward.value}
                      </Typography>
                    </Stack>
                  ))}
                </Box>
              )}
              {skippedCount > 0 ? (
                <Typography sx={{ fontSize: font.sm, color: palette.brown500 }}>
                  {locale.rewardInventoryFullSkipped.replace('{{count}}', String(skippedCount))}
                </Typography>
              ) : null}
            </Stack>
          </>
        ) : (
          <Box sx={{ flex: 1, display: { xs: 'none', md: 'block' } }} />
        )}
        {/* スマホは横に並べ、PC は縦に積む */}
        <Stack direction={{ xs: 'row', md: 'column' }} spacing={1.5} sx={{ flex: 'none', width: { md: 200 } }}>
          {retry ? (
            <Button
              variant="contained"
              disabled={isCoolingDown || retry.isCooldownLoading || retry.isSubmitting}
              onClick={retry.onRetry}
              sx={{
                flex: { xs: 1, md: 'none' },
                minHeight: { xs: 48, md: 56 },
                flexDirection: 'column',
                lineHeight: 1.2,
                fontSize: font.xl,
                fontWeight: 800,
                ...softGoldButtonSx,
              }}
            >
              {locale.retryStage}
              {isCoolingDown ? (
                <Box component="span" sx={{ fontSize: font.sm, fontWeight: 700 }}>
                  {locale.retryStageCooldown.replace('{{seconds}}', String(cooldownRemainingSeconds))}
                </Box>
              ) : null}
            </Button>
          ) : null}
          <Button
            variant="contained"
            disabled={retry?.isSubmitting === true}
            onClick={onLeaveFinishedRun}
            sx={{
              flex: { xs: 1, md: 'none' },
              minHeight: { xs: 48, md: retry ? 56 : 72 },
              fontSize: font.xl,
              fontWeight: 800,
              ...softGreenButtonSx,
            }}
          >
            {locale.leaveFinishedRun}
          </Button>
        </Stack>
      </Box>
    </Box>
  )
}
