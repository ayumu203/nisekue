import '@bruceblay/materia-ui/styles.css'
import '@/components/materia/materia.css'
import { SoundProvider } from '@bruceblay/materia-ui'
import type { ReactNode } from 'react'
import { makoScopeStyle } from '@/components/materia/makoTheme'

// materia-ui を使う画面の外枠（PoC）。文字の上書きと、効果音の設定をまとめる
// 効果音はほかの画面と揃えるため既定で止めておく（materia-ui の既定は鳴らす）
export default function MakoScope({ children }: { children: ReactNode }) {
  return (
    <SoundProvider defaultEnabled={false} autoCursorSound={false}>
      <div className="mako-root" style={makoScopeStyle}>
        {children}
      </div>
    </SoundProvider>
  )
}
