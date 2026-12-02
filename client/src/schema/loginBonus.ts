import { z } from 'zod'

export const rewardTypeSchema = z.enum(['Gold', 'Item', 'Equipment', 'ChangeJobItem'])

export const changeJobItemChoiceSchema = z.object({
  itemId: z.number().int(),
  name: z.string(),
  // 証で転職できるジョブ
  jobCode: z.string(),
  jobName: z.string(),
  // 転職の前提としてマスターが必要なジョブ
  requiredJobs: z.array(z.object({ code: z.string(), name: z.string() })),
  // 前提のジョブをすべてマスター済みか
  isReady: z.boolean(),
})

export const loginBonusRewardSchema = z.object({
  type: rewardTypeSchema,
  id: z.number().int().nullable(),
  name: z.string(),
  quantity: z.number().int().nonnegative(),
  goldAmount: z.number().int().nonnegative(),
  jobRank: z.number().int().nullable(),
  choices: z.array(changeJobItemChoiceSchema),
})

export const loginBonusDaySchema = z.object({
  course: z.enum(['Beginner', 'Daily']),
  dayNo: z.number().int().positive(),
  rewards: z.array(loginBonusRewardSchema),
})

export const loginBonusStatusResponseSchema = z.object({
  loginDayCount: z.number().int().nonnegative(),
  claimedDay: z.number().int().nonnegative(),
  pendingDay: z.number().int().positive().nullable(),
  pendingRewards: z.array(loginBonusRewardSchema),
  beginnerDays: z.number().int().nonnegative(),
  schedule: z.array(loginBonusDaySchema),
})

export const claimLoginBonusRequestSchema = z.object({
  dayNo: z.number().int().positive(),
  selectedItemId: z.number().int().optional(),
})

export const grantedRewardSchema = z.object({
  type: z.enum(['Gold', 'Item', 'Equipment']),
  id: z.number().int().nullable(),
  name: z.string(),
  quantity: z.number().int().nonnegative(),
  goldAmount: z.number().int().nonnegative(),
})

export const claimLoginBonusResponseSchema = z.object({
  dayNo: z.number().int().positive(),
  rewards: z.array(grantedRewardSchema),
  nextPendingDay: z.number().int().positive().nullable(),
  gold: z.number().int(),
})

export type ChangeJobItemChoice = z.infer<typeof changeJobItemChoiceSchema>
export type LoginBonusReward = z.infer<typeof loginBonusRewardSchema>
export type LoginBonusDay = z.infer<typeof loginBonusDaySchema>
export type LoginBonusStatusResponse = z.infer<typeof loginBonusStatusResponseSchema>
export type ClaimLoginBonusRequest = z.infer<typeof claimLoginBonusRequestSchema>
export type GrantedReward = z.infer<typeof grantedRewardSchema>
export type ClaimLoginBonusResponse = z.infer<typeof claimLoginBonusResponseSchema>
