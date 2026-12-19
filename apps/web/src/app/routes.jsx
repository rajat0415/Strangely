import { createBrowserRouter } from 'react-router-dom'

import { LandingPage } from '../features/landing/LandingPage.jsx'
import { SearchingPage } from '../features/matchmaking/SearchingPage.jsx'
import { MatchedPage } from '../features/matchmaking/MatchedPage.jsx'
import { ChatPage } from '../features/chat/ChatPage.jsx'
import { DisconnectedPage } from '../features/chat/DisconnectedPage.jsx'
import { TermsPage } from '../features/legal/TermsPage.jsx'
import { PrivacyPage } from '../features/legal/PrivacyPage.jsx'
import { GuidelinesPage } from '../features/legal/GuidelinesPage.jsx'

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/searching', element: <SearchingPage /> },
  { path: '/matched', element: <MatchedPage /> },
  { path: '/chat', element: <ChatPage /> },
  { path: '/disconnected', element: <DisconnectedPage /> },
  { path: '/terms', element: <TermsPage /> },
  { path: '/privacy', element: <PrivacyPage /> },
  { path: '/guidelines', element: <GuidelinesPage /> },
])
