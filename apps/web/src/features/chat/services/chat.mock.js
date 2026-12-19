/**
 * MOCK chat adapter — Phase 2 only.
 *
 * Simulates the stranger's side of a conversation with canned replies on a
 * randomized delay, standing in for the future `chat:send` / `chat:message`
 * Socket.IO events. Replace in Phase 5; keep `simulateIncomingReply`'s
 * signature so `chat.store.js` does not need to change.
 */

const CANNED_REPLIES = [
  "Haha, fair point.",
  "Where are you chatting from?",
  "That's interesting, tell me more.",
  "I wasn't expecting that answer.",
  "Same here, honestly.",
  "What do you usually do for fun?",
  "No way, really?",
  "I've never thought about it that way.",
]

/**
 * Schedules a single simulated reply. Returns a cancel function so callers
 * can abort the timer (e.g. if the user hits Next/Disconnect first).
 */
export function simulateIncomingReply(onReply) {
  const delay = 1200 + Math.random() * 1800
  const timeoutId = setTimeout(() => {
    const text = CANNED_REPLIES[Math.floor(Math.random() * CANNED_REPLIES.length)]
    onReply(text)
  }, delay)

  return () => clearTimeout(timeoutId)
}
