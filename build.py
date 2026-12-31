# Собирает одну страницу index.html из файлов в src
import pathlib
d = pathlib.Path(__file__).parent
r = lambda p: (d / 'src' / p).read_text(encoding='utf-8')
strip = lambda s: '\n'.join(l for l in s.split('\n') if not l.startswith("if (typeof module"))
core = '\n'.join(strip(r(f)) for f in ['model.js', 'brain.js', 'scenario.js'])
core = core.replace("typeof Model !== 'undefined' ? Model : require('./model.js').Model", 'Model').replace("typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain", 'Brain')
search = 'Экономическая стратегия против ботов по модели МЭКОМ, она же MESE, Management and Economic Simulation Exercise. Игрок управляет фирмой: каждый период задаёт цену, выпуск, маркетинг, инвестиции и НИОКР, читает отчёты и соревнуется с семью соперниками за рейтинг РИФ. Жёлтый корпус измерительного прибора, шкалы с красной чертой, стрелочный индикатор. Бизнес-симулятор, деловая игра.'
html = f'''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>МЭКОМ против ботов</title>
<meta name="claude:search" content="{search}">
<meta name="viewport" content="width=device-width,initial-scale=1">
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
{r('ui.js')}</script>
</body>
</html>
'''
(d / 'index.html').write_text(html, encoding='utf-8')
print(len(html), 'символов;', len(search), 'в описании')
