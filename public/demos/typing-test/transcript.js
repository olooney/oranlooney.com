const STORAGE_KEY = 'typing-test-transcript-v1';
const ANALYSIS_STORAGE_KEY = 'typing-test-analysis-v1';
const DATA_COLLECTION_VERSION = 1;
const ANALYSIS_VERSION = 8;
const KEY_LIMIT = 100000;
const SAVE_INTERVAL_MS = 10000;
const IDLE_MS = 1500;
export const NO_INTERVAL = 65535;

function encodeEntries(entries) {
    const bytes = new Uint8Array(entries.length * 4);
    const view = new DataView(bytes.buffer);

    for (let index = 0; index < entries.length; index++) view.setUint32(index * 4, entries[index], true);

    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 8192) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    }
    return btoa(binary);
}

export function decodeEntries(encoded) {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const view = new DataView(bytes.buffer);

    return Array.from({ length: bytes.length / 4 }, (_, index) => view.getUint32(index * 4, true));
}

export class PracticeTranscript {
    constructor(onResult) {
        this.onResult = onResult;
        this.rounds = [];
        this.count = 0;
        this.completedGames = 0;
        this.lastSave = performance.now();

        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

            if (saved && saved.version !== DATA_COLLECTION_VERSION) {
                this.reset();
            } else if (Array.isArray(saved?.rounds)) {
                const rounds = saved.rounds.map(round => ({ ...round, lines: round.lines.map(line => ({ ...line, entries: decodeEntries(line.entries) })) }));

                this.rounds = rounds;
                for (const round of rounds) {
                    if (round.wpm === undefined) continue;

                    round.gameNumber ??= this.completedGames + 1;
                    this.completedGames = Math.max(this.completedGames, round.gameNumber);
                }
                this.completedGames = Math.max(this.completedGames, saved.completedGames ?? 0);
                this.count = rounds.reduce((total, round) => total + round.lines.reduce((sum, line) => sum + line.entries.length, 0), 0);
                this.trim();
                if (this.count) {
                    if (!this.restoreAnalysis()) this.analyze(JSON.stringify(this.snapshot()));
                } else localStorage.removeItem(ANALYSIS_STORAGE_KEY);
            } else {
                localStorage.removeItem(ANALYSIS_STORAGE_KEY);
            }
        } catch {
            // Invalid or unavailable browser storage does not block practice.
        }
    }

    restoreAnalysis() {
        try {
            const cached = JSON.parse(localStorage.getItem(ANALYSIS_STORAGE_KEY));
            const result = cached?.result;

            if (cached?.version === ANALYSIS_VERSION && result?.model && result.historyBySource) {
                this.onResult(result);
                return true;
            } else {
                localStorage.removeItem(ANALYSIS_STORAGE_KEY);
            }
        } catch {
            // A missing or invalid cache does not prevent a fresh analysis.
        }
        return false;
    }

    start(wordLimit, seconds) {
        this.end();
        this.active = { startedAt: new Date().toISOString(), wordLimit, seconds, lines: [] };
        this.breakTiming();
    }

    breakTiming() {
        this.lastTime = null;
    }

    record(key, time, before, after) {
        if (!this.active) return;

        if (!this.active.lines.length) {
            this.rounds.push(this.active);
            this.active.lines.push({ text: before.text, entries: [], moves: [] });
            this.cursor = 0;
        }

        const line = this.active.lines.at(-1);
        const elapsed = time - this.lastTime;
        const interval = this.lastTime === null || !Number.isFinite(elapsed) || elapsed < 0 || elapsed > IDLE_MS
            ? NO_INTERVAL : Math.round(elapsed);
        const crossedLine = before.line !== after.line;
        const destination = crossedLine ? -1 - after.cursor : after.cursor;

        const expectedCursor = line.entries.length ? this.cursor : 0;

        if (before.cursor !== expectedCursor || destination !== before.cursor + 1) {
            line.moves.push([line.entries.length, before.cursor, destination]);
        }
        line.entries.push((interval << 16) | key.charCodeAt(0));
        if (crossedLine) this.active.lines.push({ text: after.text, entries: [], moves: [] });
        this.lastTime = time;
        this.cursor = after.cursor;
        this.count++;
        this.dirty = true;
        this.trim();
        this.save();
    }

    trim() {
        while (this.count > KEY_LIMIT) {
            const first = this.rounds[0];
            const line = first.lines[0];
            const excess = this.count - KEY_LIMIT;

            first.truncated = true;
            if (line.entries.length <= excess) {
                first.lines.shift();
                this.count -= line.entries.length;
                if (!first.lines.length) this.rounds.shift();
                continue;
            }

            let cursor = excess;
            let previous = 0;
            const retained = [];

            for (const [index, before, after] of line.moves) {
                if (index < excess) {
                    previous = index;
                    cursor = after + excess - previous - 1;
                } else {
                    retained.push([index - excess, before, after]);
                }
            }

            if (cursor && retained[0]?.[0] !== 0) retained.unshift([0, cursor, cursor + 1]);
            line.moves = retained;
            line.entries.splice(0, excess);
            line.entries[0] = (NO_INTERVAL << 16) | (line.entries[0] & 65535);
            this.count -= excess;
        }
    }

    end(wpm) {
        if (!this.active) return;

        if (this.active.lines.length && wpm !== undefined) {
            this.active.wpm = wpm;
            this.active.gameNumber = ++this.completedGames;
            this.dirty = true;
        }
        this.active = null;
    }

    snapshot() {
        return { version: DATA_COLLECTION_VERSION, completedGames: this.completedGames, rounds: this.rounds.map(round => ({
            ...round,
            lines: round.lines.map(line => ({ ...line, entries: encodeEntries(line.entries) })),
        })) };
    }

    save(force = false) {
        const now = performance.now();

        if (!this.dirty || (!force && now - this.lastSave < SAVE_INTERVAL_MS)) return;

        const snapshot = JSON.stringify(this.snapshot());

        this.lastSave = now;
        this.dirty = false;
        try {
            localStorage.setItem(STORAGE_KEY, snapshot);
        } catch {
            // The worker can still analyze in-memory practice.
        }
        this.analyze(snapshot);
    }

    analyze(snapshot) {
        if (this.busy) {
            this.pending = snapshot;
            return;
        }

        try {
            if (!this.worker) {
                this.worker = new Worker(new URL('./practice-worker.js?v=10', import.meta.url), { type: 'module' });
                this.worker.onmessage = ({ data }) => {
                    this.busy = false;
                    if (data.model) {
                        this.onResult(data);
                        try {
                            localStorage.setItem(ANALYSIS_STORAGE_KEY, JSON.stringify({ version: ANALYSIS_VERSION, result: data }));
                        } catch {
                            // The latest result is still available in memory.
                        }
                    }
                    const pending = this.pending;

                    this.pending = null;
                    if (pending) this.analyze(pending);
                };
                this.worker.onerror = () => {
                    this.worker.terminate();
                    this.worker = null;
                    this.busy = false;
                    this.pending = null;
                };
            }
            this.worker.postMessage(snapshot);
            this.busy = true;
        } catch {
            // Saving still works if the browser cannot start a worker.
        }
    }

    reset() {
        this.worker?.terminate();
        this.worker = null;
        this.busy = false;
        this.pending = null;
        this.active = null;
        this.rounds = [];
        this.count = 0;
        this.completedGames = 0;
        this.dirty = false;
        try {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(ANALYSIS_STORAGE_KEY);
        } catch {
            // The in-memory transcript has already been cleared.
        }
    }
}