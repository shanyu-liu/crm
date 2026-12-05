/** Decode a single hexadecimal icon-font entity without interpreting HTML. */
export function decodeIconEntity(value: string): string {
  const match = value.match(/^&#x([\da-f]{1,6});$/i)
  if (!match) return ''

  const codePoint = Number.parseInt(match[1], 16)
  return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : ''
}
