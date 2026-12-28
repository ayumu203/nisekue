import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import useSWR, { useSWRConfig, type KeyedMutator } from 'swr'
import { useQuestRunHub } from '@/hooks/useQuestRunHub'
import { createPlayer, getPlayer, listPlayers } from '@/api/player'
import { getPets } from '@/api/pet'
import {
  cancelQuestRoom,
  createQuestRoom,
  getActiveQuestRun,
  getQuestRoom,
  getQuestRunByRoom,
  getQuestRun,
  getQuestStages,
  joinQuestRoom,
  listQuestRooms,
  postQuestChatMessage,
  startQuestRoom,
  submitQuestCommand,
  updateQuestRoomPosition,
} from '@/api/quest'
import { Link } from 'react-router-dom'
import GamePanel from '@/components/common/GamePanel'
import SpotlightTutorial from '@/components/common/SpotlightTutorial'
import { getTutorialStep, setTutorialStep, type TutorialStep } from '@/lib/tutorial'
import QuestRoomCreateSection from '@/components/quest/QuestRoomCreateSection'
import QuestRoomLobbySection from '@/components/quest/QuestRoomLobbySection'
import QuestMultiRoomList from '@/components/quest/QuestMultiRoomList'
import QuestBattleStatusPanel, { type QuestBattleTutorialPhase } from '@/components/quest/QuestBattleStatusPanel'
import QuestLastTurnResultsPanel from '@/components/quest/QuestLastTurnResultsPanel'
import QuestRunResultPanel from '@/components/quest/QuestRunResultPanel'
import HomeHeaderMenu from '@/components/home/HomeHeaderMenu'
import { HomeFilledIcon, HomeIcon } from '@/components/home/HomeIcons'
import {
  buildHomeMenu,
  getTutorialOpenGroup,
  type HomeMenuGroupKey,
  type HomeMenuItem,
} from '@/components/home/homeMenu'
import { useDebugStatus } from '@/hooks/useDebugStatus'
import { useAuth } from '@/contexts/useAuth'
import { useNotify } from '@/contexts/useNotify'
import { questPanelColors } from '@/constants/styles'
import { useMobileScrollToRef } from '@/hooks/useMobileScrollToRef'
import { INITIAL_PLAYER_NAME } from '@/lib/player'
import locale from '../../locale/quest/QuestRoom.json'
import type {
  BattleColumn,
  BattleRow,
  CreateQuestRoomRequest,
  GetQuestStagesResponse,
  QuestActionKind,
  QuestRoomDetailResponse,
  QuestRunDetailResponse,
} from '@/schema/quest'
import type { PlayerSummary } from '@/schema/player'
import { palette, withAlpha } from '@/theme/tokens'

const battleRowOrder: BattleRow[] = ['Front', 'Middle', 'Back']
const battleColumnOrder: BattleColumn[] = ['Left', 'Right']
const questSessionStorageKeyPrefix = 'nisekue:quest-session'
// ステージ一覧の並び順（一般ステージ → チャレンジ → エンドレス）。
const STAGE_GROUP_ORDER: Record<GetQuestStagesResponse[number]['progressionType'], number> = {
  Static: 0,
  Mirror: 1,
  Endless: 2,
}

// PC のステージ一覧の高さの目安。カード 1 枚（間の余白込み）と、カード以外に使う高さ
// （ヘッダー 57・上下の余白 48・帯 44・箱の内側の余白 40・ページ送り 56）
const DESKTOP_STAGE_CARD_HEIGHT = 180
const DESKTOP_STAGE_LIST_RESERVED_HEIGHT = 245

type PersistedQuestSession = {
  roomId: string | null
  runId: string | null
}

function getQuestSessionStorageKey(userId: string): string {
  return `${questSessionStorageKeyPrefix}:${userId}`
}

function readPersistedQuestSession(userId: string): PersistedQuestSession | null {
  if (typeof window === 'undefined') {
    return null
  }

  const raw = window.localStorage.getItem(getQuestSessionStorageKey(userId))
  if (!raw) {
    return null
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedQuestSession>
    return {
      roomId: typeof parsed.roomId === 'string' ? parsed.roomId : null,
      runId: typeof parsed.runId === 'string' ? parsed.runId : null,
    }
  } catch {
    window.localStorage.removeItem(getQuestSessionStorageKey(userId))
    return null
  }
}

function writePersistedQuestSession(userId: string, value: PersistedQuestSession): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(getQuestSessionStorageKey(userId), JSON.stringify(value))
}

function clearPersistedQuestSession(userId: string): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.removeItem(getQuestSessionStorageKey(userId))
}

