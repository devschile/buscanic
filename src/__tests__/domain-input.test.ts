import { createElement } from 'react'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Home from '@/app/page'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Domain input', () => {
  it('sends the complete 63-character label with .cl and a second domain', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [], checkedAt: '' }),
    })
    vi.stubGlobal('fetch', fetcher)
    render(createElement(Home))
    const input = screen.getByRole('textbox')
    const value = 'a'.repeat(63) + '.cl,beerjs'
    fireEvent.change(input, { target: { value } })
    expect(input).toHaveValue(value)
    fireEvent.click(screen.getByRole('button', { name: '_aver' }))
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ domain: value })
  })

  it('keeps an oversized pasted name intact and does not query a truncated prefix', () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    render(createElement(Home))
    const input = screen.getByRole('textbox')
    const value = 'a'.repeat(64) + '.cl'
    fireEvent.change(input, { target: { value } })
    expect(input).toHaveValue(value)
    expect(screen.getByRole('alert')).toHaveTextContent('63')
    expect(screen.getByRole('button', { name: '_aver' })).toBeDisabled()
    expect(fetcher).not.toHaveBeenCalled()
  })
})
