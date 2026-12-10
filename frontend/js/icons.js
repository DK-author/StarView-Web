// Монолинейные иконки в стиле рейла инструментов: штрих 1.7, currentColor,
// скруглённые концы, сетка 24×24. Используются там, где кнопки создаются из JS.
export const ICONS = {
  trash:
    '<path d="M4.8 7.4h14.4"/>' +
    '<path d="M9.4 7.4V5.3a1.4 1.4 0 0 1 1.4-1.4h2.4a1.4 1.4 0 0 1 1.4 1.4v2.1"/>' +
    '<path d="M6.7 7.4l.75 11.1a1.8 1.8 0 0 0 1.8 1.7h5.5a1.8 1.8 0 0 0 1.8-1.7l.75-11.1"/>' +
    '<path d="M10.5 10.9v5.8M13.5 10.9v5.8"/>',
  star:
    '<path d="M12 4.1l2.42 4.9 5.4.79-3.91 3.81.92 5.38L12 16.44l-4.83 2.54.92-5.38-3.91-3.81 5.4-.79z"/>',
  starFilled:
    '<path d="M12 4.1l2.42 4.9 5.4.79-3.91 3.81.92 5.38L12 16.44l-4.83 2.54.92-5.38-3.91-3.81 5.4-.79z" fill="currentColor"/>',
  eye:
    '<path d="M2.8 12s3.8-6.1 9.2-6.1S21.2 12 21.2 12s-3.8 6.1-9.2 6.1S2.8 12 2.8 12z"/>' +
    '<circle cx="12" cy="12" r="2.9"/>',
  eyeOff:
    '<path d="M2.8 12s3.8-6.1 9.2-6.1S21.2 12 21.2 12s-3.8 6.1-9.2 6.1S2.8 12 2.8 12z"/>' +
    '<circle cx="12" cy="12" r="2.9"/>' +
    '<path d="M4.6 4.6l14.8 14.8"/>',
  check: '<path d="M5.2 12.9l4.4 4.3L18.8 7.4"/>',
  copy:
    '<rect x="8.6" y="8.6" width="10.8" height="10.8" rx="1.8"/>' +
    '<path d="M15.4 8.6V6.4a1.8 1.8 0 0 0-1.8-1.8H6.4a1.8 1.8 0 0 0-1.8 1.8v7.2a1.8 1.8 0 0 0 1.8 1.8h2.2"/>',
  close: '<path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/>',
};

export function icon(name) {
  const body = ICONS[name];
  if (!body) return "";
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"' +
    ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    body +
    "</svg>"
  );
}
