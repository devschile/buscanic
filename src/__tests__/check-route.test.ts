// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({ writes: [] as string[] }))

vi.mock('net', async () => {
  const { EventEmitter } = await import('node:events')
  return {
    createConnection: vi.fn((_opts: unknown, onConnect: () => void) => {
      const client = new EventEmitter() as InstanceType<typeof EventEmitter> & {
        write: (s: string) => void
      }
      client.write = (s) => {
        mocks.writes.push(s)
      }
      setTimeout(() => {
        onConnect()
        client.emit('data', Buffer.from('No entries found'))
        client.emit('end')
      }, 0)
      return client
    }),
  }
})

import { POST } from '@/app/api/check/route'

const post = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/check', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  )

describe('🌐 POST /api/check', () => {
  beforeEach(() => {
    mocks.writes.length = 0
  })

  describe('📏 Domain Length Limit', () => {
    it('[LENGTH] ✓ Queries whois for a domain longer than 16 chars', async () => {
      const res = await post({ domain: 'a'.repeat(30) })
      const data = await res.json()
      expect(res.status, 'Should respond 200').toBe(200)
      expect(data.results[0].invalid, 'Should not be flagged invalid').toBe(false)
      expect(mocks.writes, 'Should query whois once').toEqual([`${'a'.repeat(30)}.cl\r\n`])
    })

    it('[LENGTH] ✓ Queries whois for exactly 63 label characters, with or without .cl', async () => {
      const label = 'a'.repeat(63)
      const domain = label + '.cl'
      const res = await post({ domains: [label, domain] })
      const data = await res.json()
      expect(data.results.map((r: { invalid: boolean }) => r.invalid)).toEqual([false, false])
      expect(mocks.writes).toEqual([`${domain}\r\n`, `${domain}\r\n`])
    })

    it('[LENGTH] ✗ Flags 64 characters as invalid without querying whois', async () => {
      const label = 'a'.repeat(64)
      const res = await post({ domains: [label, label + '.cl'] })
      const data = await res.json()
      expect(data.results.map((r: { invalid: boolean }) => r.invalid)).toEqual([true, true])
      expect(mocks.writes).toEqual([])
    })

    it('[LENGTH] Enforces the ACE limit for IDN labels without truncation', async () => {
      const valid = 'ñ'.repeat(57) + '.cl'
      const invalid = 'ñ'.repeat(58) + '.cl'
      const res = await post({ domains: [valid, invalid] })
      const data = await res.json()
      expect(data.results.map((r: { invalid: boolean }) => r.invalid)).toEqual([false, true])
      expect(mocks.writes).toEqual([`${valid}\r\n`])
    })
  })

  describe('🛡️ Input Safety', () => {
    it('[SAFE] ✗ Rejects CRLF injection without querying whois', async () => {
      const res = await post({ domains: ['evil.cl\r\nsecond-query'] })
      const data = await res.json()
      expect(data.results[0].invalid, 'Should flag CRLF payload as invalid').toBe(true)
      expect(mocks.writes, 'Nothing must reach the whois socket').toEqual([])
    })

    it('[SAFE] ✗ Returns 400 when domains contains non-strings', async () => {
      const res = await post({ domains: [123, { a: 1 }] })
      expect(res.status, 'Should respond 400').toBe(400)
      expect(mocks.writes, 'Should not query whois').toEqual([])
    })

    it('[SAFE] ✗ Returns 400 when domain is not a string', async () => {
      const res = await post({ domain: 42 })
      expect(res.status, 'Should respond 400 (no domain provided)').toBe(400)
    })

    it('[SAFE] ✗ Returns 400 on malformed JSON', async () => {
      const res = await post('{not json')
      expect(res.status, 'Should respond 400').toBe(400)
    })

    it('[SAFE] ✗ Returns 400 for an empty domain', async () => {
      const res = await post({ domain: '' })
      expect(res.status, 'Should respond 400').toBe(400)
    })

    it('[SAFE] ✗ Returns 400 for more than 5 domains', async () => {
      const res = await post({ domain: 'a1,b1,c1,d1,e1,f1' })
      expect(res.status, 'Should respond 400').toBe(400)
      expect(mocks.writes, 'Should not query whois').toEqual([])
    })
  })

  describe('🏛️ TLD Validation', () => {
    it('[TLD] ✗ Keeps rejecting non-.cl domains', async () => {
      const res = await post({ domain: 'example.com' })
      const data = await res.json()
      expect(data.results[0].invalid, 'Should flag .com as invalid').toBe(true)
      expect(mocks.writes, 'Should not query whois').toEqual([])
    })
  })
})
