import type { z } from 'zod'
import { endpoints } from '@/api/endpoints'
import { fetchSafely } from '@/api/http'
import { extractErrorMessage, resolveApiBaseUrl } from '@/api/util'
import type {
  DebugApplyTemplateRequest,
  DebugChangeJobRequest,
  DebugEquipmentListResponse,
  DebugGrantEquipmentRequest,
  DebugGrantGoldRequest,
  DebugGrantItemRequest,
  DebugItemListResponse,
  DebugLearnMoveRequest,
  DebugLevelUpRequest,
  DebugLevelUpResponse,
  DebugMasterJobsRequest,
  DebugMasterJobsResponse,
  DebugTemplateListResponse,
  DebugMoveListResponse,
  DebugRebirthResponse,
  DebugUpdateStatusRequest,
  GetDebugStatusResponse,
  DebugAdvanceLoginDayResponse,
} from '@/schema/debug'

/**
 * デバッグ用 API の共通処理。body を渡すと JSON で送る。
 * デバッグ画面は一般ユーザーには見えないので、失敗時は「操作名（HTTP ステータス）」とサーバーのメッセージを並べて、原因が分かるようにする。
 */
export async function callDebugApi<TSchema extends z.ZodType>(
  endpoint: { path: string; method: string; responseSchema: TSchema },
  accessToken: string,
  fallbackMessage: string,
  body?: unknown,
): Promise<z.infer<TSchema>> {
  const apiBaseUrl = resolveApiBaseUrl()

  let response: Response
  try {
    response = await fetchSafely(`${apiBaseUrl}${endpoint.path}`, {
      method: endpoint.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch (error) {
    throw new Error(joinDebugErrorMessage(fallbackMessage, error instanceof Error ? error.message : String(error)))
  }

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const heading = `${fallbackMessage}（HTTP ${response.status}）`
    throw new Error(joinDebugErrorMessage(heading, extractErrorMessage(json, '')))
  }

  const parsed = endpoint.responseSchema.safeParse(json)
  if (!parsed.success) {
    throw new Error(joinDebugErrorMessage(`${fallbackMessage}（レスポンスの形式が不正です）`, parsed.error.message))
  }

  return parsed.data
}

function joinDebugErrorMessage(heading: string, detail: string): string {
  return detail ? `${heading}\n${detail}` : heading
}

export async function getDebugStatus(accessToken: string): Promise<GetDebugStatusResponse> {
  return callDebugApi(endpoints.debug.getStatus, accessToken, 'デバッグ機能の状態の取得に失敗しました')
}

export async function getDebugMoves(accessToken: string): Promise<DebugMoveListResponse> {
  return callDebugApi(endpoints.debug.getMoves, accessToken, 'スキル一覧の取得に失敗しました')
}

export async function updateDebugStatus(request: DebugUpdateStatusRequest, accessToken: string): Promise<void> {
  const body = endpoints.debug.updateStatus.requestSchema.parse(request)
  await callDebugApi(endpoints.debug.updateStatus, accessToken, 'ステータスの変更に失敗しました', body)
}

export async function learnDebugMove(request: DebugLearnMoveRequest, accessToken: string): Promise<void> {
  const body = endpoints.debug.learnMove.requestSchema.parse(request)
  await callDebugApi(endpoints.debug.learnMove, accessToken, 'スキルの習得に失敗しました', body)
}

export async function clearDebugMoveSlot(slotIndex: number, accessToken: string): Promise<void> {
  const endpoint = endpoints.debug.clearMoveSlot
  await callDebugApi({ ...endpoint, path: endpoint.path(slotIndex) }, accessToken, 'スキルを外せませんでした')
}

export async function getDebugItems(accessToken: string): Promise<DebugItemListResponse> {
  return callDebugApi(endpoints.debug.getItems, accessToken, 'アイテム一覧の取得に失敗しました')
}

export async function getDebugEquipments(accessToken: string): Promise<DebugEquipmentListResponse> {
  return callDebugApi(endpoints.debug.getEquipments, accessToken, '装備一覧の取得に失敗しました')
}

/** 入手後の所持数を返す */
export async function grantDebugItem(request: DebugGrantItemRequest, accessToken: string): Promise<number> {
  const body = endpoints.debug.grantItem.requestSchema.parse(request)
  const result = await callDebugApi(endpoints.debug.grantItem, accessToken, 'アイテムの入手に失敗しました', body)
  return result.quantity
}

export async function grantDebugEquipment(request: DebugGrantEquipmentRequest, accessToken: string): Promise<number> {
  const body = endpoints.debug.grantEquipment.requestSchema.parse(request)
  const result = await callDebugApi(endpoints.debug.grantEquipment, accessToken, '装備の入手に失敗しました', body)
  return result.count
}

export async function levelUpDebugPlayer(
  request: DebugLevelUpRequest,
  accessToken: string,
): Promise<DebugLevelUpResponse> {
  const body = endpoints.debug.levelUp.requestSchema.parse(request)
  return callDebugApi(endpoints.debug.levelUp, accessToken, 'レベルの変更に失敗しました', body)
}

export async function masterDebugJobs(
  request: DebugMasterJobsRequest,
  accessToken: string,
): Promise<DebugMasterJobsResponse> {
  const body = endpoints.debug.masterJobs.requestSchema.parse(request)
  return callDebugApi(endpoints.debug.masterJobs, accessToken, 'ジョブのマスターに失敗しました', body)
}

export async function getDebugTemplates(accessToken: string): Promise<DebugTemplateListResponse> {
  return callDebugApi(endpoints.debug.getTemplates, accessToken, 'テンプレート一覧の取得に失敗しました')
}

export async function applyDebugTemplate(request: DebugApplyTemplateRequest, accessToken: string): Promise<void> {
  const body = endpoints.debug.applyTemplate.requestSchema.parse(request)
  await callDebugApi(endpoints.debug.applyTemplate, accessToken, 'テンプレートの取り込みに失敗しました', body)
}

export async function changeDebugJob(request: DebugChangeJobRequest, accessToken: string): Promise<void> {
  const body = endpoints.debug.changeJob.requestSchema.parse(request)
  await callDebugApi(endpoints.debug.changeJob, accessToken, '転職に失敗しました', body)
}

/** 加算後の所持ゴールドを返す */
export async function grantDebugGold(request: DebugGrantGoldRequest, accessToken: string): Promise<number> {
  const body = endpoints.debug.grantGold.requestSchema.parse(request)
  const result = await callDebugApi(endpoints.debug.grantGold, accessToken, 'ゴールドの付与に失敗しました', body)
  return result.gold
}

/** 条件（レベル・ゴールド）を無視して転生する。ゴールドは減らない */
export async function rebirthDebugPlayer(accessToken: string): Promise<DebugRebirthResponse> {
  return callDebugApi(endpoints.debug.rebirth, accessToken, '転生に失敗しました')
}

/** クエストの再参加待ちとペットバトルの再戦待ちを解除する */
export async function resetDebugCooldowns(accessToken: string): Promise<void> {
  await callDebugApi(endpoints.debug.resetCooldowns, accessToken, '待ち時間の解除に失敗しました')
}

/** 探索中の宝の地図を探索完了の状態にする */
export async function completeDebugTreasureMap(accessToken: string): Promise<void> {
  await callDebugApi(endpoints.debug.completeTreasureMap, accessToken, '宝の地図の完了に失敗しました')
}

/** 今日のログインを取り消して記録し直す（累計ログイン日数が 1 増える） */
export async function advanceDebugLoginDay(accessToken: string): Promise<DebugAdvanceLoginDayResponse> {
  return callDebugApi(endpoints.debug.advanceLoginDay, accessToken, 'ログイン日の更新に失敗しました')
}

/** ログイン日とログインボーナスの記録を消す */
export async function resetDebugLoginBonus(accessToken: string): Promise<void> {
  await callDebugApi(endpoints.debug.resetLoginBonus, accessToken, 'ログインボーナスのリセットに失敗しました')
}
