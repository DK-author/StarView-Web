// Содержание справки: дерево разделов и статьи на ru / be / en.
// Текст разложен по языковым модулям, чтобы правка одного языка не мешала
// остальным; здесь только сборка и выбор языка.
import { RU } from "./help.ru.js";
import { BE } from "./help.be.js";
import { EN } from "./help.en.js";

const HELP = { ru: RU, be: BE, en: EN };

export function helpFor(lang) {
  return HELP[lang] || HELP.ru;
}
