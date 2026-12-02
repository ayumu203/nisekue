import { endpoints } from '@/api/endpoints'
import { fetchSafely } from '@/api/http'
import { extractErrorMessage, resolveApiBaseUrl } from '@/api/util'
import type { ClaimMissionRequest, ClaimMissionResponse, GetMissionsResponse } from '@/schema/mission'

export async function getMissions(accessToken: string): Promise<GetMissionsResponse> {
  const apiBaseUrl = resolveApiBaseUrl()

  const response = await fetchSafely(`${apiBaseUrl}${endpoints.mission.list.path}`, {
    method: endpoints.mission.list.method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, 'ミッションの取得に失敗しました'))
  }

  return endpoints.mission.list.responseSchema.parse(json)
}

export async function claimMission(
  missionId: number,
  request: ClaimMissionRequest,
  accessToken: string,
): Promise<ClaimMissionResponse> {
  const apiBaseUrl = resolveApiBaseUrl()
  const body = endpoints.mission.claim.requestSchema.parse(request)

  const response = await fetchSafely(`${apiBaseUrl}${endpoints.mission.claim.path(missionId)}`, {
    method: endpoints.mission.claim.method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, 'ミッションの報酬の受け取りに失敗しました'))
  }

  return endpoints.mission.claim.responseSchema.parse(json)
}
