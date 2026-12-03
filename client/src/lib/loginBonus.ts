/** ログインボーナスの状態の SWR キー。ログイン日の記録のあとに読み直すため、ここで共有する */
export const loginBonusSWRKey = (userId: string) => ['login-bonus', userId] as const
