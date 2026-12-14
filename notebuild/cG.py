# CONCLUSION
heading('ЗАКЛЮЧЕНИЕ', 1)
para('В ходе работы создана веб-платформа StarView Studio для просмотра, обработки и интеллектуального анализа данных атомно-силовой микроскопии. Цель достигнута: скан .spm открывается в браузере, строится интерактивный 3D-рельеф, работают 2D-карта, профили, обработка и параметры шероховатости, а ИИ-анализ находит клетки и объясняет решение.')
para('Новизна решения подтверждается сравнением с аналогами: ни один из рассмотренных продуктов не объединяет веб-доступ, объяснимую нейросетевую сегментацию, сохранение пометок внутрь .spm и коллективную работу в одном интерфейсе. Дообучение модели на учебном каталоге AFMcatalog повышает устойчивость разбора на конкретных учебных сканах.')
para('Практическая значимость: продукт используют на занятиях, он работает на компьютере, планшете и телефоне, поддерживает три языка и не требует установки на компьютер учащегося. По итогам тестирования исправлены переполнение окон на телефоне, обрезка превью клеток и раскладка окна ИИ-анализа; для экранов 390, 768 и 1440 пикселей подтверждено отсутствие горизонтального переполнения.')
para('Задачи выполнены: изучена предметная область, сформулированы требования, обоснованы инструменты, реализованы визуализация, обработка, ИИ-анализ, аккаунты, публикации и коллекции, выполнены локализация на три языка и адаптивность, проведено тестирование.')
para('Проект развивается и имеет потенциал. Планируются расширение набора морфологических признаков клеток, дообучение модели на размеченных AFM-сканах, поддержка новых форматов сканов, углубление перевода серверных отчётов, а также расширение каталога и коллаборативных функций. Это делает StarView Studio платформой, которая растёт вместе с потребностями лаборатории и учебного процесса, а не разовым инструментом.')

pagebreak()

# SOURCES
heading('СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', 1)
sources = [
 '1. Binnig G., Quate C. F., Gerber C. Atomic Force Microscope // Physical Review Letters. 1986. Vol. 56, No. 9. P. 930–933.',
 '2. ISO 4287:1997. Geometrical product specifications (GPS) — Surface texture: Profile method — Terms, definitions and surface texture parameters. Geneva: ISO, 1997.',
 '3. ISO 25178-2:2021. Geometrical product specifications (GPS) — Surface texture: Areal — Part 2: Terms, definitions and surface texture parameters. Geneva: ISO, 2021.',
 '4. Stringer C., Wang T., Michaelos M., Pachitariu M. Cellpose: a generalist algorithm for cellular segmentation // Nature Methods. 2021. Vol. 18. P. 100–106.',
 '5. Bruker. NanoScope Analysis Software User Guide. Billerica: Bruker Nano Surfaces, 2020.',
 '6. Gwyddion. Free SPM data analysis software: user guide [Электронный ресурс]. URL: http://gwyddion.net (дата обращения: 10.12.2026).',
 '7. scikit-image: Image processing in Python [Электронный ресурс]. URL: https://scikit-image.org (дата обращения: 10.12.2026).',
 '8. FastAPI documentation [Электронный ресурс]. URL: https://fastapi.tiangolo.com (дата обращения: 10.12.2026).',
 '9. Three.js documentation [Электронный ресурс]. URL: https://threejs.org/docs (дата обращения: 10.12.2026).',
 '10. MDN Web Docs: CSS Grid Layout, Flexbox, Media Queries [Электронный ресурс]. URL: https://developer.mozilla.org (дата обращения: 10.12.2026).',
 '11. Web Content Accessibility Guidelines (WCAG) 2.1 [Электронный ресурс]. URL: https://www.w3.org/TR/WCAG21 (дата обращения: 10.12.2026).',
 '12. web.dev. Responsive web design basics [Электронный ресурс]. URL: https://web.dev/responsive-web-design-basics (дата обращения: 10.12.2026).',
 '13. SQLite documentation [Электронный ресурс]. URL: https://www.sqlite.org/docs.html (дата обращения: 10.12.2026).',
 '14. ORCID: Open Researcher and Contributor ID [Электронный ресурс]. URL: https://orcid.org (дата обращения: 10.12.2026).',
 '15. Высшая аттестационная комиссия Республики Беларусь. Требования к оформлению библиографического описания [Электронный ресурс]. URL: https://vak.gov.by/',
]
for s in sources:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.left_indent = Cm(0.8)
    p.paragraph_format.first_line_indent = Cm(-0.8)
    r = p.add_run(s); r.font.size = Pt(11); r.font.name='Times New Roman'

pagebreak()

# APPENDICES
heading('ПРИЛОЖЕНИЯ', 1)
