import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Flag } from 'lucide-react'

import { Button } from '../../components/ui/Button.jsx'
import { ChatHeader } from './components/ChatHeader.jsx'
import { ChatActions } from './components/ChatActions.jsx'
import { MessageList } from './components/MessageList.jsx'
import { ChatInput } from './components/ChatInput.jsx'
import { SessionBar } from './components/SessionBar.jsx'
import { useChatStore } from './chat.store.js'
import { useMatchmakingStore } from '../matchmaking/matchmaking.store.js'
import { COUNTRIES } from '../preferences/preferences.store.js'
import { countryCodeToFlag } from '../../lib/countryFlag.js'
import { submitReport } from '../safety/services/moderation.mock.js'

export function ChatPage() {
  const navigate = useNavigate()
  const matchStatus = useMatchmakingStore((s) => s.status)
  const partner = useMatchmakingStore((s) => s.partner)
  const roomCreatedAt = useMatchmakingStore((s) => s.roomCreatedAt)
  const matchmakingCancel = useMatchmakingStore((s) => s.cancel)

  const chatStatus = useChatStore((s) => s.status)
  const messages = useChatStore((s) => s.messages)
  const partnerTyping = useChatStore((s) => s.partnerTyping)
  const sendMessage = useChatStore((s) => s.sendMessage)
  const notifyTyping = useChatStore((s) => s.notifyTyping)
  const notifyTypingStop = useChatStore((s) => s.notifyTypingStop)
  const chatStart = useChatStore((s) => s.start)
  const chatEnd = useChatStore((s) => s.end)
  const chatReset = useChatStore((s) => s.reset)

  const [reportStep, setReportStep] = useState('idle') // 'idle' | 'confirm' | 'submitted'
  const startedRef = useRef(false)
  // Set right before Next/End trigger their own cancel + navigate, so the
  // effect below doesn't race them with its own "partner left" redirect.
  const selfEndedRef = useRef(false)

  const partnerCountryName = partner?.country
    ? COUNTRIES.find((c) => c.code === partner.country)?.name || partner.country
    : null

  // Drives the actual conversation screen purely off matchmaking status —
  // there is no independent mock "connected" state anymore.
  useEffect(() => {
    if (matchStatus === 'matched' && !startedRef.current) {
      startedRef.current = true
      chatStart(partnerCountryName)
    }
    if (matchStatus === 'cancelled') {
      chatEnd()
      if (!selfEndedRef.current) navigate('/disconnected', { replace: true })
    }
    if (matchStatus === 'idle') {
      navigate('/', { replace: true })
    }
  }, [matchStatus, partnerCountryName, chatStart, chatEnd, navigate])

  useEffect(() => {
    return () => {
      chatReset()
    }
    // Leaving the chat screen (Next, End, or an unrelated navigation) always
    // clears the previous conversation's messages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (matchStatus !== 'matched' && matchStatus !== 'cancelled') {
    return <Navigate to="/" replace />
  }

  const stranger = partner
    ? { country: partnerCountryName || partner.country, flag: countryCodeToFlag(partner.country) }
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

  function handleReportToggle() {
    setReportStep((step) => (step === 'confirm' ? 'idle' : 'confirm'))
  }

  function handleReportCancel() {
    setReportStep('idle')
  }

  async function handleReportConfirm() {
    await submitReport({ reason: 'other', details: '' })
    setReportStep('submitted')
  }

  const disabled = chatStatus !== 'connected'
  // 'loading' (briefly fetching recovered history) still means the room and
  // partner are there — only 'ended' should read as actually disconnected.
  const headerStatus = chatStatus === 'ended' ? 'disconnected' : 'connected'

  return (
    <div className="min-h-screen flex flex-col">
      <SessionBar roomCreatedAt={roomCreatedAt} />

      <main className="flex-1 flex flex-col sm:py-6 sm:px-6">
        <div className="flex-1 w-full max-w-3xl mx-auto bg-light-surface-container-lowest sm:border sm:border-light-surface-container-highest sm:rounded-lg flex flex-col justify-between">
          <ChatHeader stranger={stranger} status={headerStatus} />

          <div className="px-4 sm:px-6 border-b border-light-surface-container-high flex items-center justify-end py-2">
            <ChatActions
              onNext={handleNext}
              onDisconnect={handleDisconnect}
              onReport={handleReportToggle}
              disabled={disabled}
            />
          </div>

          {reportStep === 'confirm' ? (
            <div className="px-4 sm:px-6 py-3 bg-light-error-container border-b border-light-surface-container-high flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-light-on-error-container">
                <Flag size={18} aria-hidden="true" />
                <span className="font-body text-body-sm">Report this conversation and disconnect?</span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={handleReportCancel}>
                  Cancel
                </Button>
                <Button size="sm" variant="danger" onClick={handleReportConfirm}>
                  Report &amp; leave
                </Button>
              </div>
            </div>
          ) : null}

          {reportStep === 'submitted' ? (
            <div className="px-4 sm:px-6 py-3 bg-light-error-container border-b border-light-surface-container-high flex items-center justify-center">
              <span className="font-body text-body-sm text-light-on-error-container">
                Report submitted. Thanks for helping keep Strangely safe.
              </span>
            </div>
          ) : null}

          <MessageList messages={messages} loading={chatStatus === 'loading'} />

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
    </div>
  )
}
