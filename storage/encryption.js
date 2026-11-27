/**
 * encryption.js
 * Sensitive field encryption using the Web Crypto API.
 *
 * A user-controlled passphrase is held in memory for the session.
 * AES-GCM with PBKDF2-derived key. Output: base64 "salt:iv:ciphertext".
 * The passphrase itself is never stored.
 */

const TTD = window.TTD || (window.TTD = {});

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

async function deriveKey(passphrase, salt) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    ENCODER.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

function base64Encode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Decode(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Encrypt a plaintext string with a passphrase.
 * @returns {Promise<string>} base64 "salt:iv:ciphertext"
 */
async function encrypt(plaintext, passphrase) {
  if (plaintext === null || plaintext === undefined) return plaintext;
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    ENCODER.encode(String(plaintext))
  );
  return `${base64Encode(salt)}:${base64Encode(iv)}:${base64Encode(new Uint8Array(ciphertext))}`;
}

/**
 * Decrypt a ciphertext string with a passphrase.
 * @returns {Promise<string>} plaintext
 */
async function decrypt(ciphertextB64, passphrase) {
  if (!ciphertextB64 || typeof ciphertextB64 !== 'string') return ciphertextB64;
  const parts = ciphertextB64.split(':');
  if (parts.length !== 3) return ciphertextB64; // not encrypted
  try {
    const salt = base64Decode(parts[0]);
    const iv = base64Decode(parts[1]);
    const ciphertext = base64Decode(parts[2]);
    const key = await deriveKey(passphrase, salt);
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return DECODER.decode(plaintext);
  } catch (e) {
    return '[decrypt-error]';
  }
}

function isEncrypted(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  return value.split(':').length === 3;
}

TTD.encryption = { encrypt, decrypt, isEncrypted };
