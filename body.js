// ✦ Клиника 1.6 — тело: по мотивам TavernOS HUD (alewwi), код свой; см. README → «Идеи».
// Её выбор 15.12 (п. 11, 67–70; здоровье — в Клинику):
//  • калории — по тому, что ели и пили в постах (журнал еды Life): за день, за неделю, к норме, куда идёт вес;
//    ест совсем мало несколько дней — модели примета (слабость), без цифр;
//  • ИППП — после близости без защиты с тем, у кого в медкарте инфекция, Клиника тихо бросает кубик (с защитой шанс
//    меньше). Заражение — состоянием «риск» с инкубацией; после неё модель может показать первые признаки, не называя
//    диагноз. Случайный риск от незнакомых — отдельным выключателем (по умолчанию выключен);
//  • шанс зачатия — режим «реже / как в жизни / чаще», своя цифра на одну близость и «почему N%», экстренная
//    контрацепция по часам и овуляции (нужен патч repro-chance.cjs для Репродуктивной системы);
//  • подсказка только тебе: близость слишком рано после родов или при свежей ране — тост и строка в Сцене.

import * as C from './core.js';

const L = () => C.lifeApi();
const esc = C.esc;
const STI_RE = /иппп|хламид|гонор|триппер|сифил|герпес|впч|папиллом|кондилом|трихомон|вич(?![а-я])|hiv|спид|\bsti\b|\bstd\b|уреаплазм|микоплазм/i;
// [признак, шанс без защиты %, инкубация дней, название, защита презерватива ×]
const STI = [[/вич|hiv|спид/i, 1, 21, 'ВИЧ', 0.1], [/сифил/i, 30, 21, 'сифилис', 0.3], [/гонор|триппер/i, 40, 5, 'гонорея', 0.1], [/хламид/i, 30, 10, 'хламидиоз', 0.1],
    [/герпес/i, 15, 5, 'герпес', 0.5], [/трихомон/i, 40, 10, 'трихомониаз', 0.1], [/впч|папиллом|кондилом/i, 20, 60, 'ВПЧ', 0.5], [/уреаплазм|микоплазм/i, 30, 14, 'микоплазмоз', 0.1]];
const CONDOM = /презерв|кондом|condom|резин/i;

function S() {
    const m = C.M();
    if (!m.body || typeof m.body !== 'object') m.body = {};
    const b = m.body;
    if (!Array.isArray(b.seen)) b.seen = [];       // концы сцен близости, по которым кубик уже брошен
    if (!Array.isArray(b.log)) b.log = [];         // { at, a, b, name, chance, roll, hit, prot, mes }
    if (!b.rest || typeof b.rest !== 'object') b.rest = {};
    return b;
}
const daysBetween = (a, b) => { const x = Date.parse(`${a}T12:00:00`), y = Date.parse(`${b}T12:00:00`); return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 864e5) : null; };

// ───────────── калории ─────────────

const KCAL = [[/стейк|рибай|бифштекс|антрекот/, 650], [/бургер|гамбургер|чизбургер/, 600], [/пицц/, 700], [/паст|спагетти|макарон|лазань|равиол/, 600], [/суп|борщ|бульон|рамен|чаудер/, 280],
    [/салат/, 220], [/омлет|яичниц|яиц|яйц|бенедикт/, 300], [/блин|панкейк|оладь|вафл/, 380], [/сэндвич|сендвич|бутерброд|тост|бейгл|рогалик/, 380], [/шаурм|буррито|тако|хот-?дог|кесадиль/, 550],
    [/курин|курица|наггетс|крылыш/, 450], [/рыб|лосос|тунец|суши|ролл|креветк/, 420], [/рис|плов|ризотто|карри|лапш|вок/, 520], [/картош|пюре|фри/, 380], [/каша|овсян|гранол|хлопь|мюсли/, 300],
    [/шоколад|конфет|печень|торт|пирожн|пончик|донат|маффин|кекс|пирог|мороженое|чизкейк|тирамису/, 380], [/фрукт|яблок|банан|апельсин|ягод|груш|виноград/, 90], [/орех|чипс|попкорн|крекер|снек/, 250],
    [/сыр/, 200], [/хлеб|булк|багет|круассан|бриошь/, 260], [/навынос|фастфуд|макдо|китайск/, 750], [/паёк|паек|консерв|тушёнк|тушенк|галет/, 450], [/ужин|обед|завтрак/, 600], [/перекус/, 250]];
