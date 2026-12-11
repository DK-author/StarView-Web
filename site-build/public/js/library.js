/*
 * Вспомогательные элементы библиотеки файлов.
 *
 * `LibraryDialog` удалён: в активном UI (account.js) папки выводятся из поля
 * `folder` файлов, отдельный эндпоинт /api/folders не нужен. Здесь остаётся
 * только общая иконка папки, которую использует account.js.
 */

// Папка в стиле рейла: тонкий монолинейный контур и латунная звезда.
export function folderGlyph(className = "folder-glyph") {
  return (
    `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor"` +
    ' stroke-width="1.25" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M2.9 7.6c0-.9.7-1.6 1.6-1.6h4.3l1.7 2h9c.9 0 1.6.7 1.6 1.6v8.5c0 .9-.7 1.6-1.6 1.6H4.5c-.9 0-1.6-.7-1.6-1.6z"/>' +
    '<path d="M3.1 10.6h17.8" opacity="0.5"/>' +
    '<path d="M19.2 1.4c.22 1.42.22 1.42 1.65 1.65-1.42.22-1.42.22-1.65 1.65-.22-1.42-.22-1.42-1.65-1.65 1.42-.22 1.42-.22 1.65-1.65z" fill="#e7bb70" stroke="none"/>' +
    "</svg>"
  );
}
