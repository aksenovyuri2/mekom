// Все проверки движка, кроме модели и разбора: node test/engine.test.js
for (const f of ['old', 'news', 'game', 'jobs']) require(`./${f}.test.js`);
