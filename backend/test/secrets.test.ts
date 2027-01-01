import { describe, expect, it } from 'vitest'

import { decryptSecret, encryptSecret, SecretDecodeError } from '@/lib/secrets'

// Made with the Java encryptSecret of the other apps, with SECRET_KEY=test-secret-key, SECRET_LENGTH=16, SECRET_ALGO1=AES
const FROM_JAVA = {
  'p@ssw0rd': 'yLwv4NbdsX1lm/acdWXpzA==',
  'héllo wörld': '9+BAr+ugLS5f4FmVagrSUA==',
}

describe('secrets, as the Java apps encrypt them', () => {
  it('encrypts to what Java encrypts to, and decrypts what Java encrypted', () => {
    for (const [plain, encrypted] of Object.entries(FROM_JAVA)) {
      expect(encryptSecret(plain)).toBe(encrypted)
      expect(decryptSecret(encrypted)).toBe(plain)
    }
  })

  it('refuses what it cannot decrypt', () => {
    expect(() => decryptSecret('not encrypted')).toThrow(SecretDecodeError)
    expect(() => decryptSecret(encryptSecret('x').slice(0, 10))).toThrow(SecretDecodeError)
  })
})
