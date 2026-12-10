// プレイヤー設定の入力中の値（保存前の名前・画像番号）。
// 画像一覧へ移って戻ってきたときに入力が消えないように、同じタブの間だけ sessionStorage に残す
export type PlayerSettingDraft = {
  userName?: string
  imageNo?: string
}

const DRAFT_KEY = 'nisekue:player-setting-draft'

export function savePlayerSettingDraft(draft: PlayerSettingDraft): void {
  try {
    const current = loadPlayerSettingDraft() ?? {}
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...current, ...draft }))
  } catch {
    // sessionStorage が使えない環境では入力を残さない
  }
}

export function loadPlayerSettingDraft(): PlayerSettingDraft | null {
  try {
    const stored = window.sessionStorage.getItem(DRAFT_KEY)
    if (!stored) {
      return null
    }

    const parsed: unknown = JSON.parse(stored)
    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }

    const { userName, imageNo } = parsed as Record<string, unknown>
    return {
      userName: typeof userName === 'string' ? userName : undefined,
      imageNo: typeof imageNo === 'string' ? imageNo : undefined,
    }
  } catch {
    return null
  }
}

export function clearPlayerSettingDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // 消せなくても次の保存で上書きされる
  }
}
