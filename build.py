# Собирает одну страницу index.html из файлов в src
import pathlib, re
from urllib.parse import quote
d = pathlib.Path(__file__).parent
r = lambda p: (d / 'src' / p).read_text(encoding='utf-8')
strip = lambda s: '\n'.join(l for l in s.split('\n') if not l.startswith("if (typeof module"))
core = '\n'.join(strip(r(f'{f}.js')) for f in ['model', 'brain', 'scenario', 'game', 'league', 'call', 'review', 'jobs'] if (d / 'src' / f'{f}.js').exists())
core = re.sub(r"typeof (\w+) !== 'undefined' \? \1 : require\('[^']*'\)\.\1", r'\1', core)
ui = '{\n' + ''.join(p.read_text(encoding='utf-8') for p in sorted((d / 'src/ui').glob('*.js'))) + '}\n'
search = 'Экономическая стратегия против ботов по модели МЭКОМ, она же MESE, Management and Economic Simulation Exercise. Игрок управляет фирмой: каждый период задаёт цену, выпуск, маркетинг, инвестиции и НИОКР, читает отчёты и соревнуется с семью соперниками за рейтинг РИФ. Объёмный макет рынка: восемь фабрик вокруг площади, вечер и утро, ящики на лентах. Бизнес-симулятор, деловая игра.'
title, about, site = 'МЭКОМ против ботов', 'Экономическая игра в браузере. Вы и семь ботов управляете одинаковыми фирмами, побеждает самый высокий РИФ. Неофициальный тренажёр по модели MESE.', 'https://aksenovyuri2.github.io/mekom/'
# Иконка: красный цех с шедовой крышей на сумерках, лежит прямо в странице
icon = 'data:image/svg+xml,' + quote('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#16212c"/><path d="M10 50V26l15-9v9l15-9v9l14-9v33z" fill="#ee4a2d"/><path d="M16 36h8v7h-8zm14 0h8v7h-8zm14 0h6v7h-6z" fill="#ffc47c"/></svg>', safe="/:=' ")
html = f'''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>{title}</title>
<meta name="description" content="{about}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{about}">
<meta property="og:url" content="{site}">
<meta property="og:image" content="{site}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="claude:search" content="{search}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#16212c">
<link rel="icon" href="{icon}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Science+Gothic:wdth,wght@50..200,100..900&display=swap">
<style>
{r('ui.css')}{r('ui-more.css')}</style>
</head>
<body>
{r('body.html')}
<script id="core">
{core}
</script>
<script>
{ui}</script>
</body>
</html>
'''
(d / 'index.html').write_text(html, encoding='utf-8')
print(len(html), 'символов;', len(search), 'в описании')
