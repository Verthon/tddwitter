/**
 * Password validation configuration
 *
 * @property {number} min - Minimum length of a new password; login does not check it
 *   - NIST SP 800-63B asks for at least 15 characters when the password is the only factor
 *   - See: https://pages.nist.gov/800-63-4/sp800-63b.html
 *   - See: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
 *
 * @property {number} max - Maximum password length (JS string length)
 *   - NIST SP 800-63B and the OWASP Auth Cheat Sheet ask verifiers to allow at least 64 characters; 128 leaves room for passphrases
 *   - Argon2id's cost is set by memory and passes, not input length (RFC 9106 §3.2), so the cap bounds request size, not hashing time
 *   - 128 UTF-16 units are at most 384 bytes of UTF-8
 */
export const passwordValidationConfig = {
  min: 15,
  max: 128,
} as const;
