// Fonts a site may use. The first group is bundled with the app; the rest are system fonts.
export const FONTS = [
  { name: 'Roboto', kind: 'Clean sans-serif' },
  { name: 'Inter', kind: 'Clean sans-serif' },
  { name: 'Montserrat', kind: 'Geometric sans-serif' },
  { name: 'DM Sans', kind: 'Friendly sans-serif' },
  { name: 'Poppins', kind: 'Rounded sans-serif' },
  { name: 'Playfair Display', kind: 'Elegant serif' },
  { name: 'Lora', kind: 'Warm serif' },
  { name: 'Kalam', kind: 'Handwritten' },
  { name: 'Familjen Grotesk', kind: 'Characterful sans-serif' },
  { name: 'Wix Madefor Text', kind: 'Friendly sans-serif' },
  { name: 'Georgia', kind: 'System serif' },
  { name: 'Arial', kind: 'System sans-serif' },
  { name: 'Trebuchet MS', kind: 'System sans-serif' },
  { name: 'Verdana', kind: 'System sans-serif' },
  { name: 'Courier New', kind: 'System monospace' },
]
export const FONT_NAMES = FONTS.map((f) => f.name)

// The CSS font-family for a font name. Bundled variable fonts are registered as "<Name> Variable".
const VARIABLE = ['Roboto', 'Inter', 'Montserrat', 'DM Sans', 'Playfair Display', 'Lora', 'Familjen Grotesk', 'Wix Madefor Text']
const SERIF = ['Playfair Display', 'Lora', 'Georgia']
export function fontStack(name) {
  const first = VARIABLE.includes(name) ? `"${name} Variable", "${name}"` : `"${name}"`
  const generic = SERIF.includes(name) ? 'Georgia, serif' : name === 'Kalam' ? '"Segoe Print", cursive' : name === 'Courier New' ? 'monospace' : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  return `${first}, ${generic}`
}
