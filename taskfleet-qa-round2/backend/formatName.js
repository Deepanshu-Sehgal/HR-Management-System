export function formatName(first, last) {
  return [first, last].filter(Boolean).map(value => value.trim()).join(' ');
}
