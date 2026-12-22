// Картинка дорисовалась — пост тот же: процедуры и диагнозы на месте; записи под прежним ключом узнаём, ссылки на них живы.
import assert from 'node:assert/strict';

const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveMetadataDebounced() {}, saveSettingsDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
const ins = `data-iig-instruction='{"style":"x","prompt":"two people at the window","aspect_ratio":"3:2"}'`;
const img = (src, o = '') => `Он кивнул.\n<img${o} ${ins} src="${src}">\nОна улыбнулась.`;
const gen = img('[IMG:GEN]'), done = img('/user/images/a.jpg', ' loading="lazy" decoding="async"'), again = done.replace('"aspect_ratio"', '"pm":"9b","aspect_ratio"').replace('a.jpg', 'b.jpg');
const film = `Он кивнул.\n<video controls loop muted playsinline preload="none" poster="/p.jpg" ${ins} src="/user/images/a.mp4"></video>\nОна улыбнулась.`;
const djb = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const C = await import('../core.js');
C.setApi({ hasChat: () => true, hash: djb, chatMeta: () => ctx.chatMetadata, canonName: (n) => String(n || '').trim(), sameName: (a, b) => a === b, shortName: (n) => String(n), groupMembers: () => ['Баки'], updatePrompt() {}, settings: () => ({}), saveSettings() {},
    worldState: () => ({ timestamp: { story_date: '2024-11-21', story_time: '18:30' }, scene: { location: 'дом', characters_present: ['Баки'] } }), parseDate: (s) => new Date(s) });
const m = { name: 'Баки', mes: gen, is_user: false, swipe_id: 0 };
ctx.chat.push(m);
C.afterPost(0, { kl: { proc: [{ who: 'Баки', t: 'перевязка', by: 'Хеди' }] } }, m);
const n = () => (C.world().proc).length;
assert.equal(n(), 1);
const id0 = (C.world().proc)[0].id;
for (const t of [done, again, film]) { m.mes = t; assert.equal(n(), 1, 'картинка сменилась — запись на месте'); }
m.mes = done.replace('кивнул', 'ушёл'); assert.equal(n(), 0, 'другой текст — записи нет');
m.mes = again; const P = C.M().posts, key = C.keyOf(m), old = `0:${djb(gen)}`;
P[old] = P[key]; delete P[key]; C.touch();
assert.equal(n(), 1, 'запись под прежним ключом узнана'); assert.ok(P[key] && !P[old], 'и переехала');
assert.equal(P[key].hk, djb(old).slice(0, 7), 'ссылки на запись — по прежнему ключу');
const was = m.mes; m.mes += '\nИ погасил свет.'; assert.equal(n(), 0); assert.ok(C.rekey(0, was)); assert.equal(n(), 1, 'дописали пост — запись осталась за ним');
console.log('клиника · картинка в посте: все проверки прошли');
