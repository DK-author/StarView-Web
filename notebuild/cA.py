# TITLE PAGE
para('МИНИСТЕРСТВО ОБРАЗОВАНИЯ РЕСПУБЛИКИ БЕЛАРУСЬ', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=2)
para('Учреждение образования', align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
para('«Национальный детский технопарк»', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=12)
para('Образовательное направление', align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
para('«Информационные и компьютерные технологии»', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=2)
para('(полное название образовательного направления)', align=WD_ALIGN_PARAGRAPH.CENTER, italic=True, size=10, space_after=8)
para('«Интеллектуальная веб-разработка»', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=2)
para('(название учебной программы)', align=WD_ALIGN_PARAGRAPH.CENTER, italic=True, size=10, space_after=16)
para('Исследовательский проект', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=6)
para('«STARVIEW STUDIO — ВЕБ-ПЛАТФОРМА ВИЗУАЛИЗАЦИИ И ИНТЕЛЛЕКТУАЛЬНОГО АНАЛИЗА ДАННЫХ АТОМНО-СИЛОВОЙ МИКРОСКОПИИ»', align=WD_ALIGN_PARAGRAPH.CENTER, bold=True, space_after=16)
para('Исполнитель:', space_after=2)
para('Фамилия Имя,', space_after=2)
para('учащийся УО «Национальный детский технопарк»', space_after=10)
para('Руководители проекта:', space_after=2)
para('Андрейчук Ольга Николаевна,', space_after=0)
para('Середа Ирина Александровна,', space_after=0)
para('Сицко Владимир Александрович,', space_after=0)
para('преподаватели', space_after=16)
para('Минск, 2026', align=WD_ALIGN_PARAGRAPH.CENTER, space_after=0)

pagebreak()

heading('СОДЕРЖАНИЕ', 1)
toc_lines = [
 'ВВЕДЕНИЕ',
 'ГЛАВА 1. ПОСТАНОВКА ЗАДАЧИ',
 '  1.1. Описание предметной области',
 '  1.2. Обзор существующих аналогов',
 '  1.3. Функциональное назначение',
 'ГЛАВА 2. ПРОЕКТИРОВАНИЕ ЗАДАЧИ',
 '  2.1. Выбор и обоснование инструментов разработки',
 '  2.2. Описание ИИ-технологий и инструментов',
 'ГЛАВА 3. ПРОГРАММНАЯ РЕАЛИЗАЦИЯ',
 '  3.1. Реализация адаптивной веб-страницы',
 '  3.2. Описание разработанных классов и функций',
 '  3.3. Архитектура веб-платформы',
 'ГЛАВА 4. ТЕСТИРОВАНИЕ',
 'ГЛАВА 5. ПРИМЕНЕНИЕ',
 '  5.1. Назначение и условия применения',
 '  5.2. Руководство пользователя',
 'ЗАКЛЮЧЕНИЕ',
 'СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ',
 'ПРИЛОЖЕНИЯ',
 '  Приложение 1. Исходный код проекта',
 '  Приложение 2. Дополнительные материалы',
 '  Приложение 3. Фрагменты исходного кода',
 '  Приложение 4. Библиотека скриншотов',
]
for l in toc_lines:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(l); r.font.size = Pt(11); r.font.name='Times New Roman'

pagebreak()
