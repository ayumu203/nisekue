import { endpoints } from '@/api/endpoints'
import { fetchSafely } from '@/api/http'
import { extractErrorMessage, resolveApiBaseUrl } from '@/api/util'
import type { ClaimLoginBonusRequest, ClaimLoginBonusResponse, LoginBonusStatusResponse } from '@/schema/loginBonus'

export async function getLoginBonusStatus(accessToken: string): Promise<LoginBonusStatusResponse> {
  const apiBaseUrl = resolveApiBaseUrl()

  const response = await fetchSafely(`${apiBaseUrl}${endpoints.loginBonus.status.path}`, {
    method: endpoints.loginBonus.status.method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, 'ログインボーナスの取得に失敗しました'))
  }

  return endpoints.loginBonus.status.responseSchema.parse(json)
}

export async function claimLoginBonus(
  request: ClaimLoginBonusRequest,
  accessToken: string,
): Promise<ClaimLoginBonusResponse> {
  const apiBaseUrl = resolveApiBaseUrl()
  const body = endpoints.loginBonus.claim.requestSchema.parse(request)

  const response = await fetchSafely(`${apiBaseUrl}${endpoints.loginBonus.claim.path}`, {
    method: endpoints.loginBonus.claim.method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, 'ログインボーナスの受け取りに失敗しました'))
  }

  return endpoints.loginBonus.claim.responseSchema.parse(json)
}
