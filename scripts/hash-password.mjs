#!/usr/bin/env node
/**
 * Genera un hash seguro `scrypt` para configurar SOULMAR_AUTH_HASH_RICH
 * o SOULMAR_AUTH_HASH_MARIANA en Vercel / .env.local.
 *
 * Uso:
 *   node scripts/hash-password.mjs
 */
import crypto from 'node:crypto';
import readline from 'node:readline';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Escribe la contraseña (mínimo 12 caracteres): ', (password) => {
  rl.close();
  const clean = password.trim();
  if (clean.length < 12) {
    console.error('Error: la contraseña debe tener al menos 12 caracteres.');
    process.exit(1);
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(clean, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  const encoded = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
  console.log('\nHash scrypt generado (copia este valor en SOULMAR_AUTH_HASH_RICH o SOULMAR_AUTH_HASH_MARIANA):\n');
  console.log(encoded);
  console.log('');
});
