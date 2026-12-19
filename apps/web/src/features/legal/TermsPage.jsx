import { LegalPageLayout } from './LegalPageLayout.jsx'

export function TermsPage() {
  return (
    <LegalPageLayout title="Terms of Service">
      <p>
        Strangely connects you with a randomly selected stranger for a text conversation. There is
        no account creation, and no permanent profile is stored.
      </p>
      <p>
        <strong className="text-light-on-surface">Intended audience.</strong> Strangely is intended
        for people aged 18 and older. We do not currently verify age, and a self-declared age
        should not be treated as a verified one.
      </p>
      <p>
        <strong className="text-light-on-surface">Acceptable use.</strong> Harassment, hate speech,
        sexual content involving minors, impersonation, and sharing others&apos; personal
        information without consent are prohibited and may be reported.
      </p>
      <p>
        <strong className="text-light-on-surface">Reporting.</strong> You can report or block
        another participant at any time during a conversation. Reports are reviewed for moderation
        purposes.
      </p>
      <p>
        <strong className="text-light-on-surface">No warranty.</strong> Strangely is provided
        as-is, during active development, without any guarantee of availability, accuracy, or
        fitness for a particular purpose.
      </p>
      <p>This document is a placeholder and requires review by qualified legal counsel.</p>
    </LegalPageLayout>
  )
}
