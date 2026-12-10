import { z } from 'zod'

export const tutorialGuideIdSchema = z.enum([
  'receptionist',
  'instructor',
  'priest',
  'mage',
  'adventurer',
  'captain',
  'highPriest',
])

export const tutorialMessageSchema = z.object({
  stepKey: z.string().min(1),
  guide: tutorialGuideIdSchema,
  message: z.string().min(1),
  dismissLabel: z.string().min(1).nullable(),
})

export const getTutorialMessagesResponseSchema = z.object({
  items: z.array(tutorialMessageSchema),
})

export type TutorialMessage = z.infer<typeof tutorialMessageSchema>
export type GetTutorialMessagesResponse = z.infer<typeof getTutorialMessagesResponseSchema>
