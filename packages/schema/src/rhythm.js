import { chooseVariants } from './style.js'

// A code check that runs on a finished page, with no AI involved. AI pages tend to repeat themselves: the same
// centred column of text, a card grid in every other section, identical spacing all the way down. This looks for that
// and breaks it up by giving some sections a different layout, spacing or alignment. It only ever changes layout props,
// never words, and never a layout the AI or the owner chose on purpose (those stay as they are).

const pick = (list, rng) => list[Math.floor(rng() * list.length)]
const SKIP = new Set(['navbar', 'footer', 'hero'])
const countOf = (s, type) => s.blocks.filter((b) => b.type === type).length
const isCards = (s) => countOf(s, 'card') >= 3
const hasMedia = (s) => s.blocks.some((b) => ['image', 'video'].includes(b.type))
const COLUMN_END = new Set(['card', 'quote', 'button', 'stats', 'rows', 'list', 'form', 'pricing'])

// What a section is, for comparing neighbours: its kind of content and how it is laid out.
export function sectionShape(s) {
  const kind = isCards(s) ? 'cards' : hasMedia(s) ? 'media' : s.blocks.some((b) => ['rows', 'pricing', 'faq', 'list'].includes(b.type)) ? 'list' : 'text'
  return `${kind}|${s.props.layout || 'stack'}|${s.props.columns || 1}|${s.props.variant || ''}`
}

// Layouts that suit what is in a section.
export function layoutOptions(s) {
  if (SKIP.has(s.type) || s.blocks.length < 2) return ['stack']
  if (isCards(s)) return ['stack', 'rail']
  const last = s.blocks[s.blocks.length - 1]
  if (hasMedia(s) && ['image', 'video'].includes(last.type)) return ['split', 'splitReverse', 'stack']
  if (s.blocks[0].type !== 'heading' && !(s.blocks[0].type === 'text' && s.blocks[0].props.style === 'kicker')) return ['stack', 'indent']
  const options = ['stack', 'rail', 'sticky', 'indent']
  if (COLUMN_END.has(last.type)) options.push('asym')
  return options
}

const withProps = (s, patch) => ({ ...s, props: { ...s.props, ...patch } })

// Gives a section in the default stacked layout a different one, avoiding what its neighbours use.
function relayout(s, avoid, rng) {
  const options = layoutOptions(s).filter((l) => l !== 'stack' && !avoid.includes(l))
  if (!options.length) return s
  const layout = pick(options, rng)
  const patch = { layout }
  if (isCards(s)) { patch.columns = countOf(s, 'card') >= 4 ? 2 : 1; patch.variant = '' }
  return withProps(s, patch)
}

export function harmonise(input, rng = Math.random) {
  let sections = input.map((s) => s)
  const n = sections.length
  if (n < 3) return sections
  const free = (s) => !SKIP.has(s.type) && (s.props.layout || 'stack') === 'stack'

  // 1. Card budget: no more than about 30% of the page is rows of cards.
  const budget = Math.max(1, Math.floor(n * 0.3))
  let cardCount = 0
  sections = sections.map((s, i) => {
    if (!isCards(s)) return s
    cardCount++
    if (cardCount <= budget || !free(s)) return s
    return relayout(s, [sections[i - 1]?.props.layout, sections[i + 1]?.props.layout], rng)
  })

  // 2. Neighbours never share a shape: the second one gets a different layout.
  for (let i = 1; i < sections.length; i++) {
    if (sectionShape(sections[i]) === sectionShape(sections[i - 1]) && free(sections[i])) {
      sections[i] = relayout(sections[i], [sections[i - 1].props.layout, sections[i + 1]?.props.layout], rng)
    }
  }

  // 3. A page that is mostly stacked text gets some variety too: at least a third of the free text sections change.
  const stackedText = sections.map((s, i) => i).filter((i) => free(sections[i]) && !isCards(sections[i]) && layoutOptions(sections[i]).length > 1)
  const stacked = sections.filter((s) => !SKIP.has(s.type) && (s.props.layout || 'stack') === 'stack').length
  const nonSkip = sections.filter((s) => !SKIP.has(s.type)).length
  if (nonSkip >= 3 && stacked / nonSkip > 0.67) {
    let want = Math.ceil((stacked - nonSkip * 0.67))
    for (const i of stackedText) {
      if (want <= 0) break
      if (i % 2 === 0) continue
      const after = relayout(sections[i], [sections[i - 1]?.props.layout, sections[i + 1]?.props.layout], rng)
      if (after !== sections[i]) { sections[i] = after; want-- }
    }
  }

  // 4. Spacing rhythm: if most sections have the same padding, some get tighter and some roomier.
  const pads = sections.filter((s) => !SKIP.has(s.type)).map((s) => s.props.paddingY)
  const common = ['s', 'm', 'l', 'xl'].map((p) => [p, pads.filter((x) => x === p).length]).sort((a, b) => b[1] - a[1])[0]
  if (pads.length >= 4 && common[1] / pads.length > 0.6) {
    let k = 0
    sections = sections.map((s) => {
      if (SKIP.has(s.type) || s.props.paddingY !== common[0] || s.props.backgroundImage) return s
      k++
      if (k % 3 === 2) return withProps(s, { paddingY: s.blocks.length <= 2 ? 'xl' : 'm' })
      if (k % 3 === 0 && s.blocks.length <= 3) return withProps(s, { paddingY: 'm' })
      return s
    })
  }

  // 5. Alignment: if nearly everything is centred, text sections after the first go back to the left.
  const aligned = sections.filter((s) => !SKIP.has(s.type))
  if (aligned.length >= 4 && aligned.filter((s) => s.props.align === 'center').length / aligned.length > 0.7) {
    let k = 0
    sections = sections.map((s) => {
      if (SKIP.has(s.type) || s.props.align !== 'center' || isCards(s) || s.type === 'cta') return s
      k++
      return k % 2 === 0 ? withProps(s, { align: 'left' }) : s
    })
  }
  return sections
}

// The "Remix layout" button: layouts, spacing and card arrangements are picked again, the words stay as they are.
export function remixLayouts(input, rng = Math.random) {
  let sections = input.map((s) => {
    if (SKIP.has(s.type)) return s
    const options = layoutOptions(s)
    const layout = pick(options, rng)
    const patch = { layout, variant: '' }
    if (isCards(s)) patch.columns = layout === 'rail' ? (countOf(s, 'card') >= 4 ? 2 : 1) : Math.min(4, Math.max(2, countOf(s, 'card')))
    if (layout === 'stack' && !isCards(s)) patch.columns = 1
    patch.paddingY = pick(['m', 'l', 'l', 'xl'], rng)
    return withProps(s, patch)
  })
  sections = chooseVariants(sections, rng)
  return harmonise(sections, rng)
}
