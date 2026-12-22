// node tests/body.test.mjs — Клиника 1.6: калории, ИППП, подсказка «рано», шанс зачатия (на заглушках таверны и Life)
import assert from 'node:assert/strict';

const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveSettingsDebounced() {}, saveMetadataDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
const world = { timestamp: { story_date: '2024-12-27', story_time: '10:40' }, scene: { location: 'Квартира', characters_present: ['Bucky Barnes'] } };
let meals = [];
let past = [];
const api = {
    hasChat: () => true, chatMeta: () => ctx.chatMetadata, worldState: () => world, parseDate: (s) => new Date(s),
    canonName: (n) => String(n || '').trim(), sameName: (a, b) => String(a).toLowerCase() === String(b).toLowerCase(), shortName: (n) => String(n).split(' ')[0],
    groupMembers: () => ['Bucky Barnes'], senses: {}, lore: { about: async () => '', card: () => '' }, updatePrompt() {},
    chrono: { meals: () => meals, now: () => ({ key: '2024-12-27', min: 640 }) }, heatPast: () => past,
};
const C = await import('../core.js');
const B = await import('../body.js');
C.setApi(api);
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('1 калории: по словам, напитки, норма', () => {
    assert.equal(B.kcalOf('стейк', 'food'), 650);
    assert.equal(B.kcalOf('стейк и салат', 'food'), 870);
    assert.equal(B.kcalOf('чёрный кофе', 'drink'), 5);
    assert.equal(B.kcalOf('бокал вина', 'drink'), 130);
    assert.ok(B.kcalOf('что-то непонятное', 'food') === 300);
    assert.ok(B.kcalNorm('Хеди') < B.kcalNorm('Bucky Barnes'), 'у Баки норма выше');
});

ok('2 калории по дням и примета модели, когда ест мало', () => {
    meals = [
        ...['яблоко', 'чай', 'кофе'].map(what => ({ who: 'Хеди', key: '2024-12-25', what, kind: what === 'яблоко' ? 'food' : 'drink' })),
        ...['чай', 'крекер', 'вода'].map(what => ({ who: 'Хеди', key: '2024-12-26', what, kind: what === 'крекер' ? 'food' : 'drink' })),
        { who: 'Хеди', key: '2024-12-27', what: 'омлет', kind: 'food' }, { who: 'Bucky Barnes', key: '2024-12-27', what: 'стейк', kind: 'food' },
    ];
    const d = B.kcalDays('Хеди');
    assert.equal(d.length, 3);
    assert.equal(d[2].kcal, 300);
    ctx.chat = [{ mes: 'x' }];
    const note = B.bodyPrompt('normal');
    assert.ok(/Хеди: последние дни ест очень мало/.test(note), note);
    // 0.4.1: в постах за день назвали один чай — это не голодовка, а неподробный журнал
    const all = meals;
    meals = meals.filter((m, i) => i % 3 === 0);
    assert.equal(B.bodyPrompt('normal'), '');
    meals = all;
});

ok('3 ИППП: кубик после близости с носителем, итог тихо', () => {
    C.addCond('Bucky Barnes', { t: 'хламидиоз', st: 'active' });
    ctx.chat = Array.from({ length: 6 }, (_, i) => ({ mes: `пост ${i}`, horae_meta: { scene: { characters_present: ['Bucky Barnes'] } } }));
    past = [{ from: 1, to: 4, prot: '' }];
    const rnd = Math.random;
    Math.random = () => 0.01;   // кубик 2 из 100 — точно попал
    try { B.bodyAfterPost(); } finally { Math.random = rnd; }
    const risk = C.conds('Хеди').find(x => /хламидиоз/.test(x.t));
    assert.ok(risk && risk.st === 'risk', 'риск у неё');
    // второй раз ту же сцену не бросает
    Math.random = () => 0.01;
    try { B.bodyAfterPost(); } finally { Math.random = rnd; }
    assert.equal(C.conds('Хеди').filter(x => /хламидиоз/.test(x.t)).length, 1);
    assert.ok(/Кубики ИППП/.test(B.bodyHtml('Хеди')));
});

ok('4 с презервативом шанс меньше', () => {
    ctx.chat.push({ mes: 'ещё', horae_meta: { scene: { characters_present: ['Bucky Barnes'] } } }, { mes: 'ещё' });
    C.cfg().sti = true;
    C.P('Хеди').conds = [];
    past = [{ from: 6, to: 7, prot: 'презерватив' }];
    const rnd = Math.random;
    Math.random = () => 0.2;    // кубик 21: без защиты (30%) попал бы, с защитой (3%) — нет
    try { B.bodyAfterPost(); } finally { Math.random = rnd; }
    assert.ok(!C.conds('Хеди').some(x => /хламидиоз/.test(x.t)), 'защита сработала');
});

ok('5 шанс зачатия: без патча — подсказка, с патчем — режим и «почему»', () => {
    assert.ok(/repro-chance\.cjs/.test(B.bodyHtml('Хеди')));
    globalThis.ReproChance = { modes: () => ({ rare: 'реже', real: 'как в жизни', often: 'чаще' }), mode: () => 'often', pending: () => 40, why: () => ({ chance: 33, roll: 12, ok: true, why: ['база 20%', 'день цикла 14: ×1.65'] }), cycleDay: () => 14, lastEC: () => null };
    const h = B.bodyHtml('Хеди');
    assert.ok(/почему 33%/.test(h) && /Экстренная контрацепция/.test(h) && /value="40"/.test(h));
    assert.ok(!/Экстренная/.test(B.bodyHtml('Bucky Barnes')), 'у Баки шанса зачатия нет');
    delete globalThis.ReproChance;
});

console.log(`\nВсе ${n} блоков зелёные.`);
