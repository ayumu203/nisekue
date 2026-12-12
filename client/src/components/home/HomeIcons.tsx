import { SvgIcon, type SvgIconProps } from '@mui/material'

export function HomeIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 3.5 3 10.5V21h6.5v-5.5h5V21H21V10.5zm0 2.53 7 5.44V19h-2.5v-5.5h-9V19H5v-7.53z" />
    </SvgIcon>
  )
}

// 塗りつぶしの家。帯の上に白で置くと、輪郭だけの HomeIcon は線が二重に見えるため、帯のホームボタンはこちらを使う
export function HomeFilledIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
    </SvgIcon>
  )
}

export function TrainingIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M11 21h-1l1-7H7.5a.5.5 0 0 1-.39-.81L13 3h1l-1 7h3.5c.4 0 .64.45.39.76z" />
    </SvgIcon>
  )
}

export function QuestIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M4 5h16v3H4zm2 5h12l-1 9H7zM10 2h4v2h-4z" />
    </SvgIcon>
  )
}

export function MoveSettingIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M4 7h16v2H4zm0 4h10v2H4zm0 4h16v2H4z" />
    </SvgIcon>
  )
}

export function ItemsIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M5 4h14a1 1 0 0 1 1 1v4H4V5a1 1 0 0 1 1-1m-1 7h7v9H5a1 1 0 0 1-1-1zm9 0h7v8a1 1 0 0 1-1 1h-6zm1-5h4v1h-4z" />
    </SvgIcon>
  )
}

export function PetsIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M4.5 12.25c1.24 0 2.25-1.12 2.25-2.5S5.74 7.25 4.5 7.25 2.25 8.37 2.25 9.75s1.01 2.5 2.25 2.5m4.25-4.5c1.24 0 2.25-1.12 2.25-2.5S9.99 2.75 8.75 2.75 6.5 3.87 6.5 5.25s1.01 2.5 2.25 2.5m6.5 0c1.24 0 2.25-1.12 2.25-2.5s-1.01-2.5-2.25-2.5S13 3.87 13 5.25s1.01 2.5 2.25 2.5m4.25 4.5c1.24 0 2.25-1.12 2.25-2.5s-1.01-2.5-2.25-2.5-2.25 1.12-2.25 2.5 1.01 2.5 2.25 2.5m-2.04 4.65c-.87-1.02-1.6-1.89-2.48-2.91-.46-.54-1.05-1.08-1.75-1.32-.11-.04-.22-.07-.33-.09-.25-.04-.52-.04-.78-.04s-.53 0-.79.05c-.11.02-.22.05-.33.09-.7.24-1.28.78-1.75 1.32-.87 1.02-1.6 1.89-2.48 2.91-1.31 1.31-2.92 2.76-2.62 4.79.29 1.02 1.02 2.03 2.33 2.32.73.15 3.06-.44 5.54-.44h.18c2.48 0 4.81.58 5.54.44 1.31-.29 2.04-1.31 2.33-2.32.31-2.04-1.3-3.49-2.61-4.8" />
    </SvgIcon>
  )
}

export function TreasureMapIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="m4 5 5-2 6 2 5-2v14l-5 2-6-2-5 2zm6 2v10l4 1.33V8.33zm-4 .27v10.19l2-.8V6.47zm12-.8-2 .8v10.2l2-.8z" />
    </SvgIcon>
  )
}

export function JobChangeIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M7 4h7v2H7zM7 8h10v2H7zm0 4h7v2H7zm8.5 1 4.5 4.5-4.5 4.5-1.41-1.41L16.17 18H11v-2h5.17l-2.08-2.09z" />
    </SvgIcon>
  )
}

export function RebirthIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 4a8 8 0 0 1 7.75 6h-2.17A6 6 0 1 0 17 15h-2.5l3.5 4 3.5-4H19a8 8 0 1 1-7-11" />
    </SvgIcon>
  )
}

export function SpecialThanksIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="m12 17.27 6.18 3.73-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
    </SvgIcon>
  )
}

export function TermsIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8zm2 16H8v-2h8zm0-4H8v-2h8zm-3-5V3.5L18.5 9z" />
    </SvgIcon>
  )
}

export function PrivacyIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5z" />
    </SvgIcon>
  )
}

export function VisitPlayersIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M9 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3m6 1a2.5 2.5 0 1 0-2.5-2.5A2.5 2.5 0 0 0 15 12m0 1.5c-1.84 0-5.5.92-5.5 2.75V18h11v-1.75C20.5 14.42 16.84 13.5 15 13.5M9 12c-2.33 0-7 1.17-7 3.5V18h5.5v-1.75c0-.83.31-1.58.89-2.21A11 11 0 0 1 9 12" />
    </SvgIcon>
  )
}

export function ThreadsIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M4 5h16v10H8l-4 4zm2 2v7.17L7.17 13H18V7z" />
    </SvgIcon>
  )
}

export function RankingIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M4 20h16v2H4zm1-2V8h3v10zm5 0V4h3v14zm5 0v-6h3v6z" />
    </SvgIcon>
  )
}

export function TrainingGroupIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 2a5 5 0 1 1 0 10A5 5 0 0 1 12 2m0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6m0 10c5 0 8 2.24 8 4v2H4v-2c0-1.76 3-4 8-4" />
    </SvgIcon>
  )
}

export function SurveyIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2m-5 14H7v-2h7zm3-4H7v-2h10zm0-4H7V7h10z" />
    </SvgIcon>
  )
}

export function ReportIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z" />
    </SvgIcon>
  )
}

export function OthersGroupIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 10c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2m-6 0c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2m12 0c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2m-6 3c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4" />
    </SvgIcon>
  )
}

export function SocialGroupIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3m-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3m0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5m8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5" />
    </SvgIcon>
  )
}

export function OtherGroupIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4m6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4m6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4" />
    </SvgIcon>
  )
}

export function DebugIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M20 8h-2.81a6 6 0 0 0-1.82-1.96L17 4.41 15.59 3l-2.17 2.17a6 6 0 0 0-2.83 0L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81A6 6 0 0 0 12 22a6 6 0 0 0 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20zm-6 8h-4v-2h4zm0-4h-4v-2h4z" />
    </SvgIcon>
  )
}

// 個人チャットと全体チャットを切り替えるボタンのアイコン（左右の矢印）
export function SwapIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M16 3l5 5-5 5v-4H4V7h12zM8 11v4h12v2H8v4l-5-5z" />
    </SvgIcon>
  )
}

// スマホのチャットの開閉ボタンのアイコン（下向きの山。閉じているときは回して上向きにする）
export function ChevronDownIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
    </SvgIcon>
  )
}