const DRINK_K = [[/латте|капучино|раф|мокко|какао|горяч\S* шоколад/, 180], [/сок|лимонад|кола|газировк|молочн\S* коктейл|смузи/, 160], [/пив|эль|лагер|стаут/, 220], [/вин[оау]|вине|шампан|игрист/, 130],
    [/виски|бурбон|скотч|водк|коньяк|бренди|ром(?![а-я])|джин(?![а-я])|текил|самогон|ликёр|ликер/, 110], [/коктейл|мартини|мохито|маргарит|негрони/, 200], [/молок|кефир/, 120], [/кофе|чай|вода|эспрессо|американо|минерал/, 5]];
/** Ккал на одну запись журнала: по частям через запятую и «и». */
export function kcalOf(what, kind = 'food') {
    const parts = String(what || '').toLowerCase().split(/,|;| и | с | плюс /).map(x => x.trim()).filter(Boolean);
    let sum = 0;
    for (const p of parts.length ? parts : ['']) {
        const t = (kind === 'drink' ? DRINK_K : KCAL).find(([re]) => re.test(p)) || (kind === 'drink' ? null : DRINK_K.find(([re]) => re.test(p)));
        sum += t ? t[1] : kind === 'drink' ? 60 : 300;
    }
    return Math.round(Math.min(sum, 2600));
}
export function kcalNorm(who) {
    const p = C.P(who);
    const sex = p.sex || C.guessSex(who);
    let n = sex === 'F' ? 2000 : 2500;
    if (C.superBody(who)) n = Math.round(n * 2.2);      // сыворотка — ест за двоих-троих
    try { if (C.pregnant(who)) n += 350; } catch { /* */ }
    return n;
}
/** Дни: [{ key, kcal, n }] за 7 дней истории (сегодня — последним). */
export function kcalDays(who) {
    let meals = [];
    try { meals = L()?.chrono?.meals?.(7) || []; } catch { /* */ }
    const by = new Map();
    for (const m of meals) {
        if (!C.same(m.who, who)) continue;
        const d = by.get(m.key) || { key: m.key, kcal: 0, n: 0 };
        d.kcal += kcalOf(m.what, m.kind); d.n++;
        by.set(m.key, d);
    }
    return [...by.values()].sort((a, b) => a.key.localeCompare(b.key));
}
function kcalHtml(who) {
    if (!C.cfg().kcal) return '';
    const days = kcalDays(who);
    const norm = kcalNorm(who);
    const today = C.storyDay();
    const full = days.filter(d => d.key !== today);
    const avg = full.length ? Math.round(full.reduce((s, d) => s + d.kcal, 0) / full.length) : null;
    const kg = avg !== null ? Math.round(((avg - norm) * 7 / 7700) * 10) / 10 : null;
    const td = days.find(d => d.key === today);
    if (!days.length) return `<div class="kl-sec"><span>Калории</span></div><div class="kl-empty">Еды в постах пока нет — Life запишет, когда герои поедят.</div>`;
    const mx = Math.max(norm * 1.3, ...days.map(d => d.kcal));
    return `<div class="kl-sec"><span>Калории</span><em>норма ~${norm}</em></div>
    <div class="kl-kcal">${days.map(d => `<div class="kl-kcal-d${d.kcal < norm * 0.5 ? ' low' : d.kcal > norm * 1.25 ? ' high' : ''}" title="${esc(C.fmtDay(d.key))}: ~${d.kcal} ккал (${d.n})"><i style="height:${Math.max(4, Math.round(d.kcal / mx * 100))}%"></i><small>${esc(C.fmtDay(d.key))}</small></div>`).join('')}<b class="kl-kcal-n" style="bottom:${Math.round(norm / mx * 100)}%"></b></div>
    <div class="kl-hint">${td ? `Сегодня ~${td.kcal} ккал. ` : ''}${avg !== null ? `В среднем ~${avg} в день${kg ? ` — вес ${kg > 0 ? '+' : ''}${kg} кг в неделю, если так и пойдёт` : ' — вес держится'}.` : ''} Оценка по словам в журнале еды, не взвешивание.</div>`;
}
function kcalNote(who) {
    if (!C.cfg().kcal || !C.cfg().kcalFeed) return '';
    const today = C.storyDay();
    const full = kcalDays(who).filter(d => d.key !== today).slice(-2);
    const norm = kcalNorm(who);
    // Журнал знает только то, что назвали в постах: «кофе» за весь день — не голодовка. Судим по дням, где еда расписана
    // (три записи и больше), и по обычной норме — без «ест за двоих» у сыворотки.
    const plain = Math.min(norm, 2500);
    if (full.length < 2 || !full.every(d => d.n >= 3 && d.kcal < plain * 0.4)) return '';
    return `[Тело ${C.short(who)}: последние дни ест очень мало — слабость, холодные руки, раздражительность, может закружиться голова. Покажи мелочами, без цифр.]`;
}

