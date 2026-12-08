import type { AlertVariant, ButtonVariant, ProgressVariant } from '@bruceblay/materia-ui'
import type { TypographyVariant } from '@mui/material'
import { theme } from '@/theme/theme'

/**
 * これまで MUI で使っていた variant を materia-ui の variant に読み替える（PoC）。
 * materia-ui には variant の追加・上書き（MUI の theme.components.*.variants のような仕組み）がないため、
 * 呼び出し側の書き方を保つには、このような読み替えを自前で持つ必要がある。
 */

/** MUI Button の variant・color → materia-ui Button の variant */
export function toMakoButtonVariant(
  variant: 'contained' | 'outlined' | 'text' = 'text',
  color: 'primary' | 'error' | 'inherit' = 'primary',
): ButtonVariant {
  // materia-ui の destructive は「赤い文字の窓」で、ghost（文字だけ）と組み合わせられない。
  // 文字だけの赤いボタン（ログアウトなど）は ghost にして、呼び出し側で makoDangerTextStyle を足す
  if (color === 'error' && variant !== 'text') {
    return 'destructive'
  }

  // materia-ui は「窓」か「文字だけ」の 2 種類。contained と outlined の区別は付けられない
  return variant === 'text' ? 'ghost' : 'window'
}

/** 文字だけの赤いボタン（MUI の variant="text" color="error"）に足す色 */
export const makoDangerTextStyle = { color: 'var(--mako-ink-red)' } as const

/** MUI Alert の severity → materia-ui Alert の variant（info と success の区別は付けられない） */
export function toMakoAlertVariant(severity: 'info' | 'success' | 'warning' | 'error'): AlertVariant {
  switch (severity) {
    case 'error':
      return 'destructive'
    case 'warning':
      return 'warning'
    default:
      return 'default'
  }
}

/** ゲージの用途 → materia-ui Progress の variant（色は HP・MP・EXP などの固定の組み合わせから選ぶ） */
export function toMakoProgressVariant(kind: 'exp' | 'hp' | 'mp'): ProgressVariant {
  return kind
}

/**
 * MUI Typography の variant → 文字サイズ。
 * materia-ui には Typography に当たる部品がないので、既存の theme の typography（規定値の 9 段階）をそのまま使う。
 */
export function typographyFontSize(variant: TypographyVariant): string | undefined {
  const fontSize = theme.typography[variant].fontSize
  return typeof fontSize === 'number' ? `${fontSize / 16}rem` : fontSize
}
