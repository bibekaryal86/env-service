import { createCipheriv, createDecipheriv } from 'node:crypto'

import { env } from '@/config/env'
import { AppError } from '@/errors'

/**
 * AES as the Java apps do it, so that what is encrypted here they can decrypt, and the other way round:
 * - the key is the UTF-8 bytes of SECRET_KEY, cut or padded with zeros to SECRET_LENGTH bytes (Arrays.copyOf)
 * - Cipher.getInstance("AES") is AES/ECB/PKCS5Padding, which is aes-<bits>-ecb with Node's default padding
 * - the encrypted bytes are sent as Base64
 */
const cipherName = () => `aes-${env.secret.length * 8}-ecb`

const secretKey = (): Buffer => {
  const key = Buffer.alloc(env.secret.length)
  Buffer.from(env.secret.key, 'utf8').copy(key)
  return key
}

export class SecretDecodeError extends AppError {
  constructor(message = 'Secret could not be decoded') {
    super(500, 'SECRET_NOT_DECODED', message)
  }
}

export const encryptSecret = (data: string): string => {
  const cipher = createCipheriv(cipherName(), secretKey(), null)
  return Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]).toString('base64')
}

export const decryptSecret = (encryptedData: string): string => {
  try {
    const decipher = createDecipheriv(cipherName(), secretKey(), null)
    return Buffer.concat([decipher.update(Buffer.from(encryptedData, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    throw new SecretDecodeError()
  }
}
