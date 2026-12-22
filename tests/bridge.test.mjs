// node tests/bridge.test.mjs — стык с Life: всё, что отдаёт register(), правда доходит (0.4.0: «тело» молчало — имя моста
// закрывало модуль body.js, и каждый пост падал в catch).
import assert from 'node:assert/strict';

const el = () => ({ classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {}, append() {}, addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
globalThis.document = { ...el(), body: el(), getElementById: () => null, createElement: el };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
const ctx = { chat: [{ mes: 'пост', horae_meta: { scene: { characters_present: ['Хеди', 'Bucky Barnes'] } } }], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', eventSource: { on() {} }, event_types: {}, saveSettingsDebounced() {}, saveMetadataDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
let ready = null;
globalThis.jQuery = (f) => { ready = f; };
globalThis.$ = () => ({ fadeOut() {} });
let mod = null;
const warns = [];
console.warn = (...a) => warns.push(a.map(String).join(' '));
const world = { timestamp: { story_date: '2024-12-27', story_time: '10:40' }, scene: { location: 'Квартира', characters_present: ['Хеди', 'Bucky Barnes'] } };
const meals = ['2024-12-25', '2024-12-26'].flatMap(key => ['чай', 'кофе', 'крекер'].map(what => ({ who: 'Хеди', key, what, kind: what === 'крекер' ? 'food' : 'drink' })));
const api = {
    hasChat: () => true, chatMeta: () => ctx.chatMetadata, worldState: () => world, parseDate: (s) => new Date(s), canonName: (n) => String(n || '').trim(),
    sameName: (a, b) => String(a).toLowerCase() === String(b).toLowerCase(), shortName: (n) => String(n).split(' ')[0], groupMembers: () => ['Bucky Barnes'], senses: {},
    lore: { about: async () => '', card: () => '' }, updatePrompt() {}, chrono: { meals: () => meals, now: () => ({ key: '2024-12-27', min: 640 }) }, heatPast: () => [],
};
globalThis.LifeBridge = { register: (m) => { mod = m; m.init?.(api); } };
await import('../index.js');
assert.ok(ready, 'старт повешен');
await ready();
await new Promise(r => setTimeout(r, 700));
assert.ok(mod, 'зарегистрировалась в мосте');
const text = mod.prompt('normal');
assert.ok(/ест очень мало/.test(text), `заметка «тела» дошла до промпта: ${text}`);
mod.afterPost(0, {}, ctx.chat[0]);
assert.ok(ctx.chatMetadata.klinika.body?.init, 'после поста «тело» отработало');
assert.deepEqual(warns.filter(w => /тело/.test(w)), [], 'без падений в «теле»');
console.log('мост: «тело» доходит до Life — ок');
process.exit(0);
