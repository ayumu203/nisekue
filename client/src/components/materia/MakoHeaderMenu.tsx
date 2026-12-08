import { Box, ClickAwayListener, Stack, SvgIcon, type SvgIconProps } from '@mui/material'
import { Button, Cursor, Window } from '@bruceblay/materia-ui'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { HomeMenuGroup, HomeMenuGroupKey, HomeMenuItem } from '@/components/home/homeMenu'
import { GearIcon, SignOutIcon } from '@/components/home/StatusIcons'
import LoginBonusButton from '@/components/loginbonus/LoginBonusButton'
import MissionButton from '@/components/mission/MissionButton'
import { makoColors } from '@/components/materia/makoTheme'
import { makoDangerTextStyle, toMakoButtonVariant } from '@/components/materia/variants'
import { useSignOut } from '@/hooks/useSignOut'
import homeLocale from '../../../locale/home/Home.json'
import { font } from '@/theme/tokens'
import { theme } from '@/theme/theme'

type MakoHeaderMenuProps = {
  // HomeHeaderMenu と同じ props（PoC。ホームだけで使う）
  primary: HomeMenuItem[]
  groups: HomeMenuGroup[]
  openGroup: HomeMenuGroupKey | null
  lockedGroup: HomeMenuGroupKey | null
  onToggleGroup: (key: HomeMenuGroupKey) => void
  onCloseGroup: () => void
  gearIconId?: string
  onGearClick?: () => void
  currentKey?: string
  loginBonusAutoOpen?: boolean
}

function ChevronDownIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
    </SvgIcon>
  )
}

// ヘッダーの 1 項目。アイコンは水色。今いる画面の項目は FF7 の指カーソルを付けて、文字を黄にする
function HeaderItemLabel({ icon, label, current }: { icon: ReactNode; label: ReactNode; current: boolean }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1}
      sx={{ color: current ? makoColors.yellow : makoColors.ink, whiteSpace: 'nowrap' }}
    >
      {current ? <Cursor aria-hidden /> : null}
      <Box sx={{ display: 'flex', color: makoColors.label, '& > *': { fontSize: font.xxl } }}>{icon}</Box>
      <span>{label}</span>
    </Stack>
  )
}

// materia-ui の Button の左の余白（指カーソルの場所）は 20px あるので、横に並べるときは詰める
// size="sm" は文字が 24px 固定（--mako-font-size を見ない）なので使わず、余白だけ上書きする
const headerButtonStyle = { paddingLeft: theme.spacing(1.5), paddingRight: theme.spacing(1.5) } as const

// 押したときに移動する（materia-ui の Button はリンクにできないため）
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

// HomeHeaderMenu（白いバーのヘッダー）を materia-ui の窓で作り直したもの（PoC）
// materia-ui の Menubar は開閉を外から決められず、項目に id も付けられないので、
// チュートリアル（グループを開いたままにしてスポットライトを当てる）のために Window と Button で組む
export default function MakoHeaderMenu({
  primary,
  groups,
  openGroup,
  lockedGroup,
  onToggleGroup,
  onCloseGroup,
  gearIconId,
  onGearClick,
  currentKey,
  loginBonusAutoOpen = false,
}: MakoHeaderMenuProps) {
  const navigate = useNavigate()
  const openItem = useOpenItem()
  const { signOut, isSigningOut } = useSignOut()
  const visibleGroup = lockedGroup ?? openGroup

  return (
    <Box sx={{ px: 4, pt: 3 }}>
      <Window flush>
        <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 56, px: 1, gap: 0.5 }}>
          <Box component="nav" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', flex: '1 1 auto' }}>
            {primary.map((item) => (
              <Button
                key={item.key}
                id={item.id}
                variant={toMakoButtonVariant('text')}
                aria-current={item.key === currentKey ? 'page' : undefined}
                style={headerButtonStyle}
                onClick={() => openItem(item)}
              >
                <HeaderItemLabel
                  icon={item.icon}
                  label={item.key === 'home' ? homeLocale.homeMenuLabel : item.label}
                  current={item.key === currentKey}
                />
              </Button>
            ))}
            {groups.map((group) => {
              const isOpen = visibleGroup === group.key

              return (
                <ClickAwayListener
                  key={group.key}
                  onClickAway={() => {
                    if (isOpen && !lockedGroup) {
                      onCloseGroup()
                    }
                  }}
                >
                  <Box
                    sx={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape' && isOpen && !lockedGroup) {
                        onCloseGroup()
                      }
                    }}
                  >
                    <Button
                      variant={toMakoButtonVariant('text')}
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      style={headerButtonStyle}
                      onClick={() => {
                        if (!lockedGroup) {
                          onToggleGroup(group.key)
                        }
                      }}
                    >
                      <HeaderItemLabel
                        icon={group.icon}
                        label={
                          <Stack direction="row" alignItems="center" component="span">
                            {group.label}
                            <ChevronDownIcon sx={{ fontSize: font.lg, color: makoColors.label }} />
                          </Stack>
                        }
                        current={false}
                      />
                    </Button>
                    {/* チュートリアルのスポットライトが位置を測れるように、通常の要素として描画する */}
                    {isOpen && (
                      <Box sx={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, zIndex: 1200, minWidth: 200 }}>
                        <Window flush>
                          <Stack sx={{ py: 0.5 }}>
                            {group.items.map((item) => (
                              <Button
                                key={item.key}
                                id={item.id}
                                variant={toMakoButtonVariant('text', item.danger ? 'error' : 'primary')}
                                disabled={item.disabled}
                                onClick={() => {
                                  openItem(item)
                                  if (!lockedGroup) {
                                    onCloseGroup()
                                  }
                                }}
                                style={{
                                  justifyContent: 'flex-start',
                                  whiteSpace: 'nowrap',
                                  ...(item.danger ? makoDangerTextStyle : {}),
                                }}
                              >
                                {item.label}
                              </Button>
                            ))}
                          </Stack>
                        </Window>
                      </Box>
                    )}
                  </Box>
                </ClickAwayListener>
              )
            })}
          </Box>
          <LoginBonusButton variant="mako" autoOpen={loginBonusAutoOpen} />
          <MissionButton variant="mako" />
          <Button
            id={gearIconId}
            variant={toMakoButtonVariant('text')}
            size="sm"
            aria-label="プレイヤー設定へ移動"
            onClick={() => {
              onGearClick?.()
              navigate('/player-setting')
            }}
          >
            <GearIcon sx={{ fontSize: font.xxl }} />
          </Button>
          <Button
            variant={toMakoButtonVariant('text', 'error')}
            size="sm"
            style={makoDangerTextStyle}
            aria-label="ログアウト"
            disabled={isSigningOut}
            onClick={() => void signOut()}
          >
            <SignOutIcon sx={{ fontSize: font.xxl }} />
          </Button>
        </Box>
      </Window>
    </Box>
  )
}
