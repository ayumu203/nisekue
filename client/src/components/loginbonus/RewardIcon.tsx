import { GoldIllustration, JobChangeIllustration, NamedItemIcon } from '@/components/items/ItemIllustrations'
import type { LoginBonusReward } from '@/schema/loginBonus'

// 報酬の絵。アイテムの絵と同じロゴ風の絵を使う
export default function RewardIcon({ reward, size }: { reward: LoginBonusReward; size: number }) {
  switch (reward.type) {
    case 'Gold':
      return <GoldIllustration sx={{ fontSize: size }} />
    case 'ChangeJobItem':
      return <JobChangeIllustration sx={{ fontSize: size }} />
    case 'Equipment':
      return <NamedItemIcon name={reward.name} isEquipment size={size} />
    default:
      return <NamedItemIcon name={reward.name} isEquipment={false} size={size} />
  }
}