// ───────────── ИППП ─────────────

const stiOf = (who) => C.conds(who).filter(x => (x.st === 'active' || x.st === 'chronic') && STI_RE.test(x.t));
const stiKind = (t) => STI.find(([re]) => re.test(t)) || [null, 25, 10, 'ИППП', 0.15];
function present(i) {
    const m = C.chat()[i];
    let list = m?.horae_meta?.scene?.characters_present;
    if (!Array.isArray(list) || !list.length) { try { list = L()?.worldState?.()?.scene?.characters_present || []; } catch { list = []; } }
    return [...new Set([C.userName(), ...list.map(C.canon)])].filter(Boolean);
}
/** После поста: новые законченные сцены близости — кубик ИППП. */
export function bodyAfterPost() {
    const c = C.cfg();
    if (!c.on || !C.hasChat()) return [];
    const s = S();
    const out = [];
    let past = [];
    try { past = L()?.heatPast?.() || []; } catch { /* */ }
    const len = C.chat().length;
    // 0.4.1: первый раз в этом чате — прошлое не разыгрываем: кубик и подсказки только на новые сцены
    if (!s.init) { s.init = 1; s.seen = past.filter(e => Number.isFinite(e?.to) && e.to < len - 2).map(e => e.to); }
    for (const e of past) {
        if (!Number.isFinite(e?.to) || e.to >= len || s.seen.includes(e.to)) continue;
        s.seen.push(e.to);
        if (!c.sti) continue;
        const who = present(e.to);
        if (who.length < 2) continue;
        const prot = String(e.prot || '');
        const day = C.dayOf(e.to) || C.storyDay();
        for (const a of who) for (const b of who) {
            if (C.same(a, b)) continue;
            const carry = stiOf(a);
            const pool = carry.length ? carry.map(x => ({ t: x.t, from: a })) : (c.stiRandom && !C.hasCard(a) ? [{ t: 'ИППП', from: a, rnd: true }] : []);
            for (const x of pool) {
                const [, base, inc, name, cm] = stiKind(x.t);
                if (C.conds(b).some(y => y.st !== 'past' && stiKind(y.t)[3] === name)) continue;
                const chance = Math.max(1, Math.round((x.rnd ? 3 : base) * (CONDOM.test(prot) ? cm : 1)));
                const roll = 1 + Math.floor(Math.random() * 100);
                const hit = roll <= chance;
                s.log.push({ at: Date.now(), a: C.canon(a), b: C.canon(b), name, chance, roll, hit, prot, mes: e.to });
                if (hit) {
                    C.addCond(b, { t: `${name}: возможное заражение${x.rnd ? '' : ` от ${C.short(a)}`}`, st: 'risk', day, why: `близость ${C.fmtDay(day)}${prot ? `, защита: ${prot}` : ', без защиты'}; инкубация ~${inc} дн.` }, { src: 'sti', sti: name, inc, from: C.canon(a), mes: e.to });
                    out.push(`🎲 ${C.short(b)}: ${name} — риск (видишь только ты)`);
                }
            }
        }
    }
    if (s.seen.length > 80) s.seen.splice(0, s.seen.length - 80);
    if (s.log.length > 60) s.log.splice(0, s.log.length - 60);
    restCheck(out);
    C.save();
    return out;
}
function stiNote(who) {
    if (!C.cfg().sti) return '';
    const today = C.storyDay();
    const ripe = C.P(who).conds.filter(x => x.src === 'sti' && x.st === 'risk' && today && x.day && (daysBetween(x.day, today) ?? 0) >= (x.inc || 10));
    if (!ripe.length || C.chat().length % 6 !== 0) return '';
    return `[Тело ${C.short(who)}: могут проявиться первые признаки инфекции (${ripe.map(x => x.sti).join(', ')}) — дискомфорт, жжение, сыпь или почти ничего; диагноз не называй, пока не скажет врач.]`;
}

// ───────────── рано после родов или раны ─────────────

