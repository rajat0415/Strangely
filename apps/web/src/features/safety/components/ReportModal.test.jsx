import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ReportModal } from './ReportModal.jsx'

describe('ReportModal', () => {
  it('does not render when closed', () => {
    render(<ReportModal open={false} onClose={vi.fn()} onSubmitted={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('submits the selected reason and notifies the caller', async () => {
    const user = userEvent.setup()
    const onSubmitted = vi.fn()
    render(<ReportModal open onClose={vi.fn()} onSubmitted={onSubmitted} />)

    await user.click(screen.getByLabelText('Harassment'))
    await user.click(screen.getByRole('button', { name: /submit report/i }))

    await waitFor(() => expect(onSubmitted).toHaveBeenCalledTimes(1))
    expect(onSubmitted.mock.calls[0][0]).toMatchObject({ success: true, reason: 'harassment' })
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<ReportModal open onClose={onClose} onSubmitted={vi.fn()} />)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
