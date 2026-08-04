export type UrlMethod = 'component' | 'uri'

export interface SpecialCharacter {
  char: string
  name: string
  component: string
  uri: string
}

export function encodeUrl(text: string, method: UrlMethod): string {
  return method === 'component' ? encodeURIComponent(text) : encodeURI(text)
}

export function decodeUrl(text: string, method: UrlMethod): string {
  return method === 'component' ? decodeURIComponent(text) : decodeURI(text)
}

const CHARACTER_NAMES: [string, string][] = [
  [' ', 'space'],
  ['!', 'exclamation mark'],
  ['"', 'double quote'],
  ['#', 'hash'],
  ['$', 'dollar sign'],
  ['%', 'percent sign'],
  ['&', 'ampersand'],
  ["'", 'single quote'],
  ['(', 'left parenthesis'],
  [')', 'right parenthesis'],
  ['*', 'asterisk'],
  ['+', 'plus sign'],
  [',', 'comma'],
  ['/', 'slash'],
  [':', 'colon'],
  [';', 'semicolon'],
  ['=', 'equals sign'],
  ['?', 'question mark'],
  ['@', 'at sign'],
  ['[', 'left bracket'],
  [']', 'right bracket'],
]

export const URL_SPECIAL_CHARACTERS: SpecialCharacter[] = CHARACTER_NAMES.map(
  ([char, name]) => ({
    char,
    name,
    component: encodeUrl(char, 'component'),
    uri: encodeUrl(char, 'uri'),
  }),
)