export default function Quest() {
  const { session, isLoading, isAnonymous } = useAuth()
  const tutorialUserId = session?.user.id ?? null
  const [tutorialStep, setTutorialStepState] = useState(() => (tutorialUserId ? getTutorialStep(tutorialUserId) : null))

  useEffect(() => {
    if (!tutorialUserId) {
      return
    }

    const step = getTutorialStep(tutorialUserId)
    // ホームから来たときも、PC で訓練場のヘッダーから直接来たときも、クエストの案内から始める
    if (step === 'home-quest' || step === 'training-quest-guide') {
      setTutorialStep(tutorialUserId, 'quest-info')
      setTutorialStepState('quest-info')
    } else {
      setTutorialStepState(step)
    }
  }, [tutorialUserId])

  // 募集の案内で先頭のステージの「ソロ」を押したか。押したあとは「募集開始」を指す
  const [isTutorialSoloPicked, setIsTutorialSoloPicked] = useState(false)
  // バトルの案内の段階（攻撃 → スキル）。両方を終えたら null にして、自由に遊べるように出さない
  const [battleTutorialPhase, setBattleTutorialPhase] = useState<QuestBattleTutorialPhase | null>('attack')

  function advanceTutorial(next: Parameters<typeof setTutorialStep>[1]): void {
    if (!tutorialUserId) {
      return
    }

    setTutorialStep(tutorialUserId, next)
    setTutorialStepState(next)
  }
  const { mutate: mutateCache } = useSWRConfig()
  const theme = useTheme()
  // 最初の描画から正しい側を出す（チュートリアルのスポットライトが最初に測った要素を使い続けるため）
  const isDesktop = useMediaQuery(theme.breakpoints.up('sm'), { noSsr: true })
  // 2 列に並べられる幅。これより狭いときは箱を縦に積み、ページごとスクロールする
  const isWide = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true })
  const { canUseDebug } = useDebugStatus()
  // PC の 1 ページに出すステージの数。画面の高さから、ヘッダー・余白・帯・ページ送りを引いた残りに入るだけ出す
  const [windowHeight, setWindowHeight] = useState(() => (typeof window === 'undefined' ? 1080 : window.innerHeight))
  useEffect(() => {
    const handleResize = () => setWindowHeight(window.innerHeight)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])
  const desktopStagePageSize = Math.max(
    3,
    Math.floor((windowHeight - DESKTOP_STAGE_LIST_RESERVED_HEIGHT) / DESKTOP_STAGE_CARD_HEIGHT),
  )
  // ヘッダーメニューで開いているグループ（育成・交流・その他のうち 1 つだけ）
  const [openMenuGroup, setOpenMenuGroup] = useState<HomeMenuGroupKey | null>(null)
  const [selectedStageId, setSelectedStageId] = useState<number | ''>('')
  const [mode, setMode] = useState<CreateQuestRoomRequest['mode']>('Solo')
  const [multiEntryView, setMultiEntryView] = useState<'create' | 'list'>('create')
  const [minRequiredLevelInput, setMinRequiredLevelInput] = useState('')
  const [allowedPlayerIds, setAllowedPlayerIds] = useState<string[]>([])
  const [isRestrictionsDirty, setIsRestrictionsDirty] = useState(false)
  const [createdRoom, setCreatedRoom] = useState<QuestRoomDetailResponse | null>(null)
  const [startedRun, setStartedRun] = useState<QuestRunDetailResponse | null>(null)
  const notify = useNotify()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [isCancellingRoom, setIsCancellingRoom] = useState(false)
  const [isRetryingStage, setIsRetryingStage] = useState(false)
  const [selectedActionKind, setSelectedActionKind] = useState<QuestActionKind>('NormalAttack')
  const [selectedMoveId, setSelectedMoveId] = useState<number | ''>('')
  const [selectedTargetRow, setSelectedTargetRow] = useState<BattleRow | ''>('')
  const [selectedTargetColumn, setSelectedTargetColumn] = useState<BattleColumn | ''>('')
  const [isCommandSubmitting, setIsCommandSubmitting] = useState(false)
  const [positionDrafts, setPositionDrafts] = useState<Record<string, { row: BattleRow; column: BattleColumn }>>({})
  const [isSavingFormation, setIsSavingFormation] = useState(false)
  const [isJoiningRoomId, setIsJoiningRoomId] = useState<string | null>(null)
  const [chatMessage, setChatMessage] = useState('')
  const [isChatSubmitting, setIsChatSubmitting] = useState(false)
  const [isRecoveringQuest, setIsRecoveringQuest] = useState(false)
  const [hasTriedQuestRecovery, setHasTriedQuestRecovery] = useState(false)
  const hasAttemptedQuestRecoveryRef = useRef(false)
  const mutateRunRef = useRef<KeyedMutator<QuestRunDetailResponse> | null>(null)
  const questMainRef = useRef<HTMLDivElement | null>(null)
  useMobileScrollToRef(questMainRef, { enabled: !isLoading })

  useEffect(() => {
    hasAttemptedQuestRecoveryRef.current = false
    setHasTriedQuestRecovery(false)
    setIsRecoveringQuest(false)
  }, [session?.user.id])

  const playerSWRKey = session?.user.id ? ([`quest-player`, session.user.id] as const) : null
  const {
    data: player,
    error: playerError,
    isLoading: isPlayerLoading,
    isValidating: isPlayerValidating,
    mutate: mutatePlayer,
  } = useSWR(playerSWRKey, async () => {
    if (!session?.access_token) {
      throw new Error(locale.sessionInfoMissing)
    }

    try {
      return await getPlayer(session.access_token)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (!message.includes(locale.playerNotFoundMessage)) {
        throw error
      }

      await createPlayer({ userName: INITIAL_PLAYER_NAME }, session.access_token)
      return getPlayer(session.access_token)
    }
  })

  const refreshPlayerStatus = useCallback(async (): Promise<void> => {
    if (!session?.user.id) {
      return
    }

    await Promise.all([
      mutatePlayer(),
      mutateCache([`player`, session.user.id]),
      mutateCache([`quest-player`, session.user.id]),
      mutateCache([`training-player`, session.user.id]),
    ])
  }, [mutateCache, mutatePlayer, session?.user.id])

  const petsSWRKey =
    session?.user.id && (startedRun != null || createdRoom?.closeReason === 'Started')
      ? ([`quest-pets`, session.user.id] as const)
      : null
  const { data: petsResponse, mutate: mutatePets } = useSWR(petsSWRKey, async () => {
    if (!session?.access_token) {
      return null
    }

    return getPets(session.access_token)
  })

  const stagesSWRKey = session?.access_token ? ([`quest-stages`] as const) : null
  const {
    data: stages,
    error: stagesError,
    isLoading: isStagesLoading,
  } = useSWR(stagesSWRKey, async () => {
    if (!session?.access_token) {
      throw new Error(locale.sessionInfoMissing)
    }

    return getQuestStages(session.access_token)
  })

  const activeStages = useMemo(
    () =>
      [...(stages ?? [])]
        .filter((stage) => stage.isActive)
        .sort((left, right) => {
          // 一般ステージ → チャレンジ（名鑑の祠）→ エンドレスの順に、推奨レベルに関わらず並べる。
          const leftGroup = STAGE_GROUP_ORDER[left.progressionType]
          const rightGroup = STAGE_GROUP_ORDER[right.progressionType]
          if (leftGroup !== rightGroup) {
            return leftGroup - rightGroup
          }

          return left.recommendedLevel - right.recommendedLevel
        }),
    [stages],
  )
  const playerCandidatesSWRKey =
    session?.access_token && startedRun == null ? ([`quest-player-candidates`] as const) : null
  const {
    data: playerCandidates,
    error: playerCandidatesError,
    isLoading: isPlayerCandidatesLoading,
  } = useSWR(playerCandidatesSWRKey, async () => {
    if (!session?.access_token) {
      throw new Error(locale.sessionInfoMissing)
    }

    return listPlayers(session.access_token)
  })

  const selectablePlayers = useMemo<PlayerSummary[]>(
    () => (playerCandidates?.items ?? []).filter((candidate) => candidate.userId !== player?.userId),
    [player?.userId, playerCandidates],
  )
  const isCreateDisabled =
    isSubmitting ||
    isPlayerLoading ||
    isStagesLoading ||
    isPlayerCandidatesLoading ||
    playerError != null ||
    playerCandidatesError != null ||
    activeStages.length === 0 ||
    selectedStageId === ''

  useEffect(() => {
    if (selectedStageId !== '' || activeStages.length === 0) {
      return
    }

    setSelectedStageId(activeStages[0]!.stageId)
  }, [activeStages, selectedStageId])

  useEffect(() => {
    if (mode === 'Solo') {
      setMultiEntryView('create')
    }
  }, [mode])

  async function handleCreateRoom(): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (selectedStageId === '') {
      notify.error(locale.selectStageFirst)
      return
    }

    setIsSubmitting(true)

    try {
      const room = await createQuestRoom(
        {
          stageId: selectedStageId,
          mode,
          minRequiredLevel: minRequiredLevelInput.trim() === '' ? null : Number(minRequiredLevelInput),
          allowedPlayerIds,
        },
        session.access_token,
      )
      setCreatedRoom(room)
      setStartedRun(null)
      setMultiEntryView('create')
      await mutateRooms()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.createRoomFailed)
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleRestrictionsChange(nextMinRequiredLevelInput: string, nextAllowedPlayerIds: string[]): void {
    setIsRestrictionsDirty(true)
    setMinRequiredLevelInput(nextMinRequiredLevelInput)
    setAllowedPlayerIds(nextAllowedPlayerIds)
  }

  const roomsSWRKey =
    session?.access_token && mode === 'Multi' && createdRoom == null && startedRun == null
      ? ([`quest-rooms`, mode] as const)
      : null
  const {
    data: latestRooms,
    error: roomsError,
    isLoading: isRoomsLoading,
    mutate: mutateRooms,
  } = useSWR(roomsSWRKey, async () => {
    if (!session?.access_token) {
      throw new Error(locale.sessionInfoMissing)
    }

    const rooms = await listQuestRooms(
      {
        mode: 'Multi',
        status: 'Recruiting',
        pageSize: 10,
      },
      session.access_token,
    )

    return [...rooms].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
  })

  const roomSWRKey =
    session?.access_token && createdRoom?.roomId && startedRun == null
      ? ([`quest-room`, createdRoom.roomId] as const)
      : null
  const {
    data: liveRoom,
    error: roomError,
    isLoading: isRoomLoading,
    mutate: mutateRoom,
  } = useSWR(
    roomSWRKey,
    async () => {
      if (!session?.access_token || !createdRoom?.roomId) {
        throw new Error(locale.sessionInfoMissing)
      }

      return getQuestRoom(createdRoom.roomId, session.access_token)
    },
    {
      refreshInterval: createdRoom?.status === 'Recruiting' && startedRun == null ? 2000 : 0,
    },
  )

  const currentRoom = liveRoom ?? createdRoom
  const currentRoomRestrictionSignature = currentRoom
    ? JSON.stringify({
        roomId: currentRoom.roomId,
        minRequiredLevel: currentRoom.restrictions.minRequiredLevel,
        allowedPlayerIds: currentRoom.restrictions.allowedPlayers.map((player) => player.playerId).sort(),
      })
    : null

  useEffect(() => {
    if (!currentRoom || isRestrictionsDirty) {
      return
    }

    setMinRequiredLevelInput(currentRoom.restrictions.minRequiredLevel?.toString() ?? '')
    setAllowedPlayerIds(currentRoom.restrictions.allowedPlayers.map((player) => player.playerId))
  }, [currentRoom, currentRoomRestrictionSignature, isRestrictionsDirty])

  useEffect(() => {
    setIsRestrictionsDirty(false)
  }, [currentRoom?.roomId])

  async function handleJoinRoom(roomId: string): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    setIsJoiningRoomId(roomId)

    try {
      const room = await joinQuestRoom(roomId, session.access_token)
      setCreatedRoom(room)
      setStartedRun(null)
      setMultiEntryView('list')
      await mutateRoom(room, { revalidate: false })
      await mutateRooms()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.joinRoomFailed)
    } finally {
      setIsJoiningRoomId(null)
    }
  }

  async function handleStartQuest(): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (!currentRoom) {
      notify.error(locale.createRoomFirst)
      return
    }

    setIsStarting(true)

    try {
      const run = await startQuestRoom(currentRoom.roomId, session.access_token)
      setStartedRun(run)
      setCreatedRoom((current) =>
        current
          ? {
              ...current,
              status: 'Closed',
              closeReason: 'Started',
              canStart: false,
            }
          : current,
      )
      await mutateRooms()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.startQuestFailed)
    } finally {
      setIsStarting(false)
    }
  }

  async function handleCancelRoom(): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (!currentRoom) {
      notify.error(locale.createRoomFirst)
      return
    }

    setIsCancellingRoom(true)

    try {
      const room = await cancelQuestRoom(currentRoom.roomId, session.access_token)
      setCreatedRoom(null)
      setMultiEntryView('create')
      await mutateRoom(room, { revalidate: false })
      await mutateRooms()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.cancelRoomFailed)
    } finally {
      setIsCancellingRoom(false)
    }
  }

  const hubRunId = startedRun?.status === 'InProgress' ? startedRun.runId : null
  const { isConnected: isHubConnected } = useQuestRunHub({
    runId: hubRunId,
    accessToken: session?.access_token ?? null,
    onSnapshot: (event) => {
      mutateRunRef.current?.(event, { revalidate: false })
    },
    onUpdated: (event) => {
      // 解決ホットパスは軽量ロード由来で lastTurnResults が null になり得る（コマンド送信のみで未解決の場合など）。
      // 直前ターンの結果表示が消えないよう、null のときは現在値を保持する。
      mutateRunRef.current?.(
        (current) =>
          event.lastTurnResults == null && current?.lastTurnResults != null
            ? { ...event, lastTurnResults: current.lastTurnResults }
            : event,
        { revalidate: false },
      )
    },
  })

  const runSWRKey =
    session?.access_token && startedRun?.runId
      ? ([`quest-run`, startedRun.runId] as const)
      : session?.access_token && currentRoom?.roomId && currentRoom.closeReason === 'Started'
        ? ([`quest-room-run`, currentRoom.roomId] as const)
        : null
  const {
    data: liveRun,
    error: runError,
    mutate: mutateRun,
  } = useSWR(
    runSWRKey,
    async () => {
      if (!session?.access_token) {
        throw new Error(locale.sessionInfoMissing)
      }

      if (startedRun?.runId) {
        return getQuestRun(startedRun.runId, session.access_token)
      }

      if (currentRoom?.roomId && currentRoom.closeReason === 'Started') {
        return getQuestRunByRoom(currentRoom.roomId, session.access_token)
      }

      throw new Error(locale.commandUnavailable)
    },
    {
      refreshInterval: isHubConnected
        ? 0
        : currentRoom?.closeReason === 'Started' || startedRun?.status === 'InProgress'
          ? 2000
          : 0,
    },
  )

  mutateRunRef.current = mutateRun

  const currentRun = liveRun ?? startedRun

  const currentRoomStage = currentRoom
    ? (activeStages.find((stage) => stage.stageId === currentRoom.stageId) ?? null)
    : null
  const currentRunStage = currentRun
    ? (activeStages.find((stage) => stage.stageId === currentRun.stageId) ?? null)
    : null
  const selfParticipantId =
    player && currentRoom
      ? (currentRoom.participants.find((participant) => participant.playerId === player.userId)?.participantId ?? null)
      : null
  const availableMoves = useMemo(
    () =>
      (player?.moveSlots ?? [])
        .filter((slot) => slot.moveId != null && slot.moveName != null)
        .map((slot) => ({
          slot: slot.slot,
          moveId: slot.moveId,
          moveName: slot.moveName!,
          targetType: slot.targetType,
          targetLifeState: slot.targetLifeState,
          attackRange: slot.attackRange,
        })),
    [player],
  )
  const selectedMove = useMemo(
    () => availableMoves.find((move) => move.moveId === selectedMoveId) ?? null,
    [availableMoves, selectedMoveId],
  )
  const currentPendingCommand =
    currentRun && selfParticipantId
      ? (currentRun.pendingCommands.find(
          (command) => command.participantId === selfParticipantId && command.turnNo === currentRun.turn.currentTurnNo,
        ) ?? null)
      : null
  const canSubmitCurrentTurn =
    currentRun != null &&
    selfParticipantId != null &&
    currentRun.status === 'InProgress' &&
    currentRun.turn.waitingParticipantIds.includes(selfParticipantId) &&
    currentPendingCommand == null
  const reachableEnemyPositions = useMemo(() => {
    if (!currentRun || !selfParticipantId) {
      return []
    }

    const selfPartyMember = currentRun.partyMembers.find((member) => member.participantId === selfParticipantId)
    if (!selfPartyMember) {
      return []
    }

    const aliveEnemies = currentRun.enemies
      .filter((enemy) => !enemy.isDead)
      .sort((left, right) => {
        if (left.position.row !== right.position.row) {
          return battleRowOrder.indexOf(left.position.row) - battleRowOrder.indexOf(right.position.row)
        }

        return battleColumnOrder.indexOf(left.position.column) - battleColumnOrder.indexOf(right.position.column)
      })

    const occupiedRows = Array.from(new Set(aliveEnemies.map((enemy) => enemy.position.row)))
    const reachableRows = new Set<BattleRow>(
      occupiedRows.slice(
        0,
        selfPartyMember.position.row === 'Front'
          ? 1
          : selfPartyMember.position.row === 'Middle'
            ? 2
            : occupiedRows.length,
      ),
    )

    return aliveEnemies.filter((enemy) => reachableRows.has(enemy.position.row)).map((enemy) => enemy.position)
  }, [currentRun, selfParticipantId])
  const isEnemyTargetingAction =
    selectedActionKind === 'NormalAttack' ||
    selectedActionKind === 'Capture' ||
    (selectedActionKind === 'UseMove' && selectedMove?.targetType === 'Enemy')
  const isAllyTargetingAction = selectedActionKind === 'UseMove' && selectedMove?.targetType === 'Ally'
  const isSelfTargetingAction = selectedActionKind === 'UseMove' && selectedMove?.targetType === 'Self'
  const selfPartyMember = useMemo(
    () =>
      currentRun && selfParticipantId
        ? (currentRun.partyMembers.find((member) => member.participantId === selfParticipantId) ?? null)
        : null,
    [currentRun, selfParticipantId],
  )
  // 名鑑の祠（プレイヤーが敵）では捕獲できない。
  const canCapture =
    currentRun?.floor.isMirror !== true &&
    petsResponse != null &&
    petsResponse.pets != null &&
    petsResponse.pets.length < petsResponse.maxPetCount
  // ペット呼出はソロ限定・1クエスト1回。プレイヤーが1人だけのランをソロとみなす（マルチは2人以上で開始する）。
  const isSoloRun =
    currentRun != null && currentRun.partyMembers.filter((member) => member.type === 'Player').length === 1
  const isPetDeploymentActive = currentRun?.petSummon.deployment != null
  const canSummonPet =
    isSoloRun &&
    currentRun != null &&
    !currentRun.petSummon.used &&
    !isPetDeploymentActive &&
    (selfPartyMember?.pets.length ?? 0) > 0

  // エンドレスでは Escape を「終了（成功）」としてチェックポイント階限定で許可している。
  // フロア遷移（SignalR 更新など）で非チェックポイント階に移った後も Escape が選択されたまま残ると、
  // 送信ボタンから無効な Escape を送って 409 になるため、ここで NormalAttack に差し戻す。
  const isEndlessNonCheckpointFloor =
    currentRun?.floor.isEndless === true &&
    !(
      currentRun.floor.bossInterval != null &&
      currentRun.floor.bossInterval > 0 &&
      currentRun.floor.currentFloorNo % currentRun.floor.bossInterval === 0
    )
  useEffect(() => {
    if (
      (selectedActionKind === 'Capture' && !canCapture) ||
      (selectedActionKind === 'SummonPet' && !canSummonPet) ||
      (selectedActionKind === 'EntrustPet' && !isPetDeploymentActive) ||
      (selectedActionKind === 'Escape' && isEndlessNonCheckpointFloor)
    ) {
      setSelectedActionKind('NormalAttack')
      return
    }

    // ペット出撃中に選べるのは「ペットにまかせる」だけ。
    if (isPetDeploymentActive && selectedActionKind !== 'EntrustPet') {
      setSelectedActionKind('EntrustPet')
    }
  }, [selectedActionKind, canCapture, canSummonPet, isPetDeploymentActive, isEndlessNonCheckpointFloor])

  const lastTurnResultsTurnNo = currentRun?.lastTurnResults?.turnNo ?? null
  const capturedInLastTurn =
    currentRun?.lastTurnResults?.actions.some((action) => action.actionKind === 'Capture' && action.succeeded) ?? false
  useEffect(() => {
    // ターン解決後に所持ペット数（捕獲結果）を取り直す
    if (lastTurnResultsTurnNo != null && capturedInLastTurn) {
      void mutatePets()
    }
  }, [capturedInLastTurn, lastTurnResultsTurnNo, mutatePets])

  useEffect(() => {
    if (!session?.user.id) {
      return
    }

    if (currentRun) {
      writePersistedQuestSession(session.user.id, {
        roomId: currentRun.roomId,
        runId: currentRun.runId,
      })
      return
    }

    if (currentRoom?.status === 'Recruiting') {
      writePersistedQuestSession(session.user.id, {
        roomId: currentRoom.roomId,
        runId: null,
      })
      return
    }

    clearPersistedQuestSession(session.user.id)
  }, [currentRoom, currentRun, session?.user.id])

  useEffect(() => {
    if (!session?.access_token || !player || isPlayerLoading || hasAttemptedQuestRecoveryRef.current) {
      return
    }

    if (createdRoom || startedRun || liveRoom || liveRun) {
      setHasTriedQuestRecovery(true)
      hasAttemptedQuestRecoveryRef.current = true
      return
    }

    hasAttemptedQuestRecoveryRef.current = true

    const recoverQuest = async () => {
      setIsRecoveringQuest(true)

      try {
        try {
          const activeRun = await getActiveQuestRun(session.access_token)
          const room = await getQuestRoom(activeRun.roomId, session.access_token)
          setCreatedRoom(room)
          setStartedRun(activeRun)
          return
        } catch (error) {
          const message = error instanceof Error ? error.message : ''
          if (message && !message.includes('進行中クエストが見つかりません')) {
            throw error
          }
        }

        const persistedQuestSession = readPersistedQuestSession(player.userId)
        if (!persistedQuestSession?.roomId) {
          return
        }

        try {
          const room = await getQuestRoom(persistedQuestSession.roomId, session.access_token)
          const isJoinedParticipant = room.participants.some(
            (participant) => participant.playerId === player.userId && participant.status !== 'Left',
          )

          if (!isJoinedParticipant) {
            clearPersistedQuestSession(player.userId)
            return
          }

          setCreatedRoom(room)

          if (room.closeReason !== 'Started') {
            return
          }

          const run = await getQuestRunByRoom(room.roomId, session.access_token)
          setStartedRun(run)
        } catch (error) {
          clearPersistedQuestSession(player.userId)

          const message = error instanceof Error ? error.message : ''
          if (
            message &&
            !message.includes('ルームが見つかりません') &&
            !message.includes('進行中クエストが見つかりません')
          ) {
            throw error
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : ''
        if (message) {
          notify.error(message)
        }
      } finally {
        setIsRecoveringQuest(false)
        setHasTriedQuestRecovery(true)
      }
    }

    void recoverQuest()
  }, [createdRoom, isPlayerLoading, liveRoom, liveRun, notify, player, session?.access_token, startedRun])

  useEffect(() => {
    if (currentRun?.status !== 'Succeeded' && currentRun?.status !== 'Failed') {
      return
    }

    void refreshPlayerStatus()
  }, [currentRun?.status, refreshPlayerStatus])

  useEffect(() => {
    if (!isEnemyTargetingAction) {
      return
    }

    const currentTargetIsReachable =
      selectedTargetRow !== '' &&
      selectedTargetColumn !== '' &&
      reachableEnemyPositions.some(
        (position) => position.row === selectedTargetRow && position.column === selectedTargetColumn,
      )

    if (currentTargetIsReachable) {
      return
    }

    const nextTarget = reachableEnemyPositions[0]
    if (!nextTarget) {
      return
    }

    setSelectedTargetRow(nextTarget.row)
    setSelectedTargetColumn(nextTarget.column)
  }, [isEnemyTargetingAction, reachableEnemyPositions, selectedTargetColumn, selectedTargetRow])

  useEffect(() => {
    if (isSelfTargetingAction) {
      if (selfPartyMember) {
        setSelectedTargetRow(selfPartyMember.position.row)
        setSelectedTargetColumn(selfPartyMember.position.column)
      }
      return
    }

    if (isEnemyTargetingAction || isAllyTargetingAction) {
      return
    }

    setSelectedTargetRow('')
    setSelectedTargetColumn('')
  }, [
    isEnemyTargetingAction,
    isAllyTargetingAction,
    isSelfTargetingAction,
    selfPartyMember,
    selfPartyMember?.position.row,
    selfPartyMember?.position.column,
  ])

  useEffect(() => {
    if (selectedActionKind !== 'UseMove') {
      setSelectedMoveId('')
    }
  }, [selectedActionKind])

  useEffect(() => {
    if (!currentRoom) {
      setPositionDrafts({})
      return
    }

    setPositionDrafts((current) =>
      Object.fromEntries(
        currentRoom.participants.map((participant) => [
          participant.participantId,
          current[participant.participantId] ?? {
            row: participant.position.row,
            column: participant.position.column,
          },
        ]),
      ),
    )
  }, [currentRoom])

  // 列・位置を変えたらすぐに保存する（「この配置で決定」ボタンはない）
  async function handleSaveFormation(drafts: typeof positionDrafts = positionDrafts): Promise<void> {
    if (!session?.access_token || !currentRoom) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    const participantsToUpdate = currentRoom.participants.filter((participant) => {
      const draft = drafts[participant.participantId]
      return draft != null && (draft.row !== participant.position.row || draft.column !== participant.position.column)
    })
    if (participantsToUpdate.length === 0) {
      return
    }

    setIsSavingFormation(true)
    let successfulUpdates = 0

    try {
      let latestRoom = currentRoom
      for (const participant of participantsToUpdate) {
        const draft = drafts[participant.participantId]
        if (!draft) {
          continue
        }

        latestRoom = await updateQuestRoomPosition(
          latestRoom.roomId,
          {
            participantId: participant.participantId,
            row: draft.row,
            column: draft.column,
          },
          session.access_token,
        )
        successfulUpdates += 1
      }
      if (successfulUpdates > 0) {
        setCreatedRoom(latestRoom)
        await mutateRoom(latestRoom, { revalidate: false })
      }
    } catch (error) {
      const baseMessage = error instanceof Error ? error.message : locale.updatePositionFailed
      if (successfulUpdates > 0) {
        await mutateRoom()
        notify.error(`${baseMessage} ${locale.updatePositionPartiallyFailedSuffix}`)
      } else {
        notify.error(baseMessage)
      }
    } finally {
      setIsSavingFormation(false)
    }
  }

  async function handleSubmitCommand(): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (!currentRun || !selfParticipantId) {
      notify.error(locale.commandUnavailable)
      return
    }

    if (!currentRun.turn.waitingParticipantIds.includes(selfParticipantId) || currentPendingCommand != null) {
      notify.error(locale.commandAlreadyConfirmed)
      return
    }

    setIsCommandSubmitting(true)

    try {
      const selectedTargetPosition = isEnemyTargetingAction
        ? (reachableEnemyPositions.find(
            (position) => position.row === selectedTargetRow && position.column === selectedTargetColumn,
          ) ??
          reachableEnemyPositions[0] ??
          null)
        : selectedTargetRow !== '' && selectedTargetColumn !== ''
          ? {
              row: selectedTargetRow,
              column: selectedTargetColumn,
            }
          : null

      const requestTargetPosition =
        selectedTargetPosition != null
          ? {
              targetRow: selectedTargetPosition.row,
              targetColumn: selectedTargetPosition.column,
            }
          : {
              targetRow: null,
              targetColumn: null,
            }

      await submitQuestCommand(
        currentRun.runId,
        {
          participantId: selfParticipantId,
          turnNo: currentRun.turn.currentTurnNo,
          actionKind: selectedActionKind,
          moveId: selectedActionKind === 'UseMove' && selectedMoveId !== '' ? selectedMoveId : null,
          targetRow: requestTargetPosition.targetRow,
          targetColumn: requestTargetPosition.targetColumn,
        },
        session.access_token,
      )
      if (tutorialStep === 'quest-battle') {
        if (battleTutorialPhase === 'attack' && selectedActionKind === 'NormalAttack') {
          // 使える技がなければスキルの案内は出さない
          setBattleTutorialPhase(availableMoves.length > 0 ? 'skill' : null)
        } else if (battleTutorialPhase === 'skill' && selectedActionKind === 'UseMove') {
          setBattleTutorialPhase(null)
        }
      }
      await mutateRun()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.commandSubmitFailed)
    } finally {
      setIsCommandSubmitting(false)
    }
  }

  async function handleSubmitChatMessage(): Promise<void> {
    if (isAnonymous) {
      notify.error(locale.anonymousPostingRestricted)
      return
    }

    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (!currentRun || !selfParticipantId) {
      notify.error(locale.commandUnavailable)
      return
    }

    const normalizedMessage = chatMessage.trim()
    if (normalizedMessage.length === 0) {
      return
    }

    if (normalizedMessage.length > 50) {
      notify.error(locale.chatSubmitFailed)
      return
    }

    setIsChatSubmitting(true)

    try {
      await postQuestChatMessage(
        currentRun.runId,
        {
          participantId: selfParticipantId,
          message: normalizedMessage,
        },
        session.access_token,
      )
      setChatMessage('')
      await mutateRun()
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.chatSubmitFailed)
    } finally {
      setIsChatSubmitting(false)
    }
  }

  function resetBattleInputs(): void {
    setChatMessage('')
    setSelectedActionKind('NormalAttack')
    setSelectedMoveId('')
    setSelectedTargetRow('')
    setSelectedTargetColumn('')
  }

  async function handleLeaveFinishedRun(): Promise<void> {
    if (session?.user.id) {
      clearPersistedQuestSession(session.user.id)
    }

    await refreshPlayerStatus()
    setCreatedRoom(null)
    setStartedRun(null)
    resetBattleInputs()
  }

  // 結果画面の「再挑戦」。1 ルーム 1 出撃なので、同じステージ・同じモードで新しいルームを作る。
  // ソロはそのまま出撃し、マルチ（オーナーのみ）は同じ参加制限で募集を始める。
  async function handleRetryStage(): Promise<void> {
    if (!session?.access_token) {
      notify.error(locale.sessionInfoMissing)
      return
    }

    if (!currentRoom || !currentRun) {
      return
    }

    const retryMode = currentRoom.mode
    const stageId = currentRun.stageId
    setIsRetryingStage(true)

    try {
      const room = await createQuestRoom(
        retryMode === 'Multi'
          ? {
              stageId,
              mode: retryMode,
              minRequiredLevel: currentRoom.restrictions.minRequiredLevel,
              allowedPlayerIds: currentRoom.restrictions.allowedPlayers.map((allowedPlayer) => allowedPlayer.playerId),
            }
          : { stageId, mode: retryMode, minRequiredLevel: null, allowedPlayerIds: [] },
        session.access_token,
      )

      // 「終了」で戻ったときも、同じステージとモードを選んだ状態にしておく
      setSelectedStageId(stageId)
      setMode(retryMode)
      setMultiEntryView('create')
      resetBattleInputs()

      if (retryMode !== 'Solo') {
        setCreatedRoom(room)
        setStartedRun(null)
        return
      }

      // ソロは作成と開始を続けて行い、募集中の画面を挟まずにバトル画面へ移る
      try {
        const run = await startQuestRoom(room.roomId, session.access_token)
        setCreatedRoom({ ...room, status: 'Closed', closeReason: 'Started', canStart: false })
        setStartedRun(run)
      } catch (error) {
        // 開始だけ失敗したときは、作ったルームの出発待ちの画面に移る（START から開始し直せる）
        setCreatedRoom(room)
        setStartedRun(null)
        notify.error(error instanceof Error ? error.message : locale.startQuestFailed)
      }
    } catch (error) {
      notify.error(error instanceof Error ? error.message : locale.createRoomFailed)
    } finally {
      setIsRetryingStage(false)
    }
  }

  const showCreateSection = currentRoom == null && currentRun == null && !isRecoveringQuest && hasTriedQuestRecovery
  const showWaitingSection = currentRoom != null && currentRun == null
  const showRunSection = currentRun != null

  // クエストを 1 回遊ぶ案内。画面の状態（ルーム作成・出発待ち・バトル中・結果）に合わせて段階を進める。
  // 途中で画面を離れて、遊んでいるクエストがないまま戻ってきたときは、ルームの作成からやり直す
  const questPlayTutorialStep: TutorialStep | null =
    currentRun?.status === 'Succeeded' || currentRun?.status === 'Failed'
      ? 'quest-result'
      : currentRun?.status === 'InProgress'
        ? 'quest-battle'
        : showWaitingSection
          ? 'quest-start'
          : showCreateSection
            ? 'quest-solo'
            : null
  useEffect(() => {
    if (!tutorialUserId || !questPlayTutorialStep) {
      return
    }

    if (
      (tutorialStep === 'quest-solo' || tutorialStep === 'quest-start' || tutorialStep === 'quest-battle') &&
      tutorialStep !== questPlayTutorialStep
    ) {
      setTutorialStep(tutorialUserId, questPlayTutorialStep)
      setTutorialStepState(questPlayTutorialStep)
    }
  }, [questPlayTutorialStep, tutorialStep, tutorialUserId])

  if (isLoading) {
    return (
      <Box minHeight="100vh" display="grid" sx={{ placeItems: 'center' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={20} />
          <Typography>{locale.authLoading}</Typography>
        </Stack>
      </Box>
    )
  }

  // クエストの案内を終えて次へ移る段階。スマホはホームへ戻るボタンを、PC はヘッダーの「育成 > スキル」を指す
  const tutorialHomeButtonId = !isDesktop && tutorialStep === 'quest-to-home' ? 'tutorial-home-btn-quest' : undefined
  const toNextTutorialTargetId = isDesktop ? 'tutorial-move-setting-btn' : 'tutorial-home-btn-quest'
  const handleHomeClick = () => {
    if (tutorialStep === 'quest-to-home') {
      advanceTutorial('home-move-setting')
    }
  }

  // PC のヘッダーメニュー。ホームと同じ項目の先頭に「ホーム」を足し、今いるクエストを帯の色で示す
  const homeMenu = buildHomeMenu({
    userId: tutorialUserId,
    tutorialStep: isDesktop ? tutorialStep : null,
    showRebirthTutorial: false,
    showSurveyGuide: false,
    onSurveyClick: () => {},
    canUseDebug,
  })
  const homeMenuItem: HomeMenuItem = {
    key: 'home',
    label: locale.backToHome,
    icon: <HomeIcon />,
    to: '/',
    id: tutorialHomeButtonId,
    onClick: handleHomeClick,
  }

  // スマホはヘッダーがないので、ホームへ戻るボタンを最初の箱の帯の左端に置く
  const mobileHomeButton = isDesktop ? null : (
    <IconButton
      id={tutorialHomeButtonId}
      component={Link}
      to="/"
      onClick={handleHomeClick}
      aria-label={locale.backToHome}
      disableRipple
      sx={{ color: palette.white, width: 44, height: 44 }}
    >
      <HomeFilledIcon />
    </IconButton>
  )

  const panelProps = { fillHeight: isWide }
  // ルーム作成・募集中・出発待ちの箱は中身の高さまで縮める（バトル画面とメッセージは画面の高さいっぱいに使う）
  const fitPanelProps = { ...panelProps, fitContent: true }
  const stageName = currentRunStage?.name ?? currentRoomStage?.name ?? null
  const isRunFinished = currentRun?.status === 'Succeeded' || currentRun?.status === 'Failed'
  const isRunInProgress = currentRun?.status === 'InProgress'
  // 再挑戦はステージが今も選べるときだけ。マルチはパーティが別々のルームに分かれないよう、オーナーだけに出す
  const canRetryStage =
    isRunFinished &&
    currentRoom != null &&
    currentRunStage != null &&
    (currentRoom.mode === 'Solo' || (player != null && currentRoom.ownerPlayerId === player.userId))

  // 画面の中身。PC は横に 2 列、スマホは縦に積む
  function renderColumns(main: ReactNode, side: ReactNode, sideWidth: number) {
    return (
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gap: { xs: 2, sm: 3 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: side ? `minmax(0, 1fr) ${sideWidth}px` : 'minmax(0, 1fr)' },
        }}
      >
        <Box sx={{ minHeight: 0, minWidth: 0 }}>{main}</Box>
        {side ? <Box sx={{ minHeight: 0, minWidth: 0 }}>{side}</Box> : null}
      </Box>
    )
  }

  const createTabs = [
    {
      key: 'create',
      label: locale.showCreateRoom,
      selected: multiEntryView === 'create',
      onClick: () => setMultiEntryView('create'),
    },
    {
      key: 'list',
      label: locale.showRecruitingRooms,
      selected: multiEntryView === 'list',
      onClick: () => {
        setMode('Multi')
        setMultiEntryView('list')
      },
    },
  ]

  const createContent = showCreateSection ? (
    mode === 'Multi' && multiEntryView === 'list' ? (
      renderColumns(
        <GamePanel tabs={createTabs} startAction={mobileHomeButton} {...fitPanelProps}>
          <QuestMultiRoomList
            rooms={latestRooms ?? []}
            stages={activeStages}
            isLoading={isRoomsLoading}
            error={roomsError instanceof Error ? roomsError : null}
            isJoiningRoomId={isJoiningRoomId}
            locale={locale}
            onJoinRoom={handleJoinRoom}
          />
        </GamePanel>,
        // 「作成」と切り替えても左の箱の幅が変わらないよう、右の列は空けておく
        <Box />,
        440,
      )
    ) : (
      <QuestRoomCreateSection
        activeStages={activeStages}
        selectedStageId={selectedStageId}
        mode={mode}
        currentPlayerLevel={player?.level ?? null}
        currentPlayerImagePath={player?.imagePath ?? null}
        minRequiredLevelInput={minRequiredLevelInput}
        selectablePlayers={selectablePlayers}
        allowedPlayerIds={allowedPlayerIds}
        isLoading={isPlayerLoading || isStagesLoading}
        isPlayerCandidatesLoading={isPlayerCandidatesLoading}
        playerCandidatesError={playerCandidatesError}
        isSubmitting={isSubmitting}
        isCreateDisabled={isCreateDisabled}
        onStageChange={setSelectedStageId}
        onModeChange={setMode}
        onRestrictionsChange={handleRestrictionsChange}
        onCreateRoom={handleCreateRoom}
        createButtonId={tutorialStep === 'quest-solo' ? 'tutorial-quest-create-btn' : undefined}
        firstStageSoloButtonId={tutorialStep === 'quest-solo' ? 'tutorial-quest-solo-btn' : undefined}
        onStageModeSelect={(stageId, nextMode) =>
          setIsTutorialSoloPicked(nextMode === 'Solo' && stageId === activeStages[0]?.stageId)
        }
        // PC は画面の高さに入るだけのステージを 1 ページに出す
        // スマホは上に背景と敵、下の白地に名前とボタンを置いたカードを 1 列に並べる
        stagePageSize={isWide ? desktopStagePageSize : 3}
        compactCards={!isDesktop}
        renderLayout={({ stages, form }) =>
          // スマホ・狭い画面は箱を 1 つにまとめ、ステージ一覧のすぐ下に参加制限と募集開始を置く
          !isWide ? (
            <GamePanel tabs={createTabs} startAction={mobileHomeButton} {...panelProps}>
              <Stack spacing={2}>
                {stages}
                <Box sx={{ borderTop: `1px solid ${palette.brown200}`, pt: 1 }}>{form}</Box>
              </Stack>
            </GamePanel>
          ) : (
            renderColumns(
              <GamePanel tabs={createTabs} {...fitPanelProps}>
                {stages}
              </GamePanel>,
              <GamePanel title={locale.openRestrictionsModal} {...fitPanelProps}>
                {form}
              </GamePanel>,
              440,
            )
          )
        }
      />
    )
  ) : null

  const waitingContent = showWaitingSection ? (
    <QuestRoomLobbySection
      currentRoom={currentRoom}
      selfParticipantId={selfParticipantId}
      positionDrafts={positionDrafts}
      isLoading={isRoomLoading && liveRoom == null}
      isStarting={isStarting}
      isCancellingRoom={isCancellingRoom}
      isSavingFormation={isSavingFormation}
      onPositionDraftChange={(participantId, nextPosition) => {
        const nextDrafts = { ...positionDrafts, [participantId]: nextPosition }
        setPositionDrafts(nextDrafts)
        void handleSaveFormation(nextDrafts)
      }}
      onStartQuest={handleStartQuest}
      startButtonId={tutorialStep === 'quest-start' ? 'tutorial-quest-start-btn' : undefined}
      onCancelRoom={handleCancelRoom}
      renderLayout={({ info, editor, editorTitle }) =>
        renderColumns(
          <GamePanel title={stageName ?? locale.stage} startAction={mobileHomeButton} {...fitPanelProps}>
            {info}
          </GamePanel>,
          editor ? (
            <GamePanel title={editorTitle} {...fitPanelProps}>
              {editor}
            </GamePanel>
          ) : null,
          620,
        )
      }
    />
  ) : null

  const runContent =
    showRunSection && currentRun
      ? isRunFinished
        ? // PC は画面の高さいっぱいに広げる（バトル画面と同じく grid で高さを決める）
          renderColumns(
            <GamePanel title={stageName ?? locale.stage} startAction={mobileHomeButton} disablePadding {...panelProps}>
              <QuestRunResultPanel
                run={currentRun}
                battlefieldImagePath={
                  currentRunStage?.battlefieldImagePath ?? currentRoomStage?.battlefieldImagePath ?? null
                }
                endlessBestFloor={player?.endlessBestFloor}
                retry={
                  canRetryStage
                    ? {
                        cooldownUntil: player?.questCooldownUntil ?? null,
                        isCooldownLoading: isPlayerValidating,
                        isSubmitting: isRetryingStage,
                        onRetry: () => void handleRetryStage(),
                      }
                    : null
                }
                onLeaveFinishedRun={handleLeaveFinishedRun}
                locale={locale}
              />
            </GamePanel>,
            null,
            0,
          )
        : isRunInProgress
          ? renderColumns(
              <GamePanel
                title={stageName ?? locale.stage}
                action={
                  <Stack direction="row" alignItems="center">
                    {currentRun.floor.isEndless ? null : (
                      <Chip
                        size="small"
                        label={`${locale.waitingParticipantsLabel}: ${currentRun.turn.waitingParticipantIds.length}`}
                        sx={{
                          mr: 1.5,
                          color: palette.white,
                          fontWeight: 700,
                          backgroundColor: withAlpha(palette.white, 0.25),
                        }}
                      />
                    )}
                  </Stack>
                }
                startAction={mobileHomeButton}
                disablePadding
                {...panelProps}
              >
                <QuestBattleStatusPanel
                  run={currentRun}
                  battlefieldImagePath={
                    currentRunStage?.battlefieldImagePath ?? currentRoomStage?.battlefieldImagePath ?? null
                  }
                  selfParticipantId={selfParticipantId}
                  availableMoves={availableMoves}
                  selectedActionKind={selectedActionKind}
                  selectedMoveId={selectedMoveId}
                  selectedTargetRow={selectedTargetRow}
                  selectedTargetColumn={selectedTargetColumn}
                  canCapture={canCapture}
                  canSummonPet={canSummonPet}
                  canSubmitCurrentTurn={canSubmitCurrentTurn}
                  isCommandSubmitting={isCommandSubmitting}
                  onActionKindChange={setSelectedActionKind}
                  onMoveChange={setSelectedMoveId}
                  onTargetRowChange={setSelectedTargetRow}
                  onTargetColumnChange={setSelectedTargetColumn}
                  onSubmitCommand={handleSubmitCommand}
                  tutorialPhase={tutorialStep === 'quest-battle' ? battleTutorialPhase : null}
                  locale={locale}
                />
              </GamePanel>,
              <GamePanel title={locale.messagePanelTitle} {...panelProps}>
                <QuestLastTurnResultsPanel
                  run={currentRun}
                  chatMessage={chatMessage}
                  isChatSubmitting={isChatSubmitting}
                  canPostChat={selfParticipantId != null}
                  chatDisabledReason={isAnonymous ? locale.anonymousPostingRestricted : null}
                  onChatMessageChange={setChatMessage}
                  onSubmitChatMessage={handleSubmitChatMessage}
                  locale={locale}
                />
              </GamePanel>,
              480,
            )
          : null
      : null

  const alerts = (
    <>
      {playerError ? <Alert severity="warning">{playerError.message}</Alert> : null}
      {stagesError ? <Alert severity="warning">{stagesError.message}</Alert> : null}
      {roomsError ? <Alert severity="warning">{roomsError.message}</Alert> : null}
      {roomError ? <Alert severity="warning">{roomError.message}</Alert> : null}
      {runError ? <Alert severity="warning">{runError.message}</Alert> : null}
      {isRecoveringQuest ? (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={16} sx={{ color: palette.white }} />
          <Typography variant="body2" sx={{ color: palette.white }}>
            {locale.runLoading}
          </Typography>
        </Stack>
      ) : null}
    </>
  )

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        background: `linear-gradient(${questPanelColors.topBand}, ${questPanelColors.topBand}) top / 100% 300px no-repeat, ${questPanelColors.ground}`,
      }}
    >
      {isDesktop ? (
        <HomeHeaderMenu
          primary={[homeMenuItem, ...homeMenu.primary]}
          groups={homeMenu.groups}
          openGroup={openMenuGroup}
          lockedGroup={getTutorialOpenGroup(tutorialStep, false, false)}
          onToggleGroup={(key) => setOpenMenuGroup((current) => (current === key ? null : key))}
          onCloseGroup={() => setOpenMenuGroup(null)}
          currentKey="quest"
          currentColor={questPanelColors.topBand}
        />
      ) : null}
      <Box
        id="quest-main"
        ref={questMainRef}
        sx={{
          flex: 1,
          // PC は箱の中でスクロールさせるため、画面の高さに合わせる（低すぎる画面ではページごとスクロール）
          height: { md: 'calc(100dvh - 57px)' },
          minHeight: { md: 640 },
          boxSizing: 'border-box',
          px: { xs: 1.5, sm: 4 },
          py: { xs: 1.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          gap: { xs: 1.5, sm: 2 },
        }}
      >
        {alerts}
        {createContent}
        {waitingContent}
        {runContent}
      </Box>
      {tutorialStep === 'quest-info' && (
        <SpotlightTutorial messageKey="questInfo" showDismiss onDismiss={() => advanceTutorial('quest-solo')} />
      )}
      {tutorialStep === 'quest-solo' && (
        <SpotlightTutorial
          targetId={isTutorialSoloPicked ? 'tutorial-quest-create-btn' : 'tutorial-quest-solo-btn'}
          messageKey="questSolo"
        />
      )}
      {tutorialStep === 'quest-start' && (
        <SpotlightTutorial targetId="tutorial-quest-start-btn" messageKey="questStart" />
      )}
      {tutorialStep === 'quest-result' && (
        <SpotlightTutorial messageKey="questResult" showDismiss onDismiss={() => advanceTutorial('quest-to-home')} />
      )}
      {tutorialStep === 'quest-to-home' && (
        <SpotlightTutorial targetId={toNextTutorialTargetId} messageKey="questToHome" />
      )}
    </Box>
  )
}
