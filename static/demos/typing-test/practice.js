const IDLE_MS = 1500;
const MAX_COST_MS = 2000;
const MIN_OBSERVATIONS = 120;
const MIN_KEY_WEIGHT = 18;
const MIN_KEY_CONTEXTS = 3;
const LETTER = /^[a-z]$/;
export const PRACTICE_KEY_ROWS = [
    [['`', '~'], ...Array.from('1234567890', (key, index) => [key, '!@#$%^&*()'[index]]), ['-', '_'], ['=', '+']],
    [...'qwertyuiop', ['[', '{'], [']', '}'], ['\\', '|']],
    [...'asdfghjkl', [';', ':'], ["'", '"']],
    [...'zxcvbnm', [',', '<'], ['.', '>'], ['/', '?']],
];
export const PRACTICE_SYMBOLS = PRACTICE_KEY_ROWS.flat().filter(Array.isArray).flat().filter(key => !/[0-9]/.test(key)).join('');
export const PRACTICE_COLUMNS = ['1qaz', '2wsx', '3edc', '4rfv', '5tgb', '6yhn', '7ujm', '8ik,', '9ol', '0p', '=[;.', "-]'/"];
const COLUMN_BY_KEY = new Map(PRACTICE_COLUMNS.flatMap((keys, column) => Array.from(keys, key => [key, column])));
const PRACTICE_KEYS = new Map(PRACTICE_KEY_ROWS.flatMap((keys, row) => keys.flatMap(entry => {
    const [base, shifted] = Array.isArray(entry) ? entry : [entry, entry.toUpperCase()];

    return [[base, { base, row, shifted: false }], [shifted, { base, row, shifted: true }]];
})));

function contextAt(text, index) {
    const key = text[index];

    if (!PRACTICE_KEYS.has(key)) return null;

    const previous = text[index - 1]?.toLowerCase();
    const start = index === 0 ? 0 : text.lastIndexOf(' ', index - 1) + 1;
    const boundary = text.indexOf(' ', index);
    const length = (boundary === -1 ? text.length : boundary) - start;
    const position = index === start ? 'first' : index === start + length - 1 ? 'last' : 'middle';
    const size = length <= 4 ? 'short' : length <= 7 ? 'medium' : 'long';

    return [encodeURIComponent(key), LETTER.test(previous ?? '') ? previous : '-', position, size].join('|');
}

function features(context) {
    const [encoded, previous, position, size, source = '0'] = context.split('|');
    const { base: key, row, shifted } = PRACTICE_KEYS.get(decodeURIComponent(encoded));
    const letter = LETTER.test(key);
    const column = COLUMN_BY_KEY.get(key);
    const shiftGroup = letter ? 'letters' : /^[0-9]$/.test(key) ? 'numbers' : 'symbols';

    return ['mean', `position:${position}`, `size:${size}`, `source:${source}`, `key:${key}`, `row:${row}`, `shift:${shiftGroup}:${shifted}`,
        ...(column === undefined ? [] : [`column:${column}`]),
        ...(letter && previous !== '-' ? [`pair:${previous}${key}`] : [])];
}

function prior(feature) {
    if (feature === 'mean') return 0;
    if (feature.startsWith('pair:')) return 45;
    if (feature.startsWith('key:')) return 24;
    return 6;
}

function fitProfile(groups, count, weight) {
    const result = { count, weight, keys: [], pairs: [], effects: {} };

    if (weight < MIN_OBSERVATIONS) return result;

    const columns = new Map();
    const samples = Object.entries(groups)
        .filter(([, group]) => group.weight > 0)
        .map(([context, group]) => ({ group, context, residual: group.sum / group.weight }));

    for (const sample of samples) {
        for (const feature of features(sample.context)) {
            if (!columns.has(feature)) columns.set(feature, { coefficient: 0, count: 0, weight: 0, samples: [] });

            const column = columns.get(feature);

            column.count += sample.group.count;
            column.weight += sample.group.weight;
            column.samples.push(sample);
        }
    }

    for (let pass = 0; pass < 24; pass++) {
        for (const [feature, column] of columns) {
            const shrinkage = prior(feature);
            const gradient = column.samples.reduce((sum, sample) => sum + sample.group.weight * sample.residual, 0);
            const change = (gradient - shrinkage * column.coefficient) / (column.weight + shrinkage);

            column.coefficient += change;
            for (const sample of column.samples) sample.residual -= change;
        }
    }

    const variance = samples.reduce((sum, { group, residual }) => (
        sum + Math.max(0, group.squares - group.sum ** 2 / group.weight) + group.weight * residual ** 2
    ), 0) / weight;

    for (const [feature, column] of columns) {
        if (feature !== 'mean') result.effects[feature] = { score: column.coefficient, count: column.count, weight: column.weight, contexts: column.samples.length };

        const pair = feature.startsWith('pair:');

        if (!pair && !(feature.startsWith('key:') && LETTER.test(feature.slice(4)))) continue;
        if (column.weight < (pair ? 12 : MIN_KEY_WEIGHT) || (!pair && column.samples.length < MIN_KEY_CONTEXTS)) continue;

        const score = column.coefficient;
        const noise = Math.sqrt(variance / column.weight);

        if (Math.abs(score) < Math.max(Math.log(1.08), 1.5 * noise)) continue;

        (pair ? result.pairs : result.keys).push({ key: feature.split(':')[1], score, count: column.count, weight: column.weight });
    }

    result.keys.sort((left, right) => right.score - left.score);
    result.pairs.sort((left, right) => right.score - left.score);
    return result;
}