const REST_ZONES = /живот|пах|таз|бедр|промежн|ребр|рёбр|спин|поясниц|бок|ягодиц/i;
function restReasons(who) {
    const out = [];
    try {
        const Z = C.zApi?.();
        const kids = Z?.kids?.() || [];
        const now = Date.parse(`${C.storyDay()}T12:00:00`);
        for (const k of kids) {
            if (k.stage !== 'baby' || !k.birth?.at || !(C.same(k.mother, who) || (C.isHedy(who) && C.isHedy(k.mother)))) continue;
            const d = Math.round((now - Number(k.birth.at)) / 864e5);
            if (d >= 0 && d < 42) out.push(`${d} дн. после ${k.birth.how === 'cs' || /кесар/i.test(k.birth.how || '') ? 'кесарева' : 'родов'} — врачи советуют ждать 6 недель, будет больно`);
        }
    } catch { /* */ }
    try {
        for (const w of C.wounds(who)) if (!w.healed && (w.sev || 0) >= 2 && REST_ZONES.test(`${w.part || ''} ${w.t || ''}`)) out.push(`свежая рана: ${w.t}${w.part ? ` (${w.part})` : ''} — неосторожное движение отзовётся болью`);
    } catch { /* */ }
    return out;
}
function restCheck(out) {
    const c = C.cfg();
    if (!c.rest) return;
    let cur = null;
    try { cur = C.metaOf()?.heat?.cur || null; } catch { /* */ }
    if (!cur) return;
    const s = S();
    const key = String(cur.from ?? '');
    if (s.rest.key === key) return;
    const who = present(C.chat().length - 1);
    const rows = who.flatMap(n => restReasons(n).map(t => `${C.short(n)}: ${t}`));
    s.rest = { key, rows };
    if (rows.length) out.push(`⚕ Только для тебя — ${rows[0]}`);
}
function restNote() {
    const c = C.cfg();
    if (!c.rest || !c.restModel) return '';
    const r = S().rest;
    let cur = null;
    try { cur = C.metaOf()?.heat?.cur || null; } catch { /* */ }
    if (!cur || !r.rows?.length || r.key !== String(cur.from ?? '')) return '';
    return `[Тело: ${r.rows.join('; ')}. Если доходит до близости — реалистично: осторожность, дискомфорт, остановиться или сменить позу; без смакования боли.]`;
}

// ───────────── шанс зачатия и экстренная контрацепция (патч Репродуктивной) ─────────────

