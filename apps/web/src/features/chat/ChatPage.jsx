import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { ChatHeader } from './components/ChatHeader.jsx'
import { ChatActions } from './components/ChatActions.jsx'
import { MessageList } from './components/MessageList.jsx'
import { ChatInput } from './components/ChatInput.jsx'
import { useChatStore } from './chat.store.js'
import { useMatchmakingStore } from '../matchmaking/matchmaking.store.js'
import { ReportModal } from '../safety/components/ReportModal.jsx'
import { submitBlock } from '../safety/services/moderation.mock.js'

export function ChatPage() {
  const navigate = useNavigate()
  const status = useChatStore((s) => s.status)
  const stranger = useChatStore((s) => s.stranger)
  const messages = useChatStore((s) => s.messages)
  const sendMessage = useChatStore((s) => s.sendMessage)
  const endConversation = useChatStore((s) => s.endConversation)
  const resetMatchmaking = useMatchmakingStore((s) => s.reset)

  const [reportOpen, setReportOpen] = useState(false)
  const [reportBanner, setReportBanner] = useState(false)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    if (status === 'idle') navigate('/', { replace: true })
  }, [status, navigate])

  if (status === 'idle') return <Navigate to="/" replace />

  function handleNext() {
    endConversation()
    resetMatchmaking()
    navigate('/searching')
  }

  function handleDisconnect() {
    endConversation()
    navigate('/disconnected')
  }

  async function handleBlock() {
    setBlocked(true)
    await submitBlock()
    endConversation()
    navigate('/disconnected')
  }

  function handleReportSubmitted() {
    setReportOpen(false)
    setReportBanner(true)
  }

  const disabled = status !== 'connected'

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col sm:py-6 sm:px-6">
        <div className="flex-1 w-full max-w-3xl mx-auto bg-light-surface-container-lowest sm:border sm:border-light-surface-container-highest sm:rounded-lg flex flex-col justify-between">
          <ChatHeader stranger={stranger} status={status} />

          <div className="px-4 sm:px-6 border-b border-light-surface-container-high flex items-center justify-end py-2">
            <ChatActions
              onNext={handleNext}
              onDisconnect={handleDisconnect}
              onReport={() => setReportOpen(true)}
              onBlock={handleBlock}
              disabled={disabled || blocked}
            />
          </div>

          {reportBanner ? (
            <div className="px-4 sm:px-6 py-3 bg-light-error-container border-b border-light-surface-container-high flex items-center justify-center">
              <span className="font-body text-body-sm text-light-on-error-container">
                Report submitted. Thanks for helping keep Strangely safe.
              </span>
            </div>
          ) : null}

          <MessageList messages={messages} />
          <ChatInput onSend={sendMessage} disabled={disabled} />
        </div>
      </main>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmitted={handleReportSubmitted}
      />
    </div>
  )
}
