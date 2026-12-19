import { useState } from 'react'

import { Modal } from '../../../components/ui/Modal.jsx'
import { Button } from '../../../components/ui/Button.jsx'
import { submitReport } from '../services/moderation.mock.js'

const REASONS = [
  { value: 'inappropriate', label: 'Inappropriate behavior' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'spam', label: 'Spam' },
  { value: 'suspicious', label: 'Suspicious activity' },
  { value: 'other', label: 'Other' },
]

export function ReportModal({ open, onClose, onSubmitted }) {
  const [reason, setReason] = useState(REASONS[0].value)
  const [details, setDetails] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleClose() {
    if (submitting) return
    onClose()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    const result = await submitReport({ reason, details })
    setSubmitting(false)
    setDetails('')
    setReason(REASONS[0].value)
    onSubmitted?.(result)
  }

  return (
    <Modal open={open} onClose={handleClose} title="Report this stranger" labelledBy="report-modal-title">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2" disabled={submitting}>
          <legend className="font-label text-label-md text-light-on-surface mb-1">
            What happened?
          </legend>
          {REASONS.map((option) => (
            <label
              key={option.value}
              className="flex items-center gap-2.5 px-3 py-2 rounded border border-light-surface-container-highest hover:bg-light-surface-container-low cursor-pointer has-[:checked]:border-light-primary has-[:checked]:bg-light-secondary-container transition-colors duration-state-change"
            >
              <input
                type="radio"
                name="report-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
                className="accent-light-primary"
              />
              <span className="font-body text-body-md text-light-on-surface">{option.label}</span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="report-details" className="font-label text-label-md text-light-on-surface">
            Additional details (optional)
          </label>
          <textarea
            id="report-details"
            rows={3}
            maxLength={500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            disabled={submitting}
            placeholder="Anything that would help us understand what happened"
            className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change resize-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit report'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