export class PracticeAccumulator {
    constructor() {
        this.groups = {};
        this.count = 0;
        this.weight = 0;
        this.cleanMs = 180;
        this.repairMs = 350;
    }

    add({ context, elapsed, mistake, corrected, repairMs }, weight = 1) {
        const group = this.groups[context] ??= { count: 0, weight: 0, sum: 0, squares: 0, errors: 0, attempts: 0 };

        group.attempts = (group.attempts ?? group.count) + 1;
        group.errors += Number(mistake);

        if (elapsed === null) return;

        if (!mistake) this.cleanMs += weight * (elapsed - this.cleanMs) / 50;
        if (repairMs > 0) this.repairMs += weight * (repairMs - this.repairMs) / 25;

        const penalty = mistake ? (corrected ? repairMs : this.repairMs) : 0;
        const cost = Math.log(Math.min(MAX_COST_MS, Math.max(25, elapsed + penalty)));
        group.count++;
        group.weight += weight;
        group.sum += weight * cost;
        group.squares += weight * cost ** 2;
        this.count++;
        this.weight += weight;
    }

    model() {
        return fitProfile(this.groups, this.count, this.weight);
    }
}

export class PracticeSession {
    constructor(profile, weight = 1, source = 0) {
        this.profile = profile;
        this.weight = weight;
        this.source = source;
        this.samples = new Map();
        this.breakTiming();
    }

    breakTiming() {
        this.lastTime = null;
        if (this.repair) this.repair.start = null;
    }

    settleRepair(time) {
        if (this.repair?.sample) {
            if (this.repair.start === null || time === null) this.repair.sample.elapsed = null;
            else this.repair.sample.repairMs += Math.min(IDLE_MS, time - this.repair.start);
        }
        this.repair = null;
    }

    commit(time = this.lastTime) {
        this.settleRepair(time);
        for (const sample of this.samples.values()) this.profile.add(sample, this.weight);
        this.samples.clear();
    }

    record(key, time, before, after) {
        const elapsed = this.lastTime === null ? null : time - this.lastTime;

        if (elapsed !== null && elapsed > IDLE_MS) this.breakTiming();

        if (key === 'Backspace' && after.cursor < before.cursor) {
            this.repair ??= { frontier: before.cursor, start: this.lastTime, sample: null };
        } else if (after.line !== before.line || after.cursor > before.cursor) {
            const crossedLine = after.line !== before.line;
            const index = after.cursor - 1;

            if (crossedLine || after.cursor > before.cursor + 1) this.commit(time);

            if (key.length === 1 && index >= 0 && !crossedLine && after.text[index] === ' ') {
                this.commit(time);
            } else if (key.length === 1 && index >= 0) {
                const context = contextAt(after.text, index);
                const correct = key === after.text[index];
                const sample = this.samples.get(index);

                if (sample && sample.mistake && correct) {
                    sample.corrected = true;
                    if (this.repair && !this.repair.sample) this.repair.sample = sample;
                } else if (sample && sample.mistake && !correct) {
                    sample.corrected = false;
                } else if (!sample && context && !this.repair) {
                    this.samples.set(index, { context: `${context}|${this.source}`, elapsed: this.lastTime === null ? null : elapsed, mistake: !correct, corrected: false, repairMs: 0 });
                }
            }

            if (this.repair && after.cursor >= this.repair.frontier) this.settleRepair(time);
        }

        this.lastTime = time;
    }
}

export function practiceWeights(words, limit, model) {
    const keys = new Map(Object.entries(model.effects)
        .filter(([feature, effect]) => feature.startsWith('key:') && LETTER.test(feature.slice(4))
            && effect.score > 0 && effect.weight >= MIN_KEY_WEIGHT && effect.contexts >= MIN_KEY_CONTEXTS)
        .map(([feature, effect]) => [feature.slice(4), effect.score]));
    const pairs = new Map(model.pairs.filter(item => item.score > 0).map(item => [item.key, item.score]));

    if (!keys.size && !pairs.size) return [];

    const cumulative = [];
    let total = 0;

    for (let rank = 0; rank < limit; rank++) {
        const word = words[rank];
        let boost = 0;

        for (let index = 0; index < word.length; index++) {
            boost = Math.max(boost, keys.get(word[index]) ?? 0, (pairs.get(word.slice(index, index + 2)) ?? 0) / 2);
        }
        total += Math.min(boost, 0.6) / Math.sqrt(rank + 1);
        cumulative.push(total);
    }

    return total ? cumulative : [];
}

export function samplePracticeIndex(cumulative, random = Math.random, excluded = []) {
    if (!cumulative.length) return null;

    const skipped = [...new Set(excluded)].filter(index => index >= 0 && index < cumulative.length)
        .sort((left, right) => left - right)
        .map(index => ({ start: cumulative[index - 1] ?? 0, end: cumulative[index] }));
    const mass = cumulative.at(-1);
    const total = mass - skipped.reduce((sum, range) => sum + (range.end - range.start), 0);
    if (total <= Number.EPSILON * mass * (skipped.length + 1)) return null;

    let target = random() * total;
    for (const { start, end } of skipped) {
        if (target < start) break;
        target += end - start;
    }
    let low = 0;
    let high = cumulative.length - 1;

    while (low < high) {
        const middle = Math.floor((low + high) / 2);

        if (target < cumulative[middle]) high = middle;
        else low = middle + 1;
    }

    return low;
}