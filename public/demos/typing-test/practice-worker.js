import { PracticeAccumulator, PracticeSession } from './practice.js?v=10';
import { decodeEntries, NO_INTERVAL } from './transcript.js?v=2';

const GAME_HALF_LIFE = 10;

function replay(round, accumulator, weight, source) {
    const session = new PracticeSession(accumulator, weight, source);
    let clock = 0;
    let cursor = 0;

    for (const [lineIndex, line] of round.lines.entries()) {
        const entries = decodeEntries(line.entries);
        const moves = new Map(line.moves.map(([index, start, end]) => [index, [start, end]]));

        for (const [index, entry] of entries.entries()) {
            const interval = entry >>> 16;
            const key = String.fromCharCode(entry & 65535);
            const [start, end] = moves.get(index) ?? [cursor, cursor + 1];
            const before = { line: lineIndex, cursor: start, text: line.text };
            const nextLine = round.lines[lineIndex + 1];
            const after = end < 0
                ? { line: lineIndex + 1, cursor: -1 - end, text: nextLine.text }
                : { ...before, cursor: end };

            if (start < cursor) session.record('Backspace', clock, { ...before, cursor }, before);
            if (interval === NO_INTERVAL) session.breakTiming();
            else clock += interval;

            session.record(key, clock, before, after);
            cursor = after.cursor;
        }
    }
    session.commit();
}

function analyze(transcript) {
    const accumulator = new PracticeAccumulator();
    const histories = new Map();
    let gameNumber = 0;

    const rounds = transcript.rounds.map(round => {
        const completed = Number.isFinite(round.wpm);

        if (completed) gameNumber = round.gameNumber ?? gameNumber + 1;
        return { round, completed, number: completed ? gameNumber : gameNumber + 1 };
    });
    const latestGame = Math.max(gameNumber, transcript.completedGames ?? 0);

    for (const { round, completed, number } of rounds) {
        const age = Math.max(0, latestGame - number);
        const source = round.wordLimit ?? 0;

        replay(round, accumulator, 2 ** (-age / GAME_HALF_LIFE), source);
        if (!completed) continue;
        if (!histories.has(source)) histories.set(source, []);
        const history = histories.get(source);
        const previous = history.at(-1)?.smoothed;
        const smoothed = previous === undefined ? round.wpm : (previous + round.wpm) / 2;
        history.push({ gameNumber: number, wpm: round.wpm, smoothed });
    }

    return { model: accumulator.model(), historyBySource: Object.fromEntries(
        Array.from(histories, ([source, history]) => [source, history.slice(-40)])
    ) };
}

self.onmessage = ({ data }) => {
    try {
        self.postMessage(analyze(JSON.parse(data)));
    } catch {
        self.postMessage({ error: 'Could not analyze practice transcript' });
    }
};