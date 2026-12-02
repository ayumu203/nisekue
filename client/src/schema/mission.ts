import { z } from 'zod'
import { grantedRewardSchema, loginBonusRewardSchema } from '@/schema/loginBonus'

export const missionSchema = z.object({
  missionId: z.number().int().positive(),
  name: z.string(),
  conditionType: z.string(),
  current: z.number().int().nonnegative(),
  target: z.number().int().positive(),
  state: z.enum(['InProgress', 'Claimable', 'Claimed']),
  rewards: z.array(loginBonusRewardSchema),
})

export const getMissionsResponseSchema = z.object({
  missions: z.array(missionSchema),
})

export const claimMissionRequestSchema = z.object({
  selectedItemId: z.number().int().optional(),
})

export const claimMissionResponseSchema = z.object({
  missionId: z.number().int().positive(),
  rewards: z.array(grantedRewardSchema),
  gold: z.number().int(),
})

export type Mission = z.infer<typeof missionSchema>
export type GetMissionsResponse = z.infer<typeof getMissionsResponseSchema>
export type ClaimMissionRequest = z.infer<typeof claimMissionRequestSchema>
export type ClaimMissionResponse = z.infer<typeof claimMissionResponseSchema>
