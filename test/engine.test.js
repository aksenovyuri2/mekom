// Все проверки движка, кроме модели и разбора: node test/engine.test.js
for (const f of ['old', 'news', 'game', 'first', 'league', 'says', 'auto', 'back', 'call', 'jobs']) require(`./${f}.test.js`); // jobs последним: он меряет паузы страницы
