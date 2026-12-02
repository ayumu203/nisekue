import type { GrantedReward, LoginBonusReward } from '@/schema/loginBonus'
import locale from '../../locale/login-bonus/LoginBonus.json'

/** 報酬 1 つ分の表示（例：「30,000 G」「けいけんおすし ×3」「2次職の転職アイテム ×1」） */
export function formatReward(reward: LoginBonusReward | GrantedReward): string {
  switch (reward.type) {
    case 'Gold':
      return `${reward.goldAmount.toLocaleString()} ${locale.goldUnit}`
    case 'ChangeJobItem':
      return `${'jobRank' in reward && reward.jobRank !== null ? reward.jobRank : ''}${locale.changeJobItem} ${locale.quantityPrefix}${reward.quantity}`
    default:
      return `${reward.name} ${locale.quantityPrefix}${reward.quantity}`
  }
}

/** マスの下に出す量（例：「30,000」「×3」） */
export function formatRewardAmount(reward: LoginBonusReward | GrantedReward): string {
  return reward.type === 'Gold' ? reward.goldAmount.toLocaleString() : `${locale.quantityPrefix}${reward.quantity}`
}
