// Stock marketing phrases that give AI-written copy away. Used to steer the AI away from them (the list goes into its
// instructions) and to find the few lines that still use them so only those lines are rewritten.
export const CLICHE_PATTERNS = [
  [/\belevate (your|the)\b/i, 'elevate your…'],
  [/\bunleash\b/i, 'unleash…'],
  [/\bunlock (the )?(power|potential|secrets?)\b/i, 'unlock the power/potential'],
  [/\btake (it|your \w+( \w+)?|things) to the next level\b/i, 'take it to the next level'],
  [/\bwelcome to (our|the|my)\b/i, 'welcome to our…'],
  [/\b(crafted|designed|built) with (care|passion|love)\b/i, 'crafted with care/passion'],
  [/\bpassionate (about|team|professionals)\b/i, 'passionate about / passionate team'],
  [/\b(tailored|customi[sz]ed) (solutions )?to (your|suit your|meet your)\b/i, 'tailored to your needs'],
  [/\bseamless(ly)?\b/i, 'seamless'],
  [/\b(cutting-edge|state-of-the-art|world-class|best-in-class|top-notch)\b/i, 'cutting-edge / state-of-the-art / world-class'],
  [/\bgame-?changer\b/i, 'game-changer'],
  [/\bone-stop[- ](shop|solution)\b/i, 'one-stop shop'],
  [/\bwhere [a-z]{3,20}( [a-z]{3,20})? meets [a-z]{3,20}\b/i, 'where X meets Y'],
  [/\byour trusted partner\b/i, 'your trusted partner'],
  [/\bexperience the difference\b/i, 'experience the difference'],
  [/\b(dedicated|committed) to (providing|delivering|excellence)\b/i, 'dedicated to providing'],
  [/\bcommitment to (excellence|quality)\b/i, 'commitment to excellence'],
  [/\bin today'?s (fast-paced|digital|modern) (world|age)\b/i, "in today's fast-paced world"],
  [/\b(delve|tapestry|testament to)\b/i, 'delve / tapestry / a testament to'],
  [/\bnestled in\b/i, 'nestled in'],
  [/\bjourney (to|towards|starts)\b/i, 'your journey starts'],
]

export const CLICHE_EXAMPLES = CLICHE_PATTERNS.map(([, label]) => `"${label}"`).join(', ')

export const hasCliche = (text) => typeof text === 'string' && CLICHE_PATTERNS.some(([re]) => re.test(text))

// The lines of copy on a site that use a stock phrase: [{ blockId, key, text }] (headings, paragraphs, card titles and texts).
export function findCliches(site, limit = 10) {
  const found = []
  for (const page of site.pages) for (const section of page.sections) for (const block of section.blocks) {
    const keys = block.type === 'card' ? ['title', 'text'] : ['heading', 'text'].includes(block.type) ? ['text'] : []
    for (const key of keys) {
      const text = block.props[key]
      if (hasCliche(text)) found.push({ blockId: block.id, key, text })
      if (found.length >= limit) return found
    }
  }
  return found
}

// Puts rewritten lines back. `lines` pair up with `targets` in order; a line that is empty, far longer, or still a cliché is dropped.
export function applyRewrites(site, targets, lines) {
  const byId = new Map()
  for (const page of site.pages) for (const section of page.sections) for (const block of section.blocks) byId.set(block.id, block)
  let changed = 0
  targets.forEach((t, i) => {
    const line = typeof lines[i] === 'string' ? lines[i].trim() : ''
    const block = byId.get(t.blockId)
    if (!block || !line || line.length > Math.max(60, t.text.length * 1.6) || hasCliche(line)) return
    block.props[t.key] = line
    changed++
  })
  return changed
}
