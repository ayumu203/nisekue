import { endpoints } from '@/api/endpoints'
import { fetchSafely } from '@/api/http'
import { extractErrorMessage, resolveApiBaseUrl } from '@/api/util'
import type { GetTutorialMessagesResponse } from '@/schema/tutorial'

/** チュートリアルの吹き出しの文言を取得する。個人情報を含まないため認証ヘッダーは付けない。 */
export async function getTutorialMessages(): Promise<GetTutorialMessagesResponse> {
  const apiBaseUrl = resolveApiBaseUrl()

  const response = await fetchSafely(`${apiBaseUrl}${endpoints.tutorial.listMessages.path}`, {
    method: endpoints.tutorial.listMessages.method,
  })

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, 'チュートリアルの文言の取得に失敗しました'))
  }

  return endpoints.tutorial.listMessages.responseSchema.parse(json)
}
