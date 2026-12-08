import { Box } from '@mui/material'
import { Window } from '@bruceblay/materia-ui'
import type { ReactNode } from 'react'
import { makoColors } from '@/components/materia/makoTheme'
import { font } from '@/theme/tokens'

type MakoPanelProps = {
  // GamePanel と同じ名前の props だけを受け取る（PoC で使う分のみ）
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  'aria-label'?: string
  fillHeight?: boolean
  collapsed?: boolean
}

// GamePanel（帯の見出し付きの白い箱）を materia-ui の Window に置き換えたもの（PoC）
// 見出しは帯ではなく、窓の上端に水色の文字で出す（FF7 のメニューの見出しと同じ形）
export default function MakoPanel({
  title,
  action,
  children,
  'aria-label': ariaLabel,
  fillHeight = true,
  collapsed = false,
}: MakoPanelProps) {
  return (
    <Box
      component="section"
      aria-label={ariaLabel}
      sx={{ height: fillHeight ? '100%' : 'auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Window flush style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box
          sx={{
            flex: 'none',
            minHeight: 44,
            px: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            borderBottom: `2px solid ${makoColors.divider}`,
          }}
        >
          <Box
            component="h2"
            sx={{
              m: 0,
              flex: 1,
              minWidth: 0,
              fontSize: font.md,
              fontWeight: 400,
              color: makoColors.label,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </Box>
          {action ? <Box sx={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>{action}</Box> : null}
        </Box>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: fillHeight ? 'auto' : 'visible',
            p: { xs: 2, sm: 2.5 },
            display: collapsed ? 'none' : 'block',
          }}
        >
          {children}
        </Box>
      </Window>
    </Box>
  )
}
