import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { ChatHeader } from './components/ChatHeader.jsx'
import { ChatActions } from './components/ChatActions.jsx'
import { MessageList } from './components/MessageList.jsx'
import { ChatInput } from './components/ChatInput.jsx'
import { useChatStore } from './chat.store.js'
import { useMatchmakingStore } from '../matchmaking/matchmaking.store.js'
import { COUNTRIES } from '../preferences/preferences.store.js'
import { countryCodeToFlag } from '../../lib/countryFlag.js'
import { ReportModal } from '../safety/components/ReportModal.jsx'
import { submitBlock } from '../safety/services/moderation.mock.js'

export function ChatPage() {
  const navigate = useNavigate()
  const matchStatus = useMatchmakingStore((s) => s.status)
  const partner = useMatchmakingStore((s) => s.partner)
  const matchmakingCancel = useMatchmakingStore((s) => s.cancel)
  const matchmakingBlock = useMatchmakingStore((s) => s.blockPartner)

  const chatStatus = useChatStore((s) => s.status)
  const messages = useChatStore((s) => s.messages)
  const partnerTyping = useChatStore((s) => s.partnerTyping)
  const sendMessage = useChatStore((s) => s.sendMessage)
  const notifyTyping = useChatStore((s) => s.notifyTyping)
  const notifyTypingStop = useChatStore((s) => s.notifyTypingStop)
  const chatStart = useChatStore((s) => s.start)
  const chatEnd = useChatStore((s) => s.end)
  const chatReset = useChatStore((s) => s.reset)

  const [reportOpen, setReportOpen] = useState(false)
  const [reportBanner, setReportBanner] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const startedRef = useRef(false)
  // Set right before Next/End/Block trigger their own cancel + navigate, so
  // the effect below doesn't race them with its own "partner left" redirect.
  const selfEndedRef = useRef(false)

  // Drives the actual conversation screen purely off matchmaking status —
  // there is no independent mock "connected" state anymore.
  useEffect(() => {
    if (matchStatus === 'matched' && !startedRef.current) {
      startedRef.current = true
      chatStart()
    }
    if (matchStatus === 'cancelled') {
      chatEnd()
      if (!selfEndedRef.current) navigate('/disconnected', { replace: true })
    }
    if (matchStatus === 'idle') {
      navigate('/', { replace: true })
    }
  }, [matchStatus, chatStart, chatEnd, navigate])

  useEffect(() => {
    return () => {
      chatReset()
    }
    // Leaving the chat screen (Next, End, Block, or an unrelated navigation)
    // always clears the previous conversation's messages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (matchStatus !== 'matched' && matchStatus !== 'cancelled') {
    return <Navigate to="/" replace />
  }

  const countryName = partner?.country ? COUNTRIES.find((c) => c.code === partner.country)?.name : null
  const stranger = partner
    ? { country: countryName || partner.country, flag: countryCodeToFlag(partner.country) }
    : null

  async function handleNext() {
    selfEndedRef.current = true
    chatReset()
    await matchmakingCancel()
    navigate('/searching')
  }

  async function handleDisconnect() {
    selfEndedRef.current = true
    chatReset()
    await matchmakingCancel()
    navigate('/disconnected')
  }

  async function handleBlock() {
    selfEndedRef.current = true
    setBlocked(true)
    chatReset()
    await matchmakingBlock()
    await submitBlock()
    navigate('/disconnected')
  }

  function handleReportSubmitted() {
    setReportOpen(false)
    setReportBanner(true)
  }

  const disabled = chatStatus !== 'connected'

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col sm:py-6 sm:px-6">
        <div className="flex-1 w-full max-w-3xl mx-auto bg-light-surface-container-lowest sm:border sm:border-light-surface-container-highest sm:rounded-lg flex flex-col justify-between">
          <ChatHeader stranger={stranger} status={disabled ? 'disconnected' : 'connected'} />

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

          {partnerTyping ? (
            <div className="px-4 sm:px-6 pb-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Stranger is typing…
              </span>
            </div>
          ) : null}

          <ChatInput
            onSend={sendMessage}
            onTyping={notifyTyping}
            onTypingStop={notifyTypingStop}
            disabled={disabled}
          />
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
