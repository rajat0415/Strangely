import { LegalPageLayout } from './LegalPageLayout.jsx'

export function PrivacyPage() {
  return (
    <LegalPageLayout title="Privacy Policy">
      <p>
        Strangely is designed to avoid collecting permanent personal information. This page
        describes the intended data handling approach; parts of it (sessions, matchmaking, and
        moderation storage) are still being built and are not yet live in this version of the app.
      </p>
      <p>
        <strong className="text-light-on-surface">No accounts.</strong> There is no sign-up, email,
        password, or profile photo. Preferences you choose (gender and location filters) are kept
        only in your browser for the current visit.
      </p>
      <p>
        <strong className="text-light-on-surface">Conversations.</strong> The intent is that normal
        chat messages are never stored after a conversation ends. In this build, messages exist
        only in memory in your browser tab and disappear on refresh or navigation.
      </p>
      <p>
        <strong className="text-light-on-surface">Moderation reports.</strong> When reporting
        functionality is connected to a backend, a report will store only what is needed to review
        it — a short-lived session reference, a reason, optional details, and a timestamp — not a
        full conversation transcript.
      </p>
      <p>
        <strong className="text-light-on-surface">Location.</strong> A future version will infer a
        general country from your connection for matchmaking only, without exposing precise
        location or IP address to other participants.
      </p>
      <p>This document is a placeholder and requires review by qualified legal counsel.</p>
    </LegalPageLayout>
  )
}
