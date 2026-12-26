import { Alert, Box, Button, Container, Paper, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import HomeNavIconButton from '@/components/common/HomeNavIconButton'
import { outerPagePaperSx } from '@/constants/styles'
import { resolveCharacterAssetPath } from '@/lib/assets'
import { PLAYER_IMAGE_OPTIONS } from '@/lib/playerImages'
import { savePlayerSettingDraft } from '@/lib/playerSettingDraft'
import locale from '../../locale/player-image-list/PlayerImageList.json'
import { palette, withAlpha } from '@/theme/tokens'

export default function PlayerImageList() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 6 } }}>
      <Paper elevation={2} sx={outerPagePaperSx}>
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="flex-end">
            <HomeNavIconButton ariaLabel={locale.backToHome} />
          </Stack>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            <Typography variant="h4">{locale.title}</Typography>
            <Button component={Link} to="/player-setting" variant="outlined">
              {locale.backToSettings}
            </Button>
          </Stack>

          <Alert severity="warning">{locale.rightsNotice}</Alert>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(3, minmax(0, 1fr))',
                md: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 2,
            }}
          >
            {PLAYER_IMAGE_OPTIONS.map((option) => (
              // 押した画像の番号を入力に入れた状態で設定画面へ戻る（保存は設定画面で行う）
              <Paper
                key={option.imageNo}
                component={Link}
                to="/player-setting"
                onClick={() => savePlayerSettingDraft({ imageNo: String(option.imageNo) })}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 3,
                  display: 'grid',
                  gap: 1,
                  color: 'inherit',
                  textDecoration: 'none',
                  cursor: 'pointer',
                }}
              >
                <Typography variant="subtitle2">
                  {locale.imageNoLabel} {option.imageNo}
                </Typography>
                <Box
                  sx={{
                    width: '100%',
                    aspectRatio: '338 / 350',
                    borderRadius: 2,
                    bgcolor: withAlpha(palette.white, 0.75),
                    border: '1px solid',
                    borderColor: 'divider',
                    overflow: 'hidden',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Box
                    component="img"
                    src={resolveCharacterAssetPath(option.fileName) ?? undefined}
                    alt={`${locale.imageNoLabel} ${option.imageNo}`}
                    loading="lazy"
                    sx={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      objectPosition: 'center bottom',
                      display: 'block',
                    }}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
                  {option.fileName}
                </Typography>
              </Paper>
            ))}
          </Box>
        </Stack>
      </Paper>
    </Container>
  )
}
