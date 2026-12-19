import { LegalPageLayout } from './LegalPageLayout.jsx'

export function GuidelinesPage() {
  return (
    <LegalPageLayout title="Community Guidelines">
      <p>
        Strangely connects you with a randomly selected stranger. These guidelines exist to keep
        that conversation safe for everyone.
      </p>
      <p>
        <strong className="text-light-on-surface">Be respectful.</strong> Harassment, hate speech,
        threats, and sexual content involving minors are never acceptable and will be reported.
      </p>
      <p>
        <strong className="text-light-on-surface">Protect your privacy.</strong> Never share your
        real name, address, phone number, or other identifying details with a stranger — and don&apos;t
        ask others for theirs.
      </p>
      <p>
        <strong className="text-light-on-surface">No impersonation or spam.</strong> Don&apos;t
        pretend to be someone else, and don&apos;t use Strangely to advertise or solicit.
      </p>
      <p>
        <strong className="text-light-on-surface">Report, don&apos;t retaliate.</strong> If a
        conversation feels wrong, use the report button and move on — you can start a new
        conversation at any time.
      </p>
      <p>This document is a placeholder and requires review by qualified legal counsel.</p>
    </LegalPageLayout>
  )
}
