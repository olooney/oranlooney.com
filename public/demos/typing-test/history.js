const HISTORY_KEY = 'typing-test-games-v1';
const KEYS_PER_WORD = 5;

function scoreKey({ wordLimit, distribution, seconds }) {
    const source = typeof wordLimit === 'number' && wordLimit ? `${wordLimit}-${distribution}` : wordLimit || 'sentences';
    const duration = seconds < 60 ? `${seconds}s` : seconds / 60;

    return `${duration}-${source}`;
}

function summarize(games, bySource = true) {
    const totals = { duration: 0, characters: 0, best: null, average: null, keyRate: null, wordRate: null };
    const groups = new Map();
    let scoredSeconds = 0;
    let keyAttempts = 0;
    let keyErrors = 0;
    let wordAttempts = 0;
    let wordErrors = 0;

    for (const game of games) {
        totals.duration += game.duration;
        if (bySource) {
            if (!groups.has(game.wordLimit)) groups.set(game.wordLimit, []);
            groups.get(game.wordLimit).push(game);
        }
        totals.best = Math.max(totals.best ?? 0, game.wpm);
        totals.characters += game.characters;
        scoredSeconds += game.duration;
        keyAttempts += game.keyAttempts;
        keyErrors += game.keyErrors;
        wordAttempts += game.wordAttempts;
        wordErrors += game.wordErrors;
    }

    if (scoredSeconds) totals.average = totals.characters / KEYS_PER_WORD * 60 / scoredSeconds;
    if (keyAttempts) totals.keyRate = keyErrors / keyAttempts;
    if (wordAttempts) totals.wordRate = wordErrors / wordAttempts;
    totals.words = totals.characters / KEYS_PER_WORD;
    if (bySource) totals.bySource = new Map(Array.from(groups, ([source, rounds]) => [source, summarize(rounds, false)]));
    return totals;
}

export class GameHistory {
    constructor() {
        this.games = [];

        try {
            const stored = JSON.parse(localStorage.getItem(HISTORY_KEY));

            if (Array.isArray(stored?.games)) {
                this.games = stored.games.filter(game => Number.isFinite(game?.characters));
                if (this.games.length !== stored.games.length || Object.hasOwn(stored, 'legacyBests')) this.save();
            }
        } catch {
            // History remains available in memory if storage fails.
        }

    }

    save() {
        try {
            localStorage.setItem(HISTORY_KEY, JSON.stringify({ games: this.games }));
        } catch {
            // Keep recording for the current page if browser storage is full or unavailable.
        }
    }

    add(game) {
        this.games.push(game);
        this.summary = null;
        this.histories = null;
        this.save();
    }

    best(configuration) {
        const key = scoreKey(configuration);
        let best = 0;

        for (const game of this.games) {
            if (scoreKey(game) === key) best = Math.max(best, game.wpm);
        }
        return best;
    }

    stats(now = new Date()) {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();

        if (this.summary?.start !== start) {
            const today = this.games.filter(game => {
                const timestamp = Date.parse(game.timestamp);

                return timestamp >= start && timestamp < end;
            });
            this.summary = { start, today: summarize(today), allTime: summarize(this.games) };
        }
        return this.summary;
    }

    progress(source) {
        this.histories ??= new Map();
        if (!this.histories.has(source)) {
            const history = [];
            let smoothed;

            for (const game of this.games) {
                if (game.wordLimit !== source) continue;

                const { wpm } = game;
                smoothed = smoothed === undefined ? wpm : (smoothed + wpm) / 2;
                history.push({ ...game, smoothed });
            }
            this.histories.set(source, history);
        }
        return this.histories.get(source);
    }
}