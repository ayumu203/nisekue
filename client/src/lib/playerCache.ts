// 画面ごとに別の SWR キーで同じプレイヤー情報を取得しているため、
// 名前・画像・職業・レベルなどが変わったときは、ほかの画面のキャッシュもまとめて取り直す
const PLAYER_CACHE_KEY_PREFIXES = [
  'player',
  'player-setting',
  'training-player',
  'quest-player',
  'job-change',
  'move-setting',
  'items-player',
  'treasure-map-player',
] as const

type MutateKey = (key: readonly [string, string]) => Promise<unknown>

export function revalidatePlayerCaches(mutate: MutateKey, userId: string): Promise<unknown[]> {
  return Promise.all(PLAYER_CACHE_KEY_PREFIXES.map((prefix) => mutate([prefix, userId] as const)))
}
