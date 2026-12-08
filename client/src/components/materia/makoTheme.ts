import type { CSSProperties } from 'react'
import { font } from '@/theme/tokens'

/**
 * materia-ui（@bruceblay/materia-ui）PoC 用の見た目の設定。
 * materia-ui の色・文字は CSS 変数（--mako-*）で決まるので、ここでは変数名だけを参照し、色は直書きしない。
 */

/** materia-ui の色（CSS 変数）。sx の color などに使う */
export const makoColors = {
  /** 地（黒） */
  ground: 'var(--mako-ground)',
  /** 文字（白） */
  ink: 'var(--mako-ink)',
  /** 項目名（水色） */
  label: 'var(--mako-ink-label)',
  /** 控えめな文字（灰） */
  muted: 'var(--mako-ink-muted)',
  /** 強調（黄） */
  yellow: 'var(--mako-ink-yellow)',
  /** 危険（赤） */
  red: 'var(--mako-ink-red)',
  /** 区切り線 */
  divider: 'var(--mako-border-inner)',
} as const

/**
 * materia-ui の文字の設定を上書きする。
 * - 同梱フォント（Reactor7 など）は日本語をほとんど持たないので、日本語は DotGothic16（materia.css の Mako JP）で表示する
 * - 既定の 32px（PS 版の 2 倍表示）は大きすぎるので、規定値の font.md に合わせる
 * - 既定の行間 0.92 は日本語が重なるので広げる
 */
export const makoScopeStyle = {
  '--mako-font': '"Mako JP", "Reactor7", monospace',
  '--mako-font-pixel': '"Mako JP", "Mako Pixel", monospace',
  '--mako-font-size': font.md,
  '--mako-line-height': '1.5',
} as CSSProperties
