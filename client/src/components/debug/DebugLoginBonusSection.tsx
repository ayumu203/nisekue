import { Button, Stack, Typography } from '@mui/material'
import { useSWRConfig } from 'swr'
import { advanceDebugLoginDay, resetDebugLoginBonus } from '@/api/debug'
import DebugSection from '@/components/debug/DebugSection'
import { softGoldButtonSx, softGreenButtonSx } from '@/constants/styles'
import { useDebugAction } from '@/hooks/useDebugAction'
import { loginBonusSWRKey } from '@/lib/loginBonus'
import locale from '../../../locale/debug/Debug.json'

type DebugLoginBonusSectionProps = {
  accessToken: string
  userId: string
}

export default function DebugLoginBonusSection({ accessToken, userId }: DebugLoginBonusSectionProps) {
  const { isRunning, message, run } = useDebugAction()
  const { mutate } = useSWRConfig()

  const handleAdvance = () => {
    let loginDayCount = 0
    void run(
      async () => {
        const result = await advanceDebugLoginDay(accessToken)
        loginDayCount = result.loginDayCount
        await mutate(loginBonusSWRKey(userId))
      },
      () => locale.loginBonus.advanced.replace('{count}', String(loginDayCount)),
    )
  }

  const handleReset = () => {
    void run(async () => {
      await resetDebugLoginBonus(accessToken)
      await mutate(loginBonusSWRKey(userId))
    }, locale.loginBonus.resetDone)
  }

  return (
    <DebugSection title={locale.loginBonus.title} description={locale.loginBonus.description} message={message}>
      <Stack spacing={0.5}>
        <Typography variant="body2">{locale.loginBonus.advanceHelp}</Typography>
        <Stack direction="row">
          <Button variant="contained" sx={softGreenButtonSx} onClick={handleAdvance} disabled={isRunning}>
            {locale.loginBonus.advance}
          </Button>
        </Stack>
      </Stack>
      <Stack spacing={0.5}>
        <Typography variant="body2">{locale.loginBonus.resetHelp}</Typography>
        <Stack direction="row">
          <Button variant="contained" sx={softGoldButtonSx} onClick={handleReset} disabled={isRunning}>
            {locale.loginBonus.reset}
          </Button>
        </Stack>
      </Stack>
    </DebugSection>
  )
}
