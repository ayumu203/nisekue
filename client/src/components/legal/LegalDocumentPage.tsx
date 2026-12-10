import type { ReactNode } from 'react'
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
  // タイトルの上に出す英字の小見出し（スペシャルサンクスの「CREDITS」と同じ）
  overline: string
  title: string
  intro: string
  sections: LegalDocumentSection[]
}

type LegalDocumentPageProps = {
  // ヘッダーメニューで今いる画面として示す項目（homeMenu の key）
  currentKey: string
  document: LegalDocument
}

const frameColor = palette.teal700

// スペシャルサンクスのカードと同じ見た目のカード
function SectionCard({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 3,
        p: { xs: 2, sm: 2.5 },
        borderColor: palette.brown200,
        backgroundColor: palette.cream,
      }}
    >
      <Stack spacing={1.5}>
        <Typography component="h2" variant="h6" fontWeight={900} lineHeight={1.2}>
          {heading}
        </Typography>
        {children}
      </Stack>
    </Paper>
  )
}

// カードの中の白い枠（スペシャルサンクスの URL の枠と同じ）
function InnerBox({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        px: 1.5,
        py: 1.5,
        borderColor: palette.brown200,
        backgroundColor: palette.white,
      }}
    >
      <Stack spacing={0.5}>
        {label ? (
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
        ) : null}
        {children}
      </Stack>
    </Paper>
  )
}

function Paragraphs({ paragraphs }: { paragraphs?: string[] }) {
  return paragraphs?.map((paragraph) => (
    <Typography key={paragraph} variant="body2">
      {paragraph}
    </Typography>
  ))
}

// 利用規約・プライバシーポリシーの画面。ログインしていなくても開ける
export default function LegalDocumentPage({ currentKey, document }: LegalDocumentPageProps) {
  const { session } = useAuth()
  const isDesktop = useMediaQuery((theme: Theme) => theme.breakpoints.up('sm'), { noSsr: true })
  // ヘッダーメニューが出ないときは、スペシャルサンクスと同じくホームボタンを出す
  const showHeader = isDesktop && session != null

  const contactUrl = siteOperator.contactUrl || REPORT_URL
  const contactText = siteOperator.contactUrl || commonLocale.reportFormLabel

  return (
    <GamePageFrame currentKey={currentKey} currentColor={frameColor} background={gamePageBackground}>
      <Stack spacing={{ xs: 1.5, sm: 2.5 }}>
        {showHeader ? null : (
          <Stack direction="row" justifyContent="flex-start">
            <HomeNavIconButton ariaLabel={commonLocale.backToHome} />
          </Stack>
        )}

        <Paper
          variant="outlined"
          sx={{
            borderRadius: 3,
            p: { xs: 2, sm: 2.5 },
            borderColor: palette.brown200,
            backgroundColor: frameColor,
          }}
        >
          <Stack spacing={2}>
            <Stack spacing={1.5}>
              <Typography variant="overline" sx={{ letterSpacing: '0.18em', color: withAlpha(palette.cream, 0.75) }}>
                {document.overline}
              </Typography>
              <Typography component="h1" variant="h4" fontWeight={900} color={palette.cream} lineHeight={1.1}>
                {document.title}
              </Typography>
              <Typography color={withAlpha(palette.cream, 0.9)}>{document.intro}</Typography>
              <Typography variant="body2" color={withAlpha(palette.cream, 0.75)}>
                {commonLocale.updatedAtLabel}：{legalDocumentsUpdatedAt}
              </Typography>
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                gap: 1.5,
              }}
            >
              {document.sections.map((section) => (
                <SectionCard key={section.heading} heading={section.heading}>
                  <Paragraphs paragraphs={section.body} />
                  {section.items ? (
                    <InnerBox>
                      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {section.items.map((item) => (
                          <Typography key={item} component="li" variant="body2" sx={{ '& + &': { mt: 0.5 } }}>
                            {item}
                          </Typography>
                        ))}
                      </Box>
                    </InnerBox>
                  ) : null}
                  <Paragraphs paragraphs={section.note} />
                </SectionCard>
              ))}

              <SectionCard heading={commonLocale.contactHeading}>
                {siteOperator.name ? (
                  <InnerBox label={commonLocale.operatorLabel}>
                    <Typography>{siteOperator.name}</Typography>
                  </InnerBox>
                ) : null}
                <InnerBox label={commonLocale.contactLabel}>
                  <MuiLink
                    href={contactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="always"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {contactText}
                  </MuiLink>
                </InnerBox>
              </SectionCard>
            </Box>
          </Stack>
        </Paper>
      </Stack>
    </GamePageFrame>
  )
}
