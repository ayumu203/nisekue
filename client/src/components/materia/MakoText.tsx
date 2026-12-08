import type { TypographyVariant } from '@mui/material'
import type { ReactNode } from 'react'
import { makoColors } from '@/components/materia/makoTheme'
import { typographyFontSize } from '@/components/materia/variants'

type MakoTextProps = {
  // MUI Typography と同じ variant 名を受け取る（大きさは既存の theme の typography に従う）
  variant?: TypographyVariant
  // MUI の color="text.secondary" などに当たるもの
  tone?: keyof typeof makoColors
  component?: 'p' | 'span' | 'h2' | 'h3'
  bold?: boolean
  noWrap?: boolean
  children: ReactNode
}

// materia-ui に Typography がないため、variant の書き方を保つための薄い部品（PoC）
export default function MakoText({
  variant = 'body1',
  tone = 'ink',
  component: Component = 'p',
  bold = false,
  noWrap = false,
  children,
}: MakoTextProps) {
  return (
    <Component
      style={{
        margin: 0,
        fontSize: typographyFontSize(variant),
        fontWeight: bold ? 700 : undefined,
        color: makoColors[tone],
        whiteSpace: noWrap ? 'nowrap' : undefined,
        overflow: noWrap ? 'hidden' : undefined,
        textOverflow: noWrap ? 'ellipsis' : undefined,
      }}
    >
      {children}
    </Component>
  )
}
