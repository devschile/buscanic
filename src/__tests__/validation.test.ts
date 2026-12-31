import { describe, it, expect } from 'vitest'
import { MAX_DOMAIN_LENGTH, isValidDomainPart, validateDomains } from '@/lib/validation'

describe('🔍 Domain Validation Module', () => {
  describe('📋 Input Limits', () => {
    it('[LIMIT] ✓ Accepts exactly 5 domains', () => {
      const input = 'a,b,c,d,e'
      const result = validateDomains(input)
      expect(result, `Should accept 5 domains → [${input}]`).toEqual(['a', 'b', 'c', 'd', 'e'])
    })

    it('[LIMIT] ✗ Rejects more than 5 domains', () => {
      const input = 'a.cl,b.cl,c.cl,d.cl,e.cl,f.cl'
      const result = validateDomains(input)
      expect(result, `Should reject 6+ domains (limit is 5) → [${input}]`).toBeNull()
    })
  })

  describe('📏 Domain Length Limit', () => {
    it('[LENGTH] ✓ Exposes a 63 character label limit', () => {
      expect(MAX_DOMAIN_LENGTH, 'Limit should be 63 characters').toBe(63)
    })

    it('[LENGTH] ✓ Accepts a domain longer than the old 16 char limit', () => {
      const input = 'a'.repeat(17) + '.cl'
      const result = validateDomains(input)
      expect(result, `Should accept 20 chars (old limit was 16) → ${input}`).toEqual([input])
    })

    it('[LENGTH] ✓ Accepts 63-character labels with and without .cl', () => {
      const label = 'a'.repeat(63)
      expect(validateDomains(label)).toEqual([label])
      expect(validateDomains(label + '.cl')).toEqual([label + '.cl'])
    })

    it('[LENGTH] ✗ Rejects a label of 64 characters with or without .cl', () => {
      const label = 'a'.repeat(64)
      expect(validateDomains(label)).toBeNull()
      expect(validateDomains(label + '.cl')).toBeNull()
    })

    it('[LENGTH] ✗ Rejects the whole input when only one label is too long', () => {
      expect(validateDomains('devschile.cl,' + 'a'.repeat(64))).toBeNull()
    })

    it('[LENGTH] ✓ Applies the limit per domain, not to the whole input', () => {
      const input = Array.from({ length: 5 }, () => 'a'.repeat(63) + '.cl').join(',')
      expect(validateDomains(input)).toHaveLength(5)
    })

    it('[LENGTH] Counts encoded ACE characters for internationalized names', () => {
      expect(validateDomains('ñ'.repeat(57) + '.cl')).toEqual(['ñ'.repeat(57) + '.cl'])
      expect(validateDomains('ñ'.repeat(58) + '.cl')).toBeNull()
    })
  })

  describe('🛡️ Character Whitelist', () => {
    it('[SAFE] ✗ Rejects CRLF inside a domain', () => {
      const input = 'evil\r\nhack.cl'
      expect(validateDomains(input), 'Should reject CR/LF (whois injection)').toBeNull()
    })

    it('[SAFE] ✗ Rejects spaces inside a domain', () => {
      expect(validateDomains('dev schile.cl'), 'Should reject inner spaces').toBeNull()
    })

    it('[SAFE] ✗ Rejects symbols outside the whitelist', () => {
      expect(validateDomains('dev_schile.cl'), 'Should reject underscore').toBeNull()
      expect(validateDomains('dev/schile.cl'), 'Should reject slash').toBeNull()
      expect(validateDomains('dev;schile.cl'), 'Should reject semicolon').toBeNull()
    })

    it('[SAFE] ✓ isValidDomainPart mirrors the whitelist and length', () => {
      expect(isValidDomainPart('café-niño.cl'), 'Tildes, ñ and hyphen are valid').toBe(true)
      expect(isValidDomainPart(''), 'Empty string is not a valid part').toBe(false)
      expect(isValidDomainPart('a'.repeat(64)), '64-char label is not valid').toBe(false)
    })
  })

  describe('🏛️ TLD Validation', () => {
    it('[TLD] ✓ Accepts .cl domains', () => {
      const input = 'devschile.cl'
      const result = validateDomains(input)
      expect(result, `Should accept .cl TLD → ${input}`).toEqual(['devschile.cl'])
    })

    it('[TLD] ✓ Accepts domains without TLD', () => {
      const input = 'devschile'
      const result = validateDomains(input)
      expect(result, `Should accept domain without TLD → ${input}`).toEqual(['devschile'])
    })

    it('[TLD] ✗ Rejects .com domains', () => {
      const input = 'example.com'
      const result = validateDomains(input)
      expect(result, `Should reject .com TLD → ${input}`).toBeNull()
    })

    it('[TLD] ✗ Rejects mixed TLDs', () => {
      const input = 'a.cl,b.com'
      const result = validateDomains(input)
      expect(result, `Should reject when any domain has non-.cl TLD → [${input}]`).toBeNull()
    })
  })

  describe('📝 String Formatting', () => {
    it('[FORMAT] ✓ Trims whitespace', () => {
      const input = ' devschile.cl , beerjs '
      const result = validateDomains(input)
      expect(result, `Should trim spaces from input → [${input}]`).toEqual(['devschile.cl', 'beerjs'])
    })

    it('[FORMAT] ✓ Converts to lowercase', () => {
      const input = 'DevSchile.CL,BeerJS'
      const result = validateDomains(input)
      expect(result, `Should normalize case to lowercase → [${input}]`).toEqual(['devschile.cl', 'beerjs'])
    })

    it('[FORMAT] ✓ Handles mixed case and spaces', () => {
      const input = ' DevSchile.CL , BeerJS '
      const result = validateDomains(input)
      expect(result, `Should normalize completely → [${input}]`).toEqual(['devschile.cl', 'beerjs'])
    })
  })

  describe('🔗 Multiple Domains Parsing', () => {
    it('[PARSE] ✓ Parses comma-separated domains', () => {
      const input = 'devschile.cl,beerjs,hack.cl'
      const result = validateDomains(input)
      expect(result, `Should parse all domains → [${input}]`).toEqual(['devschile.cl', 'beerjs', 'hack.cl'])
    })

    it('[PARSE] ✓ Filters empty parts between commas', () => {
      const input = 'devschile.cl,,beerjs,'
      const result = validateDomains(input)
      expect(result, `Should filter empty parts → [${input}]`).toEqual(['devschile.cl', 'beerjs'])
    })

    it('[PARSE] ✓ Handles leading commas', () => {
      const input = ',domain1,domain2'
      const result = validateDomains(input)
      expect(result, `Should ignore leading comma → [${input}]`).toEqual(['domain1', 'domain2'])
    })

    it('[PARSE] ✓ Handles trailing commas', () => {
      const input = 'domain1,domain2,'
      const result = validateDomains(input)
      expect(result, `Should ignore trailing comma → [${input}]`).toEqual(['domain1', 'domain2'])
    })
  })

  describe('🚫 Empty/Invalid Input', () => {
    it('[EMPTY] ✗ Returns empty array for empty string', () => {
      const input = ''
      const result = validateDomains(input)
      expect(result, `Should return [] for empty input → "${input}"`).toEqual([])
    })

    it('[EMPTY] ✗ Returns empty array for only commas', () => {
      const input = ','
      const result = validateDomains(input)
      expect(result, `Should return [] for only commas → "${input}"`).toEqual([])
    })

    it('[EMPTY] ✗ Returns empty array for multiple commas', () => {
      const input = ',,,'
      const result = validateDomains(input)
      expect(result, `Should return [] for multiple commas → "${input}"`).toEqual([])
    })

    it('[EMPTY] ✗ Returns empty array for spaces and commas', () => {
      const input = ' , , '
      const result = validateDomains(input)
      expect(result, `Should return [] for spaces+commas → "${input}"`).toEqual([])
    })
  })

  describe('🔤 Special Characters Support', () => {
    it('[CHARS] ✓ Accepts domains with hyphens', () => {
      const input = 'dev-schile.cl'
      const result = validateDomains(input)
      expect(result, `Should accept hyphens → ${input}`).toEqual(['dev-schile.cl'])
    })

    it('[CHARS] ✓ Accepts domains with numbers', () => {
      const input = 'dev123.cl'
      const result = validateDomains(input)
      expect(result, `Should accept numbers → ${input}`).toEqual(['dev123.cl'])
    })

    it('[CHARS] ✓ Accepts domains starting with numbers', () => {
      const input = '123test'
      const result = validateDomains(input)
      expect(result, `Should accept leading numbers → ${input}`).toEqual(['123test'])
    })

    it('[CHARS] ✓ Accepts complex domains', () => {
      const input = 'test-123.cl'
      const result = validateDomains(input)
      expect(result, `Should accept hyphens+numbers → ${input}`).toEqual(['test-123.cl'])
    })

    it('[CHARS] ✓ Accepts domains with tildes (á, é, í, ó, ú)', () => {
      const input = 'café.cl'
      const result = validateDomains(input)
      expect(result, `Should accept tildes → ${input}`).toEqual(['café.cl'])
    })

    it('[CHARS] ✓ Accepts domains with ñ', () => {
      const input = 'niño.cl'
      const result = validateDomains(input)
      expect(result, `Should accept ñ → ${input}`).toEqual(['niño.cl'])
    })

    it('[CHARS] ✓ Accepts domains with uppercase tildes', () => {
      const input = 'CAFÉ.CL'
      const result = validateDomains(input)
      expect(result, `Should accept uppercase tildes → ${input}`).toEqual(['café.cl'])
    })

    it('[CHARS] ✓ Accepts multiple domains with tildes', () => {
      const input = 'café,niño,mañana.cl'
      const result = validateDomains(input)
      expect(result, `Should accept multiple domains with tildes → [${input}]`).toEqual(['café', 'niño', 'mañana.cl'])
    })
  })
})