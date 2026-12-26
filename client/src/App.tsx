import './App.css'
import { useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Auth from '@/pages/Auth'
import Home from '@/pages/Home'
import Players from '@/pages/Players'
import Training from '@/pages/Training'
import Thanks from '@/pages/Thanks'
import PlayerSetting from '@/pages/PlayerSetting'
import PlayerImageList from '@/pages/PlayerImageList'
import MoveSetting from '@/pages/MoveSetting'
import JobChange from '@/pages/JobChange'
import Rebirth from '@/pages/Rebirth'
import Quest from '@/pages/Quest'
import VisitPlayer from '@/pages/VisitPlayer'
import Items from '@/pages/Items'
import Pets from '@/pages/Pets'
import TreasureMap from '@/pages/TreasureMap'
import Threads from '@/pages/Threads'
import ThreadDetail from '@/pages/ThreadDetail'
import Ranking from '@/pages/Ranking'
import Debug from '@/pages/Debug'
import NotFound from '@/pages/NotFound'
import Privacy from '@/pages/Privacy'
import Terms from '@/pages/Terms'
import { useAuth } from '@/contexts/useAuth'
import { useMobileScrollToRef } from '@/hooks/useMobileScrollToRef'
import { usePlayerPresence } from '@/hooks/usePlayerPresence'

function App() {
  const { isLoading, user } = useAuth()
  const location = useLocation()
  const appTopRef = useRef<HTMLDivElement | null>(null)
  const isQuestRoute = location.pathname === '/quest' || location.pathname.startsWith('/quest/')
  const isTrainingRoute = location.pathname === '/training' || location.pathname.startsWith('/training/')
  useMobileScrollToRef(appTopRef, {
    enabled: !isQuestRoute && !isTrainingRoute,
    maxAttempts: 1,
    trigger: location.key,
  })
  usePlayerPresence()

  if (isLoading) {
    return null
  }

  return (
    <div ref={appTopRef}>
      <Routes>
        <Route path="/auth" element={user ? <Navigate to="/" replace /> : <Auth />} />
        <Route path="/" element={user ? <Home /> : <Navigate to="/auth" replace />} />
        <Route path="/players" element={user ? <Players /> : <Navigate to="/auth" replace />} />
        <Route path="/players/:playerId/visit" element={user ? <VisitPlayer /> : <Navigate to="/auth" replace />} />
        <Route path="/quest" element={user ? <Quest /> : <Navigate to="/auth" replace />} />
        <Route path="/quest/quest-solo-test" element={<Navigate to="/quest" replace />} />
        <Route path="/quest/quest-mult-test" element={<Navigate to="/quest" replace />} />
        <Route path="/training" element={user ? <Training /> : <Navigate to="/auth" replace />} />
        <Route path="/items" element={user ? <Items /> : <Navigate to="/auth" replace />} />
        <Route path="/pets" element={user ? <Pets /> : <Navigate to="/auth" replace />} />
        <Route path="/treasure-map" element={user ? <TreasureMap /> : <Navigate to="/auth" replace />} />
        <Route path="/threads" element={user ? <Threads /> : <Navigate to="/auth" replace />} />
        <Route path="/threads/:threadId" element={user ? <ThreadDetail /> : <Navigate to="/auth" replace />} />
        <Route path="/ranking" element={user ? <Ranking /> : <Navigate to="/auth" replace />} />
        <Route path="/player-setting" element={user ? <PlayerSetting /> : <Navigate to="/auth" replace />} />
        <Route path="/player-images" element={user ? <PlayerImageList /> : <Navigate to="/auth" replace />} />
        <Route path="/move-setting" element={user ? <MoveSetting /> : <Navigate to="/auth" replace />} />
        <Route path="/job-change" element={user ? <JobChange /> : <Navigate to="/auth" replace />} />
        <Route path="/rebirth" element={user ? <Rebirth /> : <Navigate to="/auth" replace />} />
        <Route path="/debug" element={user ? <Debug /> : <Navigate to="/auth" replace />} />
        <Route path="/thanks" element={<Thanks />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  )
}

export default App
