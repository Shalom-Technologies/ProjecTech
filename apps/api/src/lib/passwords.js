// Passwords that are far too easy to guess. The list is short on purpose: it catches the worst, and length does the rest.
const COMMON = new Set(`password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword 12345678 123456789 1234567890 12341234
11111111 00000000 87654321 123123123 1q2w3e4r 1q2w3e4r5t qwertyui qwerty123 qwertyuiop qwerty12 qazwsxedc asdfghjk asdfghjkl zxcvbnm1 abc12345
abcd1234 iloveyou iloveyou1 letmein1 welcome1 welcome123 admin123 administrator monkey123 dragon123 football1 baseball1 superman1 sunshine1 princess1
trustno1 changeme changeme1 whatever1 starwars1 master123 michael1 jordan23 shadow123 hello123 hellohello freedom1 mypassword mypassword1 nairobi123
kenya123 kenya2024 kenya2025 kenya2026 mombasa1 safaricom1 mpesa123 projectech`.split(/\s+/))

// Returns an error message, or '' when the password is acceptable.
export function weakPassword(password, email = '') {
  const p = password.toLowerCase()
  if (COMMON.has(p)) return 'That password is too easy to guess. Try a longer one, like a few words put together.'
  if (email && (p === email.toLowerCase() || p === email.split('@')[0].toLowerCase())) return 'Your password cannot be your email address.'
  if (/^(.)\1+$/.test(p)) return 'That password is too easy to guess. Try a longer one, like a few words put together.'
  return ''
}