const RC = () => globalThis.ReproChance || null;
const sideOf = (who) => (C.same(who, C.userName()) ? 'user' : 'char');
function chanceHtml(who) {
    const p = C.P(who);
    if ((p.sex || C.guessSex(who)) !== 'F') return '';
    const rc = RC();
    if (!rc) return `<div class="kl-sec"><span>Шанс зачатия</span></div><div class="kl-hint">Режим шанса, «почему N%» и экстренная контрацепция работают через Репродуктивную систему — поставь патч <code>repro-chance.cjs</code> (st-data/patches).</div>`;
    const side = sideOf(who);
    const mode = rc.mode();
    const w = rc.why(side);
    const pend = rc.pending(side);
    const ec = side === 'user' ? rc.lastEC() : null;
    let hours = '';
    try { const past = L()?.heatPast?.() || []; const last = past[past.length - 1]; const nowTs = L()?.chrono?.now?.(); if (last?.end && nowTs?.key) { const n = Date.parse(`${nowTs.key}T00:00:00`) + (nowTs.min || 0) * 6e4; hours = String(Math.max(0, Math.round((n - last.end) / 36e5))); } } catch { /* */ }
    return `<div class="kl-sec"><span>Шанс зачатия</span><em>день цикла ${esc(String(rc.cycleDay() ?? '—'))}</em></div>
    <div class="kl-chips">${Object.entries(rc.modes()).map(([k, t]) => `<button class="kl-chip${mode === k ? ' on' : ''}" data-k="klbMode" data-v="${k}">${esc(t)}</button>`).join('')}</div>
    <div class="kl-row"><span>Своя цифра на следующую близость</span><input type="text" inputmode="numeric" data-klb="next" value="${pend ?? ''}" placeholder="%" style="width:4em"><button class="kl-btn sm" data-k="klbNext" data-who="${esc(who)}">OK</button>${pend !== null ? `<button class="kl-btn sm ghost" data-k="klbNextOff" data-who="${esc(who)}">как по циклу</button>` : ''}</div>
    ${w ? `<details class="kl-why"><summary>почему ${w.chance}%${w.roll ? ` · кубик ${w.roll} — ${w.ok ? 'да' : 'нет'}` : ''}</summary><ul>${w.why.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '<div class="kl-hint">«Почему N%» появится после первой близости, когда Репродуктивная бросит кубик.</div>'}
    ${side === 'user' ? `<div class="kl-sec"><span>Экстренная контрацепция</span></div>
    <div class="kl-row"><select data-klb="ec"><option value="lng">левоноргестрел — до 72 ч</option><option value="upa">улипристал — до 120 ч</option></select><input type="text" inputmode="numeric" data-klb="hours" value="${esc(hours)}" placeholder="часов" style="width:4.5em"><button class="kl-btn sm" data-k="klbEc" data-who="${esc(who)}">Принять</button></div>
    ${ec ? `<div class="kl-hint">💊 ${esc(ec.res)} <small>(${ec.why.map(esc).join(' · ')})</small></div>` : '<div class="kl-hint">Действует по часам и по тому, была ли уже овуляция. Итог видишь только ты.</div>'}` : ''}`;
}

// ───────────── вход: медкарта, заметка, клики, настройки ─────────────

export function bodyHtml(who) {
    if (!C.cfg().on) return '';
    const s = S();
    const risk = s.log.filter(x => C.same(x.b, who)).slice(-4).reverse();
    return `${kcalHtml(who)}${chanceHtml(who)}${C.cfg().sti && risk.length ? `<div class="kl-sec"><span>Кубики ИППП</span><em>видишь только ты</em></div><div class="kl-recs">${risk.map(x => `<div><span>${esc(C.short(x.a))} → ${esc(x.name)}</span><b>${x.hit ? '⚠ заражение' : 'мимо'} · ${x.roll}/${x.chance}%${x.prot ? ' · защита' : ''}</b></div>`).join('')}</div>` : ''}`;
}

export function bodyPrompt(type) {
    const c = C.cfg();
    if (!c.on || !C.hasChat() || type === 'quiet' || type === 'impersonate') return '';
    const here = C.inScene().filter(n => !C.hidden(n));
    return [...here.map(kcalNote), ...here.map(stiNote), restNote()].filter(Boolean).join('\n');
}

export function bodyScene() { const r = S().rest; let cur = null; try { cur = C.metaOf()?.heat?.cur || null; } catch { /* */ } return cur && r.rows?.length && r.key === String(cur.from ?? '') ? r.rows : []; }

export const HANDLERS_BODY = {
    klbMode: (el) => { RC()?.mode(el.dataset.v); },
    klbNext: (el) => { const v = el.closest('.kl-row')?.querySelector('[data-klb="next"]')?.value; RC()?.next(v === '' ? null : v, sideOf(el.dataset.who)); C.toast('info', v === '' ? 'Снова по циклу' : `На следующую близость: ${v}%`); },
    klbNextOff: (el) => { RC()?.next(null, sideOf(el.dataset.who)); },
    klbEc: (el) => {
        const row = el.closest('.kl-row');
        const kind = row?.querySelector('[data-klb="ec"]')?.value || 'lng';
        const hours = Number(row?.querySelector('[data-klb="hours"]')?.value || 24);
        const r = RC()?.ec({ kind, hours });
        if (!r) return;
        try { C.addHist(el.dataset.who, { kind: 'note', t: `экстренная контрацепция (${kind === 'upa' ? 'улипристал' : 'левоноргестрел'}), через ${r.hours} ч` }); } catch { /* */ }
        C.toast(r.res.startsWith('сработала') ? 'success' : 'info', `💊 ${C.esc(r.res)}`);
    },
};

export function bodyCfgHtml() {
    const s = C.cfg();
    const box = (k, t) => `<label class="checkbox_label"><input type="checkbox" data-klc="${k}" ${s[k] ? 'checked' : ''}> ${t}</label>`;
    return [box('kcal', 'Калории по еде из Life (в медкарте)'), box('kcalFeed', 'Ест совсем мало несколько дней — примета модели'), box('sti', 'ИППП: кубик после близости с тем, у кого инфекция в медкарте (итог видишь только ты)'),
        box('stiRandom', 'ИППП: и случайный риск от незнакомых (3%)'), box('rest', 'Подсказка тебе: близость рано после родов или при свежей ране'), box('restModel', '…и модели — играть осторожность и дискомфорт')].join('\n');
}
