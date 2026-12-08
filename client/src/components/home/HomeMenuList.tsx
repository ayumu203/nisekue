import { Box, Stack, SvgIcon, type SvgIconProps } from '@mui/material'
import { Button, Window } from '@bruceblay/materia-ui'
import { useNavigate } from 'react-router-dom'
import type { HomeMenuGroup, HomeMenuGroupKey, HomeMenuItem } from '@/components/home/homeMenu'
import { makoColors } from '@/components/materia/makoTheme'
import { makoDangerTextStyle, toMakoButtonVariant } from '@/components/materia/variants'
import { font } from '@/theme/tokens'

type HomeMenuListProps = {
  primary: HomeMenuItem[]
  groups: HomeMenuGroup[]
  openGroup: HomeMenuGroupKey | null
  // チュートリアルで開いたままにしているグループ。これがある間は閉じない
  lockedGroup: HomeMenuGroupKey | null
  onToggleGroup: (key: HomeMenuGroupKey) => void
}

function ChevronIcon({ up, ...props }: SvgIconProps & { up: boolean }) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path
        d={up ? 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z' : 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z'}
      />
    </SvgIcon>
  )
}

const MENU_DIVIDER = `1px solid ${makoColors.divider}`

// materia-ui の Button はリンクにできない（component・asChild がない）ので、押したときに移動する
function useOpenItem() {
  const navigate = useNavigate()

  return (item: HomeMenuItem) => {
    item.onClick?.()

    if (item.to) {
      navigate(item.to)
    } else if (item.href) {
      window.open(item.href, '_blank', 'noopener,noreferrer')
    }
  }
}

// スマホのホームで使うメニュー。白い箱の中に、よく使う 4 つを 2×2 のタイル、残りのグループを横 1 列に並べる
// グループを開くと、箱の下に 2 列のマス目で項目を出す
export default function HomeMenuList({ primary, groups, openGroup, lockedGroup, onToggleGroup }: HomeMenuListProps) {
  const openItem = useOpenItem()
  const visibleGroup = groups.find((group) => group.key === (lockedGroup ?? openGroup)) ?? null
  const cells: (HomeMenuItem | null)[] = visibleGroup ? [...visibleGroup.items] : []
  // 項目が奇数のときは空きマスを足して、区切り線が途切れないようにする
  if (cells.length % 2 === 1) {
    cells.push(null)
  }

  return (
    <Stack spacing={1}>
      <Window flush>
        <Box component="nav">
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {primary.map((item, index) => (
              <Box
                key={item.key}
                sx={{ borderBottom: MENU_DIVIDER, borderRight: index % 2 === 0 ? MENU_DIVIDER : 'none' }}
              >
                <Button
                  id={item.id}
                  variant={toMakoButtonVariant('text')}
                  disabled={item.disabled}
                  onClick={() => openItem(item)}
                  style={{ width: '100%', minHeight: 72 }}
                >
                  <Stack alignItems="center" spacing={0.75}>
                    <Box sx={{ color: makoColors.label, fontSize: font.xxxl, display: 'flex' }}>{item.icon}</Box>
                    {item.label}
                  </Stack>
                </Button>
              </Box>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}>
            {groups.map((group, index) => {
              const isOpen = visibleGroup?.key === group.key

              return (
                <Box key={group.key} sx={{ borderRight: index < groups.length - 1 ? MENU_DIVIDER : 'none' }}>
                  <Button
                    variant={toMakoButtonVariant('text')}
                    aria-expanded={isOpen}
                    onClick={() => {
                      if (!lockedGroup) {
                        onToggleGroup(group.key)
                      }
                    }}
                    style={{ width: '100%', minHeight: 48 }}
                  >
                    {group.label}
                    <ChevronIcon up={isOpen} sx={{ fontSize: font.lg, color: makoColors.label }} />
                  </Button>
                </Box>
              )
            })}
          </Box>
        </Box>
      </Window>
      {/* チュートリアルのスポットライトが位置を測れるように、通常の要素として描画する */}
      {visibleGroup && (
        <Window flush>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {cells.map((item, index) =>
              item ? (
                <Box
                  key={item.key}
                  sx={{
                    borderBottom: index < cells.length - 2 ? MENU_DIVIDER : 'none',
                    borderRight: index % 2 === 0 ? MENU_DIVIDER : 'none',
                  }}
                >
                  <Button
                    id={item.id}
                    variant={toMakoButtonVariant('text', item.danger ? 'error' : 'primary')}
                    disabled={item.disabled}
                    onClick={() => openItem(item)}
                    style={{ width: '100%', minHeight: 48, ...(item.danger ? makoDangerTextStyle : {}) }}
                  >
                    {item.label}
                  </Button>
                </Box>
              ) : (
                <Box key={`empty-${index}`} />
              ),
            )}
          </Box>
        </Window>
      )}
    </Stack>
  )
}
