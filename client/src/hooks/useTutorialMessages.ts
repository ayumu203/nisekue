import { useMemo } from 'react'
import useSWR from 'swr'
import { getTutorialMessages } from '@/api/tutorial'
import type { TutorialMessageKey } from '@/lib/tutorialMessages'
import type { TutorialMessage } from '@/schema/tutorial'

const tutorialMessagesSWRKey = 'tutorial-messages'

/**
 * チュートリアルの吹き出しの文言（マスタデータのスプレッドシート由来）。
 * 取得できるまでと失敗したときは undefined を返す（吹き出しを出さない）。
 */
export function useTutorialMessage(key: TutorialMessageKey): TutorialMessage | undefined {
  const { data } = useSWR(tutorialMessagesSWRKey, getTutorialMessages, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  })

  const byKey = useMemo(() => new Map(data?.items.map((item) => [item.stepKey, item])), [data])

  return byKey.get(key)
}
