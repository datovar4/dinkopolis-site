// A gym's code: whether it's whole, what the list has for it, and what only it can open. The same as `GymCodes` in the game and `gyms.py`.
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', ROUNDS = 20000, utf = new TextEncoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
export function tidy(typed) { const plain = [...typed.toUpperCase()].filter(c => LETTERS.includes(c)).join(''); if (plain.length !== 12) return null; let sum = 0; for (let i = 0; i < 11; i++) sum += LETTERS.indexOf(plain[i]) * (2 * i + 1); return LETTERS[sum % 32] === plain[11] ? plain : null; }
async function stirred(code, salt) { const key = await crypto.subtle.importKey('raw', utf.encode(code), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf.encode(salt), iterations: ROUNDS }, key, 256)); }
async function mac(raw) { const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return async what => new Uint8Array(await crypto.subtle.sign('HMAC', key, what)); }
export const trace = async code => hex(await stirred(code, 'dinkopolis.gym.trace'));
/** The gym's name and city, which the list keeps locked until it opens. */
export async function unseal(text, code) {
  const sign = await mac(await stirred(code, 'dinkopolis.gym.name')), all = Uint8Array.from(atob(text), c => c.charCodeAt(0)), proof = all.slice(0, 16), words = all.slice(16), good = (await sign(new Uint8Array([1, ...words]))).slice(0, 16); if (good.some((b, i) => b !== proof[i])) return null;
  const out = new Uint8Array(words.length); for (let i = 0; i < words.length; i += 32) { const m = await sign(new Uint8Array([2, i / 32])); for (let k = 0; k < 32 && i + k < words.length; k++) out[i + k] = words[i + k] ^ m[k]; } const [name, city] = new TextDecoder().decode(out).split('\n'); return { name, city };
}
/** What opens this gym's desk on the website. Nobody can work the code out from it. */
export const pass = async code => hex(await stirred(code, 'dinkopolis.gym.desk'));
/** Locks the desk's own notes with the gym's code before they leave, and opens them again. Only somebody with the code can read them. */
export async function lock(code) {
  const key = await crypto.subtle.importKey('raw', await stirred(code, 'dinkopolis.gym.notes'), 'AES-GCM', false, ['encrypt', 'decrypt']), safe = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  return { shut: async text => { const iv = crypto.getRandomValues(new Uint8Array(12)), got = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf.encode(text))), all = new Uint8Array(12 + got.length); all.set(iv); all.set(got, 12); return safe(all); },
    open: async text => { const all = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, key, all.subarray(12))); } };
}
