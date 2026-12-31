# Собирает одну страницу index.html из файлов в src
import pathlib, re
from urllib.parse import quote
d = pathlib.Path(__file__).parent
r = lambda p: (d / 'src' / p).read_text(encoding='utf-8')
strip = lambda s: '\n'.join(l for l in s.split('\n') if not l.startswith("if (typeof module"))
core = '\n'.join(strip(r(f'{f}.js')) for f in ['model', 'brain', 'scenario', 'game', 'league', 'call', 'review', 'jobs'] if (d / 'src' / f'{f}.js').exists())
core = re.sub(r"typeof (\w+) !== 'undefined' \? \1 : require\('[^']*'\)\.\1", r'\1', core)
ui = '{\n' + ''.join(p.read_text(encoding='utf-8') for p in sorted((d / 'src/ui').glob('*.js'))) + '}\n'
search = 'Экономическая стратегия против ботов по модели МЭКОМ, она же MESE, Management and Economic Simulation Exercise. Игрок управляет фирмой: каждый период задаёт цену, выпуск, маркетинг, инвестиции и НИОКР, читает отчёты и соревнуется с семью соперниками за рейтинг РИФ. Жёлтый корпус измерительного прибора, шкалы с красной чертой, стрелочный индикатор. Бизнес-симулятор, деловая игра.'
title, about, site = 'МЭКОМ против ботов', 'Экономическая игра в браузере. Вы и семь ботов управляете одинаковыми фирмами, побеждает самый высокий РИФ. Неофициальный тренажёр по модели MESE.', 'https://aksenovyuri2.github.io/mekom/'
# Иконка: шкала со стрелкой на жёлтом, лежит прямо в странице
icon = 'data:image/svg+xml,' + quote('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#ffc20e"/><path d="M9 43a26 26 0 0 1 46 0" fill="none" stroke="#1a1a1a" stroke-width="6" stroke-linecap="round"/><path d="M32 52 45 21" stroke="#d9230f" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="52" r="8" fill="#1a1a1a"/></svg>', safe="/:=' ")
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
<link rel="icon" href="{icon}">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:wght@500..900&family=Sofia+Sans+Semi+Condensed:wght@400..800&display=swap">
<style>
{r('ui.css')}</style>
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
