import { Box, Link as MuiLink, Paper, Stack, Typography, useMediaQuery, type Theme } from '@mui/material'
import GamePageFrame from '@/components/common/GamePageFrame'
import HomeNavIconButton from '@/components/common/HomeNavIconButton'
import { REPORT_URL } from '@/components/home/homeMenu'
import { gamePageBackground } from '@/constants/styles'
import { legalDocumentsUpdatedAt, siteOperator } from '@/constants/siteInfo'
import { useAuth } from '@/contexts/useAuth'
import commonLocale from '../../../locale/legal/Common.json'
import { palette, withAlpha } from '@/theme/tokens'

export type LegalDocumentSection = {
  heading: string
  body?: string[]
  items?: string[]
  // 箇条書きのあとに出す補足
  note?: string[]
}

export type LegalDocument = {
  title: string
  intro: string
  sections: LegalDocumentSection[]
}

type LegalDocumentPageProps = {
  // ヘッダーメニューで今いる画面として示す項目（homeMenu の key）
  currentKey: string
  document: LegalDocument
}

const headerColor = palette.teal700

function SectionHeading({ number, children }: { number: number; children: string }) {
  return (
    <Typography component="h2" variant="h6" fontWeight={900} lineHeight={1.3}>
      {number}. {children}
    </Typography>
  )
}

// 利用規約・プライバシーポリシーの画面。ログインしていなくても開ける
export default function LegalDocumentPage({ currentKey, document }: LegalDocumentPageProps) {
  const { session } = useAuth()
  const isDesktop = useMediaQuery((theme: Theme) => theme.breakpoints.up('sm'), { noSsr: true })
  const showHeader = isDesktop && session != null

  const contactUrl = siteOperator.contactUrl || REPORT_URL
  const contactText = siteOperator.contactUrl || commonLocale.reportFormLabel

  return (
    <GamePageFrame currentKey={currentKey} currentColor={headerColor} background={gamePageBackground}>
      <Stack spacing={{ xs: 1.5, sm: 2.5 }} sx={{ maxWidth: 880, mx: 'auto' }}>
        {showHeader ? null : (
          <Stack direction="row" justifyContent="flex-start">
            <HomeNavIconButton ariaLabel={commonLocale.backToHome} />
          </Stack>
        )}

        <Paper
          variant="outlined"
          sx={{ borderRadius: 3, overflow: 'hidden', borderColor: palette.brown200, backgroundColor: palette.cream }}
        >
          <Box sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 }, backgroundColor: headerColor }}>
            <Typography component="h1" variant="h4" fontWeight={900} color={palette.cream} lineHeight={1.1}>
              {document.title}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, color: withAlpha(palette.cream, 0.9) }}>
              {commonLocale.updatedAtLabel}：{legalDocumentsUpdatedAt}
            </Typography>
          </Box>

          <Stack spacing={3} sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
            <Typography>{document.intro}</Typography>

            {document.sections.map((section, index) => (
              <Stack key={section.heading} spacing={1}>
                <SectionHeading number={index + 1}>{section.heading}</SectionHeading>
                {section.body?.map((paragraph) => (
                  <Typography key={paragraph}>{paragraph}</Typography>
                ))}
                {section.items ? (
                  <Box component="ul" sx={{ m: 0, pl: 3 }}>
                    {section.items.map((item) => (
                      <Typography key={item} component="li" sx={{ mb: 0.5 }}>
                        {item}
                      </Typography>
                    ))}
                  </Box>
                ) : null}
                {section.note?.map((paragraph) => (
                  <Typography key={paragraph}>{paragraph}</Typography>
                ))}
              </Stack>
            ))}

            <Stack spacing={1}>
              <SectionHeading number={document.sections.length + 1}>{commonLocale.contactHeading}</SectionHeading>
              {siteOperator.name ? (
                <Typography>
                  {commonLocale.operatorLabel}：{siteOperator.name}
                </Typography>
              ) : null}
              <Typography sx={{ overflowWrap: 'anywhere' }}>
                {commonLocale.contactLabel}：
                <MuiLink
                  href={contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  underline="always"
                  sx={{ color: palette.blue700 }}
                >
                  {contactText}
                </MuiLink>
              </Typography>
            </Stack>
          </Stack>
        </Paper>
      </Stack>
    </GamePageFrame>
  )
}
