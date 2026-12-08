import { Button, Paper, Stack, Typography } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import GamePageFrame from '@/components/common/GamePageFrame'
import { gamePageBackground } from '@/constants/styles'
import locale from '../../locale/not-found/NotFound.json'
import { palette } from '@/theme/tokens'

// 存在しない URL の画面。リダイレクトせずにここを出す（ログインしていなくても同じ）
export default function NotFound() {
  const location = useLocation()

  return (
    <GamePageFrame currentKey="notFound" currentColor={palette.brown900} background={gamePageBackground}>
      {/* SPA のため HTTP ステータスは 200 で返る。検索結果に載らないようにする */}
      <meta name="robots" content="noindex" />
      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: '70dvh' }}>
        <Paper
          variant="outlined"
          sx={{
            width: '100%',
            maxWidth: 480,
            borderRadius: 3,
            p: { xs: 3, sm: 4 },
            borderColor: palette.brown200,
            backgroundColor: palette.cream,
          }}
        >
          <Stack spacing={2} alignItems="center" textAlign="center">
            <Typography component="p" variant="h1" fontWeight={900} color={palette.brown900} lineHeight={1}>
              {locale.code}
            </Typography>
            <Typography component="h1" variant="h5" fontWeight={900}>
              {locale.title}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {locale.pathLabel}：{location.pathname}
            </Typography>
            <Button component={Link} to="/" variant="contained" color="primary">
              {locale.backToHome}
            </Button>
          </Stack>
        </Paper>
      </Stack>
    </GamePageFrame>
  )
}
