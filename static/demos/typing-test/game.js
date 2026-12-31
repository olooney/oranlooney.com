import { PRACTICE_COLUMNS, PRACTICE_KEY_ROWS, PRACTICE_SYMBOLS, practiceWeights, samplePracticeIndex } from './practice.js?v=14';
import { PracticeTranscript } from './transcript.js?v=13';
import { GameHistory } from './history.js?v=5';
import { CodeGenerator } from './code-generator.js?v=4';

// --- Gameplay ---
const TITLE = 'Typing Test';
const TICK_RATE = 1000 / 60;
const FRAMES_PER_MINUTE = 60 * 60;
const GAME_OVER_DELAY = 2 * 60;
const PROMPT_THROB_SECONDS = 1.5;
const KEYS_PER_WORD = 5;
const LINE_TARGET_CHARS = 80;
const LINE_FONT_SIZE = 16;
const LINE_FONT = `${LINE_FONT_SIZE}px "SFMono-Regular", Consolas, Menlo, monospace`;
const LINE_TEXT_INSET = 20;
const STREAM_LOOKAHEAD_CHARS = LINE_TARGET_CHARS * 8;
const WPM_BAR_MAX = 200;
const WPM_TICK = 60;
const KEYPRESS_SOUND_CHANNELS = 4;
const KEYPRESS_SOUND_VOLUME = 0.7;
const KEYBOARD_PREVIEW_TEXT = 'The';
const KEYBOARD_PREVIEW_GAPS = [96, 78];
const DING_SOUND_CHANNELS = 2;
const DING_SOUND_VOLUME = 0.75;
const ERROR_SOUND_CHANNELS = 1;
const ERROR_SOUND_VOLUME = 1.0;
const SOUND_MUTED_KEY = 'typerBSoundMuted';
const OPTIONS_KEY = 'typerBOptions';
const SOUND_BUTTON_WIDTH = 132;
const SOUND_BUTTON_HEIGHT = 32;
const SOUND_BUTTON_MARGIN = 16;
const KEYPRESS_SOUNDS = [
    '../whack/resources/dragon-studio-single-key-press-393908.mp3',
    '../whack/resources/freesound_community-mech-keyboard-02-102918.mp3',
    '../whack/resources/koiroylers-keyboard-press-351952.mp3',
];
const CLACKETY_MODULE = './vendor/clackety-0.4.0/dist/index.js';
const CLACKETY_WEBSITE = 'https://clackety.dev/';
const CLACKETY_CREDIT = 'Keyboard sounds courtesy of ';
const DING_SOUND = '../font-wars/resources/sounds/91924__Benboncan__Till_With_Bell.ogg';
const ERROR_SOUND = '../font-wars/resources/sounds/476177__unadamlar__wrong-choice.wav';
const SENTENCE_FILES = Array.from({ length: 20 }, (_, i) => `data/sentences-${String(i + 1).padStart(2, '0')}.txt`);
const COMMON_WORDS_FILE = 'data/common-words.json?v=3';
const HARD_WORDS_FILE = '../font-wars/resources/words.txt';
const WORD_LIMITS = [250, 500, 1000, 2000];
const RECENT_WORD_LIMIT = 5;
const PASSWORD_MIN_LENGTH = 6;
const PASSWORD_MAX_LENGTH = 12;
const PASSWORD_CHAR_GROUPS = [
    'abcdefghijklmnopqrstuvwxyz',
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    '0123456789',
    PRACTICE_SYMBOLS,
];
const PASSWORD_CHARACTERS = PASSWORD_CHAR_GROUPS.join('');
const ZIPF_TOTALS = Array.from({ length: WORD_LIMITS.at(-1) }, (_, index) => 1 / (index + 1));
for (let index = 1; index < ZIPF_TOTALS.length; index++) {
    ZIPF_TOTALS[index] += ZIPF_TOTALS[index - 1];
}
// --- Colors ---
const COLOR_BG = '#ffffff';
const COLOR_TEXT = '#000000';
const COLOR_DIM = '#555555';
const COLOR_INACTIVE = '#888888';
const COLOR_DISABLED_BORDER = '#aaaaaa';
const COLOR_GOOD = '#22cc22';
const COLOR_BAD = '#cc0000';
const COLOR_PANEL = '#eeeeee';
const COLOR_BAR = '#222222';
const COLOR_BAR_EMPTY = '#bbbbbb';
const HIGHLIGHT_ALPHA = 0.5;
const PAUSE_OVERLAY_ALPHA = 0.35;
const MISSING_CHARACTER = ' ';

function hasModifierKey(e) {
    return e.ctrlKey || e.altKey || e.metaKey;
}

function isPrintableKey(e) {
    return e.key.length === 1;
}

function formatDuration(seconds) {
    const whole = Math.round(seconds);
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor(whole / 60) % 60;
    const remainder = whole % 60;
    const wholeMinutes = hours ? `${hours}h ${minutes}m` : `${minutes}m`;

    return remainder ? `${wholeMinutes} ${remainder}s` : wholeMinutes;
}

function formatRate(value) {
    return value === null ? '-' : `${(100 * value).toFixed(1)}%`;
}

function readSoundMuted() {
    try {
        return localStorage.getItem(SOUND_MUTED_KEY) === 'true';
    } catch {
        return false;
    }
}

function writeSoundMuted(muted) {
    savePreference(SOUND_MUTED_KEY, muted);
}

function readSavedOptions() {
    try {
        return JSON.parse(localStorage.getItem(OPTIONS_KEY)) ?? {};
    } catch {
        return {};
    }
}

function writeSavedOptions(values) {
    savePreference(OPTIONS_KEY, values);
}

function savePreference(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // The current selection remains available in memory.
    }
}

function promptThrobAlpha(frame) {
    const period = Math.round(PROMPT_THROB_SECONDS * 1000 / TICK_RATE);
    const phase = (frame % period) / period;
    const eased = 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI);

    return 0.3 + 0.7 * eased;
}

function shuffle(items) {
    const copy = items.slice();

    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy;
}

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function passwordPrompt() {
    const length = PASSWORD_MIN_LENGTH + Math.floor(Math.random() * (PASSWORD_MAX_LENGTH - PASSWORD_MIN_LENGTH + 1));
    const characters = PASSWORD_CHAR_GROUPS.map(randomItem);

    while (characters.length < length) characters.push(randomItem(PASSWORD_CHARACTERS));

    return shuffle(characters).join('');
}

function countWordsWithMistakes(typed, target) {
    const wordPattern = /\S+/g;
    let match;
    let count = 0;

    while ((match = wordPattern.exec(target)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        const typedEnd = Math.min(typed.length, end);

        if (typedEnd <= start) continue;

        if (typed.slice(start, typedEnd) !== target.slice(start, typedEnd)) {
            count++;
        }
    }

    return count;
}

function countAttemptedWords(typed, target) {
    return target.slice(0, typed.length).match(/\S+/g)?.length ?? 0;
}

function completedWordHasMistake(typed, target) {
    const typedLength = typed.length;

    if (typedLength === 0 || (typedLength < target.length && target[typedLength] !== ' ')) {
        return false;
    }

    const wordStart = target.lastIndexOf(' ', typedLength - 1) + 1;

    return typed.slice(wordStart, typedLength) !== target.slice(wordStart, typedLength);
}

function countCreditedCharacters(typed, target) {
    const wordPattern = /\S+/g;
    let match;
    let count = 0;
    let lastEnd = 0;

    while ((match = wordPattern.exec(target)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        const typedEnd = Math.min(typed.length, end);

        if (typed.length > lastEnd) {
            count += Math.max(0, Math.min(typed.length, start) - lastEnd);
        }

        if (typedEnd > start && typed.slice(start, typedEnd) === target.slice(start, typedEnd)) {
            count += typedEnd - start;
        }

        lastEnd = end;
    }

    if (typed.length > lastEnd) {
        count += Math.min(typed.length, target.length) - lastEnd;
    }

    return count;
}

class SoundPool {
    constructor(urls, channels, volume) {
        this.muted = false;
        this.sounds = urls.map((url) => ({
            channels: Array.from({ length: channels }, () => {
                const audio = new Audio(url);

                audio.preload = 'auto';
                audio.volume = volume;
                audio.load();

                return audio;
            }),
            nextChannel: 0,
        }));
    }

    setMuted(muted) {
        this.muted = muted;
    }

    play() {
        if (this.muted) return;

        const sound = this.sounds[Math.floor(Math.random() * this.sounds.length)];
        const audio = sound.channels[sound.nextChannel];

        sound.nextChannel = (sound.nextChannel + 1) % sound.channels.length;
        try {
            audio.currentTime = 0;

            const playResult = audio.play();

            if (playResult) {
                playResult.catch(() => { });
            }
        } catch (e) {
            // Audio playback should never block game input.
        }
    }
}

class KeyboardSounds {
    constructor(classic) {
        this.classic = classic;
        this.previewTimers = [];
    }

    select(pack) {
        this.stopPreview();
        this.keyboard?.destroy().catch(() => { });
        this.keyboard = null;
        this.loading = null;
        this.failed = false;
        this.pack = pack;
        this.preload();
    }

    preload() {
        if (this.muted || this.loading || this.pack === 'classic' || this.pack === 'off' || !this.pack) return;

        const pack = this.pack;
        const loading = import(CLACKETY_MODULE).then(async ({ clackety }) => {
            if (this.loading !== loading) return;

            this.keyboard = clackety({ switch: pack, volume: this.muted ? 0 : KEYPRESS_SOUND_VOLUME });
            await this.keyboard.preload();
        }).catch(() => {
            if (this.loading === loading) this.failed = true;
        });

        this.loading = loading;
    }

    setMuted(muted) {
        this.muted = muted;
        if (muted) this.stopPreview();
        this.classic.setMuted(muted);
        this.keyboard?.setVolume(muted ? 0 : KEYPRESS_SOUND_VOLUME);
        this.preload();
    }

    async preview() {
        this.stopPreview();
        if (this.muted || this.pack === 'off') return;

        const preview = Symbol();
        this.previewToken = preview;

        if (this.loading) await this.loading;
        if (this.previewToken !== preview) return;

        const schedule = (code, phase, delay) => {
            if (delay === 0) this.play(code, phase);
            else this.previewTimers.push(setTimeout(() => this.play(code, phase), delay));
        };
        let time = 0;

        for (const [index, character] of Array.from(KEYBOARD_PREVIEW_TEXT).entries()) {
            const code = `Key${character.toUpperCase()}`;
            const hold = 35 + (index % 3) * 7;

            schedule(code, 'down', time);
            schedule(code, 'up', time + hold);
            time += KEYBOARD_PREVIEW_GAPS[index] ?? 0;
        }
    }

    stopPreview() {
        this.previewToken = null;
        for (const timer of this.previewTimers) clearTimeout(timer);
        this.previewTimers.length = 0;
    }

    play(code, phase = 'down') {
        if (this.muted || this.pack === 'off') return;

        if (this.pack === 'classic' || this.failed) {
            if (phase === 'down') this.classic.play();
        } else if (this.keyboard) {
            void this.keyboard.play(code, phase, 150).catch(() => { });
        }
    }
}

function containsPoint(bounds, x, y) {
    return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
}

function drawCanvasButton(ctx, bounds, label, { selected = false, disabled = false, quiet = false, hovered = false, textInset = 6 } = {}) {
    const { x, y, width, height } = bounds;
    const activeHover = hovered && !disabled;

    ctx.save();
    ctx.fillStyle = selected && !disabled ? (activeHover ? '#292929' : COLOR_TEXT) : (activeHover ? '#f2f2f2' : COLOR_BG);
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = disabled || (quiet && !activeHover) ? COLOR_DISABLED_BORDER : COLOR_TEXT;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    ctx.fillStyle = disabled ? COLOR_INACTIVE : selected ? COLOR_BG : quiet && !activeHover ? COLOR_DIM : COLOR_TEXT;
    ctx.font = quiet ? '14px monospace' : 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = label.split('\n');
    lines.forEach((line, index) => {
        ctx.fillText(line, x + width / 2, y + height / 2 + (index - (lines.length - 1) / 2) * 13, width - 2 * textInset);
    });
    ctx.restore();
}

class CanvasOptions {
    constructor(rows) {
        const saved = readSavedOptions();

        this.rows = rows;
        this.values = Object.fromEntries(rows.map(row => {
            const choice = row.choices.find(option => option.value === saved?.[row.key]);

            return [row.key, choice?.value ?? row.defaultValue ?? row.choices[0].value];
        }));
        this.open = false;
    }

    select(row, value) {
        if (!this.isEnabled(row) || this.values[row.key] === value) return;

        this.values[row.key] = value;
        writeSavedOptions(this.values);
        row.onSelect?.(value);
    }

    isEnabled(row, values = this.values) {
        return !row.when || row.when(values);
    }

    summary(values) {
        return this.rows
            .filter(row => row.summary !== false && this.isEnabled(row, values))
            .map(row => row.choices.find(choice => choice.value === values[row.key]).label)
            .join(' / ');
    }

    layout(ctx) {
        const rows = this.rows;
        const labels = [];
        let top = 110;
        const buttons = rows.flatMap(row => {
            const rowTop = top;
            const disabled = !this.isEnabled(row);
            const buttonWidth = 134;

            labels.push({ text: row.label, y: rowTop + 16, disabled });
            top += row.breakAt ? 94 : 54;

            return row.choices.map((choice, index) => {
                const wrapped = row.breakAt && index >= row.breakAt;
                const column = wrapped ? index - row.breakAt : index;

                return {
                    ...choice,
                    row,
                    disabled,
                    bounds: { x: 222 + column * (buttonWidth + 8), y: rowTop + (wrapped ? 40 : 0), width: buttonWidth, height: 32 },
                };
            });
        });

        const creditX = 222;

        ctx.save();
        ctx.font = '14px monospace';
        const linkX = creditX + ctx.measureText(CLACKETY_CREDIT).width;
        const linkWidth = ctx.measureText(CLACKETY_WEBSITE).width;
        ctx.restore();

        buttons.push({ href: CLACKETY_WEBSITE, creditX, bounds: { x: linkX, y: top - 12, width: linkWidth, height: 20 } });
        buttons.push({ label: 'Done', bounds: { x: 222, y: top + 36, width: 114, height: 32 } });
        return { buttons, labels };
    }

    drawCredit(ctx, button) {
        const { x, y, width, height } = button.bounds;
        const textY = y + height / 2;

        ctx.save();
        ctx.font = '14px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = COLOR_TEXT;
        ctx.fillText(CLACKETY_CREDIT, button.creditX, textY);

        ctx.fillStyle = '#0645ad';
        ctx.fillText(button.href, x, textY);
        ctx.fillRect(x, textY + 7, width, 1);
        ctx.restore();
    }

    draw(ctx, isHovered) {
        const { buttons, labels } = this.layout(ctx);

        ctx.save();
        ctx.fillStyle = COLOR_TEXT;
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 32px monospace';
        ctx.fillText('Options', 56, 66);
        ctx.font = '16px monospace';
        for (const label of labels) {
            ctx.fillStyle = label.disabled ? COLOR_INACTIVE : COLOR_TEXT;
            ctx.fillText(label.text, 56, label.y);
        }
        ctx.restore();

        for (const button of buttons) {
            if (button.href) {
                isHovered(button.bounds);
                this.drawCredit(ctx, button);
                continue;
            }

            const selected = button.row && this.values[button.row.key] === button.value;

            drawCanvasButton(ctx, button.bounds, button.label, {
                selected,
                disabled: button.disabled,
                hovered: !button.disabled && isHovered(button.bounds),
            });
        }
    }

    click(ctx, x, y) {
        const button = this.layout(ctx).buttons.find(item => containsPoint(item.bounds, x, y));

        if (!button || button.disabled) return;
        if (button.href) {
            this.openCredit();
        } else if (button.row) {
            this.select(button.row, button.value);
        } else {
            this.open = false;
            return true;
        }
    }

    openCredit() {
        window.open(CLACKETY_WEBSITE, '_blank', 'noopener,noreferrer');
    }

}

class Game {
    constructor(ctx, width, height) {
        this.ctx = ctx;
        this.width = width;
        this.height = height;
        this.sentences = [];
        this.commonWords = [];
        this.wordLoadError = false;
        this.hardWords = [];
        this.hardWordLoadError = false;
        this.practiceResult = null;
        this.transcript = new PracticeTranscript(result => { this.practiceResult = result; });
        this.history = new GameHistory();
        this.codeGenerator = new CodeGenerator();
        this.options = new CanvasOptions([
            {
                key: 'wordLimit',
                label: 'Text source',
                breakAt: 4,
                choices: [
                    { value: 0, label: 'Sentences' },
                    { value: 'hard-words', label: 'Hard words' },
                    { value: 'passwords', label: 'Passwords' },
                    { value: 'code', label: 'Pseudocode' },
                    ...WORD_LIMITS.map(limit => ({ value: limit, label: `Top ${limit.toLocaleString('en-US')}` })),
                ],
            },
            {
                key: 'distribution',
                label: 'Distribution',
                choices: [
                    { value: 'zipf', label: 'Natural' },
                    { value: 'uniform', label: 'Uniform' },
                    { value: 'dynamic', label: 'Dynamic' },
                ],
                when: ({ wordLimit }) => WORD_LIMITS.includes(wordLimit),
            },
            {
                key: 'minutes',
                label: 'Duration',
                defaultValue: 2,
                choices: [
                    { value: 30 / 60, label: '30 sec' },
                    ...[1, 2, 5].map(minutes => ({ value: minutes, label: `${minutes} min` })),
                ],
            },
            {
                key: 'keyboardSounds',
                label: 'Keyboard Sounds',
                breakAt: 4,
                summary: false,
                choices: [
                    { value: 'classic', label: 'Classic' },
                    { value: 'ibm-buckling-spring', label: 'IBM Buckling\nSpring' },
                    { value: 'novelkeys-cream', label: 'NovelKeys Cream' },
                    { value: 'alps-skcm-blue', label: 'Alps SKCM Blue' },
                    { value: 'everglide-crystal-purple', label: 'Everglide\nCrystal Purple' },
                    { value: 'kailh-box-navy', label: 'Kailh Box Navy' },
                    { value: 'topre', label: 'Topre' },
                    { value: 'off', label: 'Off' },
                ],
                onSelect: pack => {
                    keypressSounds.select(pack);
                    void keypressSounds.preview();
                },
            },
        ]);
        keypressSounds.select(this.options.values.keyboardSounds);
        this.nextGameStartIndex = 0;
        this.loadError = false;
        this.reset();
        this.loadSentences();
        this.loadCommonWords();
        this.loadHardWords();
    }

    async loadCommonWords() {
        try {
            const response = await fetch(COMMON_WORDS_FILE);

            if (!response.ok) throw new Error(`${COMMON_WORDS_FILE} returned ${response.status}`);

            const entries = await response.json();

            if (entries.length < WORD_LIMITS.at(-1)) throw new Error(`${COMMON_WORDS_FILE} is incomplete`);

            this.commonWords = entries.map(([word]) => word);
        } catch {
            this.wordLoadError = true;
        }
    }

    async loadHardWords() {
        try {
            const response = await fetch(HARD_WORDS_FILE);

            if (!response.ok) throw new Error(`${HARD_WORDS_FILE} returned ${response.status}`);

            const text = await response.text();
            const words = text.split('\n').map(line => line.trim()).filter(Boolean);

            if (words.length <= RECENT_WORD_LIMIT) throw new Error(`${HARD_WORDS_FILE} is incomplete`);

            this.hardWords = words;
        } catch {
            this.hardWordLoadError = true;
        }
    }

    randomWord() {
        let word;

        do {
            word = this.sampleWord();
        } while (this.recentWords.includes(word));

        this.recentWords.push(word);
        if (this.recentWords.length > RECENT_WORD_LIMIT) this.recentWords.shift();
        this.targetNextWord = !this.targetNextWord;

        return word;
    }

    sampleWord() {
        const { wordLimit, distribution } = this.roundOptions;

        if (wordLimit === 'hard-words') return randomItem(this.hardWords);
        if (wordLimit === 'passwords') return passwordPrompt();
        if (wordLimit === 'code') {
            this.ctx.save();
            this.ctx.font = LINE_FONT;
            const capacity = Math.floor((this.width - LINE_TEXT_INSET * 2) / this.ctx.measureText('M').width);
            this.ctx.restore();
            return this.codeGenerator.line(Math.max(1, Math.min(LINE_TARGET_CHARS, capacity)));
        }

        if (this.targetNextWord && this.isDynamicRound() && this.practiceResult) {
            const { model } = this.practiceResult;

            if (model !== this.samplingModel) {
                this.samplingModel = model;
                this.practiceCumulative = practiceWeights(this.commonWords, wordLimit, model);
            }

            const excluded = this.recentWords.map(word => this.commonWords.indexOf(word));
            const index = samplePracticeIndex(this.practiceCumulative, Math.random, excluded);

            if (index !== null) return this.commonWords[index];
        }

        const roll = Math.random();

        if (distribution === 'uniform') return this.commonWords[Math.floor(roll * wordLimit)];

        const target = roll * ZIPF_TOTALS[wordLimit - 1];
        let low = 0;
        let high = wordLimit - 1;

        while (low < high) {
            const middle = Math.floor((low + high) / 2);

            if (target < ZIPF_TOTALS[middle]) high = middle;
            else low = middle + 1;
        }

        return this.commonWords[low];
    }

    loadSentences() {
        let failedFiles = 0;

        SENTENCE_FILES.forEach(async (filename) => {
            try {
                const response = await fetch(filename, { cache: 'no-store' });

                if (!response.ok) throw new Error(`${filename} returned ${response.status}`);

                const text = await response.text();
                const sentences = text.split('\n').map(line => line.trim()).filter(Boolean);

                if (sentences.length === 0) throw new Error(`${filename} is empty`);

                this.sentences.push(...shuffle(sentences));
            } catch (e) {
                failedFiles++;

                if (failedFiles === SENTENCE_FILES.length && this.sentences.length === 0) {
                    this.loadError = true;
                }
            }
        });
    }

    reset() {
        this.transcript.end();
        this.transcript.save();
        this.samplingModel = null;
        this.options.open = false;
        this.analysisOpen = false;
        this.confirmPracticeReset = false;
        this.frame = 0;
        this.playFrames = 0;
        this.roundOptions = { ...this.options.values };
        this.gameFrames = Math.round(this.roundOptions.minutes * FRAMES_PER_MINUTE);
        this.recentWords = [];
        this.targetNextWord = false;
        this.timerStarted = false;
        this.titleScreen = true;
        this.gameOver = false;
        this.paused = false;
        this.gameOverFrame = 0;
        this.startIndex = 0;
        this.streamText = '';
        this.streamSentenceIndexes = [];
        this.streamNextSentenceIndex = 0;
        this.lineStart = 0;
        this.typedLine = '';
        this.completedCorrectChars = 0;
        this.keystrokeErrors = 0;
        this.keyAttempts = 0;
        this.completedWordAttempts = 0;
        this.incorrectWords = 0;
        this.finalWpm = 0;
        this.previousHighScore = 0;
        this.newHighScore = false;
    }

    startGame() {
        if (!this.sourceStatus().ready) return;

        keypressSounds.stopPreview();
        this.reset();
        this.titleScreen = false;
        this.transcript.start(this.roundOptions.wordLimit, Math.round(this.roundOptions.minutes * 60));
        this.startIndex = this.nextGameStartIndex;
        this.streamNextSentenceIndex = this.startIndex;
        this.ensureStreamLength(0);
    }

    sentenceAt(sentenceIndex) {
        return this.sentences[((sentenceIndex % this.sentences.length) + this.sentences.length) % this.sentences.length];
    }

    appendSentenceToStream() {
        const sentenceIndex = this.streamNextSentenceIndex;
        const sentence = this.roundOptions.wordLimit ? this.randomWord() : this.sentenceAt(sentenceIndex);

        if (this.streamText.length > 0) {
            this.streamText += this.roundOptions.wordLimit === 'code' ? '\n' : ' ';
            this.streamSentenceIndexes.push(sentenceIndex - 1);
        }

        this.streamText += sentence;
        this.streamSentenceIndexes.push(...Array.from({ length: sentence.length }, () => sentenceIndex));
        this.streamNextSentenceIndex++;
    }

    ensureStreamLength(fromIndex) {
        const targetLength = fromIndex + STREAM_LOOKAHEAD_CHARS;

        while (this.streamText.length < targetLength) {
            this.appendSentenceToStream();
        }
    }

    skipSpaces(index) {
        this.ensureStreamLength(index);

        while (index < this.streamText.length && (this.streamText[index] === ' ' || this.streamText[index] === '\n')) {
            index++;
        }

        return index;
    }

    lineRangeFrom(start) {
        start = this.skipSpaces(start);
        this.ensureStreamLength(start);

        if (this.roundOptions.wordLimit === 'code') {
            const end = this.streamText.indexOf('\n', start);

            return { start, end, text: this.streamText.slice(start, end) };
        }

        const wordPattern = /\S+/g;
        wordPattern.lastIndex = start;

        let end = start;
        let match;

        while ((match = wordPattern.exec(this.streamText)) !== null) {
            const wordStart = match.index;
            const wordEnd = wordStart + match[0].length;

            if (wordStart !== start && wordEnd - start > LINE_TARGET_CHARS) break;

            end = wordEnd;
        }

        return {
            start,
            end,
            text: this.streamText.slice(start, end),
        };
    }

    visibleLines() {
        const current = this.lineRangeFrom(this.lineStart);
        const next = this.lineRangeFrom(current.end);

        return { current, next };
    }

    isDynamicRound() {
        return WORD_LIMITS.includes(this.roundOptions.wordLimit) && this.roundOptions.distribution === 'dynamic';
    }

    finishGame() {
        const lines = this.visibleLines();

        this.gameOver = true;
        this.paused = false;
        this.gameOverFrame = this.frame;
        const characters = this.creditedCharacters(lines.current.text);
        const duration = this.activeSeconds();
        const { wordLimit, distribution } = this.roundOptions;

        this.finalWpm = this.computeWpm(characters, duration);
        this.incorrectWords += countWordsWithMistakes(this.typedLine, lines.current.text);
        const game = { timestamp: new Date().toISOString(), duration, seconds: this.gameFrames * 60 / FRAMES_PER_MINUTE,
            wordLimit, distribution: WORD_LIMITS.includes(wordLimit) ? distribution : null, characters, wpm: this.finalWpm,
            keyAttempts: this.keyAttempts, keyErrors: this.keystrokeErrors,
            wordAttempts: this.completedWordAttempts + countAttemptedWords(this.typedLine, lines.current.text), wordErrors: this.incorrectWords };
        if (!this.isDynamicRound()) {
            this.previousHighScore = this.history.best(game);
            this.newHighScore = this.finalWpm > this.previousHighScore;
        }
        this.history.add(game);
        this.transcript.end(this.finalWpm);
        this.transcript.save(true);

        if (!this.roundOptions.wordLimit) {
            this.nextGameStartIndex = this.firstFreshSentenceIndex(lines.next.end);
        }
    }

    firstFreshSentenceIndex(visibleEnd) {
        let lastDisplayedSentenceIndex = this.startIndex;

        for (let i = this.lineStart; i < visibleEnd; i++) {
            if (this.streamText[i] !== ' ') {
                lastDisplayedSentenceIndex = Math.max(lastDisplayedSentenceIndex, this.streamSentenceIndexes[i]);
            }
        }

        return lastDisplayedSentenceIndex + 1;
    }

    advanceLine() {
        const lines = this.visibleLines();
        const wordErrors = countWordsWithMistakes(this.typedLine, lines.current.text);

        this.incorrectWords += wordErrors;
        this.completedWordAttempts += countAttemptedWords(this.typedLine, lines.current.text);
        this.completedCorrectChars += countCreditedCharacters(this.typedLine, lines.current.text);
        this.lineStart = lines.next.start;
        this.typedLine = '';
        this.ensureStreamLength(this.lineStart);
        dingSound.play();
    }

    currentWordRange(text) {
        const cursor = this.typedLine.length;
        const start = text.lastIndexOf(' ', Math.max(cursor - 1, 0)) + 1;
        const space = text.indexOf(' ', cursor);

        return {
            start,
            end: space === -1 ? text.length : space,
        };
    }

    completeCurrentWord(text) {
        const range = this.currentWordRange(text);
        const wasMistyped = this.typedLine.length >= range.end && completedWordHasMistake(this.typedLine, text);

        this.typedLine += MISSING_CHARACTER.repeat(Math.max(range.end - this.typedLine.length, 0));

        const isMistyped = completedWordHasMistake(this.typedLine, text);

        if (isMistyped && !wasMistyped) {
            errorSound.play();
        }

        return {
            isMistyped,
            isLastWord: range.end === text.length,
        };
    }

    hasErroneousSpace(range) {
        return this.typedLine.slice(range.start, range.end).includes(MISSING_CHARACTER);
    }

    nextWordFirstCharacter(text, range) {
        if (range.end < text.length) {
            return text[range.end + 1];
        }

        return this.visibleLines().next.text[0];
    }

    jumpToNextWord(text, range, key) {
        if (range.end === text.length) {
            this.advanceLine();
            this.typedLine = key;
            return;
        }

        const nextWordStart = range.end + 1;

        this.typedLine += MISSING_CHARACTER.repeat(nextWordStart - this.typedLine.length) + key;
    }

    advanceWord(text) {
        const completed = this.completeCurrentWord(text);

        if (completed.isLastWord) {
            this.advanceLine();
        } else {
            this.typedLine += ' ';
        }
    }

    activeSeconds() {
        return Math.min(this.playFrames, this.gameFrames) * 60 / FRAMES_PER_MINUTE;
    }

    creditedCharacters(text = this.visibleLines().current.text) {
        return this.completedCorrectChars + countCreditedCharacters(this.typedLine, text);
    }

    computeWpm(characters = this.creditedCharacters(), duration = this.activeSeconds()) {
        return Math.round(characters / KEYS_PER_WORD * 60 / Math.max(duration, 1));
    }

    timeLeftFrames() {
        return Math.max(this.gameFrames - this.playFrames, 0);
    }

    currentErrorCount() {
        return countWordsWithMistakes(this.typedLine, this.visibleLines().current.text);
    }

    displayErrorCount() {
        return this.incorrectWords + this.currentErrorCount();
    }

    pauseGame() {
        if (this.titleScreen || this.gameOver || this.paused) return;

        this.paused = true;
        this.transcript.breakTiming();
        this.transcript.save();
    }

    resumeGame() {
        if (!this.paused) return;

        this.paused = false;
    }

    update() {
        this.frame++;

        if (this.titleScreen || this.gameOver || this.paused) return;

        if (!this.timerStarted) return;

        this.playFrames++;

        if (this.playFrames >= this.gameFrames) {
            this.finishGame();
        }
    }

    drawBackground() {
        this.ctx.fillStyle = COLOR_BG;
        this.ctx.fillRect(0, 0, this.width, this.height);
    }

    drawConfiguration(values, y) {
        this.ctx.save();
        this.ctx.font = '18px monospace';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillStyle = COLOR_INACTIVE;
        this.ctx.fillText(this.options.summary(values), this.width / 2, y);
        this.ctx.restore();
    }

    drawCenteredTitle(title, prompt) {
        this.ctx.save();

        const bigFont = Math.min(this.width / 8, this.height / 4);
        const smallFont = bigFont * 0.35;

        this.ctx.font = `bold ${bigFont}px monospace`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.fillText(title, this.width / 2, this.height / 2 - bigFont * 0.4);

        this.ctx.font = `${smallFont}px monospace`;
        this.ctx.fillStyle = COLOR_DIM;
        this.ctx.globalAlpha = promptThrobAlpha(this.frame);
        this.ctx.fillText(prompt, this.width / 2, this.height / 2 + bigFont * 0.6);

        this.ctx.restore();
        this.drawConfiguration(this.options.values, this.height / 2 + bigFont * 1.1);
    }

    drawHud() {
        const wpm = this.gameOver ? this.finalWpm : this.computeWpm();
        const secondsLeft = Math.ceil(this.timeLeftFrames() / 60);
        const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
        const secs = String(secondsLeft % 60).padStart(2, '0');
        const wordErrors = this.gameOver ? this.incorrectWords : this.displayErrorCount();
        const barX = 48;
        const barW = this.width - barX * 2;
        const barH = 10;
        const wpmBarY = this.height - 78;
        const timeBarY = this.height - 54;
        const textY = this.height - 12;
        const timeFraction = this.gameOver ? 0 : this.timeLeftFrames() / this.gameFrames;
        const wpmFraction = Math.min(wpm / WPM_BAR_MAX, 1);
        const tickX = barX + barW * (WPM_TICK / WPM_BAR_MAX);
        const wpmText = `WPM: ${String(wpm).padEnd(3, ' ')}`;
        const timeText = `TIME: ${mins}:${secs}`;
        const errorText = `ERRORS: ${this.keystrokeErrors}/${wordErrors}`;

        this.ctx.save();

        this.ctx.fillStyle = COLOR_BAR_EMPTY;
        this.ctx.fillRect(barX, wpmBarY, barW, barH);
        this.ctx.fillStyle = COLOR_BAR;
        this.ctx.fillRect(barX, wpmBarY, Math.round(barW * wpmFraction), barH);
        this.ctx.fillStyle = '#d4d4d4';
        this.ctx.fillRect(Math.round(tickX) - 1, wpmBarY - 4, 2, barH + 8);

        this.ctx.fillStyle = COLOR_BAR_EMPTY;
        this.ctx.fillRect(barX, timeBarY, barW, barH);
        this.ctx.fillStyle = COLOR_BAR;
        this.ctx.fillRect(barX, timeBarY, Math.round(barW * timeFraction), barH);

        this.ctx.font = 'bold 22px monospace';
        this.ctx.textBaseline = 'bottom';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.textAlign = 'left';
        this.ctx.fillText(wpmText, barX, textY);
        this.ctx.textAlign = 'center';
        this.ctx.fillText(timeText, this.width / 2, textY);
        this.ctx.textAlign = 'right';
        this.ctx.fillText(errorText, this.width - barX, textY);

        this.ctx.restore();
    }

    fillHighlight(color, x, y, width, height) {
        this.ctx.save();
        this.ctx.globalAlpha = HIGHLIGHT_ALPHA;
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, width, height);
        this.ctx.restore();
    }

    drawLetterErrorHighlights(line, typed, start, end, x, y, fontSize) {
        let letterX = x;

        for (let i = start; i < end; i++) {
            const expected = line[i];
            const actual = typed[i];
            const letterWidth = this.ctx.measureText(expected).width;

            if (actual !== expected) {
                // show actual mistyped character above the line
                this.ctx.save();
                this.ctx.fillStyle = COLOR_BAD;
                this.ctx.fillText(actual, letterX, y-fontSize-3);
                this.ctx.restore();

                // red highlight around individual error
                this.fillHighlight(COLOR_BAD, letterX, y - 2, letterWidth, fontSize + 2);
            }

            letterX += letterWidth;
        }
    }

    drawTextLine(line, typed, x, y, active) {
        const fontSize = LINE_FONT_SIZE;
        const lineHeight = fontSize * 1.4;
        const halfLetter = this.ctx.measureText('M').width / 2;
        const tokens = [];
        const pattern = /\S+|\s+/g;
        let match;

        while ((match = pattern.exec(line)) !== null) {
            tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length });
        }

        this.ctx.save();
        this.ctx.font = LINE_FONT;
                        
        this.ctx.textBaseline = 'top';

        let cursorX = x;
        let cursorY = y;
        const maxX = this.width - x;

        for (const token of tokens) {
            const tokenWidth = this.ctx.measureText(token.text).width;
            const isSpace = /^\s+$/.test(token.text);

            if (!isSpace && cursorX + tokenWidth > maxX && cursorX > x) {
                cursorX = x;
                cursorY += lineHeight;
            }

            if (!isSpace && active && typed.length >= token.end) {
                const typedToken = typed.slice(token.start, token.end);
                const isCorrect = typedToken === token.text;

                this.fillHighlight(isCorrect ? COLOR_GOOD : COLOR_BAD, cursorX - halfLetter, cursorY - 2, tokenWidth + halfLetter * 2, fontSize + 2);

                if (!isCorrect) {
                    this.drawLetterErrorHighlights(line, typed, token.start, token.end, cursorX, cursorY, fontSize);
                }
            } else if (!isSpace && active && typed.length > token.start) {
                const end = Math.min(typed.length, token.end);

                this.drawLetterErrorHighlights(line, typed, token.start, end, cursorX, cursorY, fontSize);
            }

            this.ctx.fillStyle = active ? COLOR_TEXT : COLOR_INACTIVE;
            this.ctx.fillText(token.text, cursorX, cursorY);
            cursorX += tokenWidth;
        }

        if (active) {
            const cursor = this.cursorPositionForText(line, typed.length, x, y, fontSize, lineHeight);

            this.ctx.fillStyle = COLOR_TEXT;
            this.ctx.fillRect(Math.round(cursor.x), cursor.y + 1, 1, fontSize);
        }

        this.ctx.restore();
    }

    cursorPositionForText(line, charIndex, x, y, fontSize, lineHeight) {
        this.ctx.save();
        this.ctx.font = LINE_FONT;

        const maxX = this.width - x;
        let cursorX = x;
        let cursorY = y;
        let index = 0;
        const pattern = /\S+|\s+/g;
        let match;

        while ((match = pattern.exec(line)) !== null) {
            const token = match[0];
            const tokenWidth = this.ctx.measureText(token).width;
            const isSpace = /^\s+$/.test(token);

            if (!isSpace && cursorX + tokenWidth > maxX && cursorX > x) {
                cursorX = x;
                cursorY += lineHeight;
            }

            for (let i = 0; i < token.length; i++) {
                if (index === charIndex) {
                    this.ctx.restore();
                    return { x: cursorX, y: cursorY };
                }
                cursorX += this.ctx.measureText(token[i]).width;
                index++;
            }
        }

        this.ctx.restore();
        return { x: cursorX, y: cursorY };
    }

    drawGame() {
        const lines = this.visibleLines();
        const panelX = 0;
        const panelY = 70;
        const panelW = this.width - panelX * 2;
        const panelH = 76;
        const textInset = LINE_TEXT_INSET;

        this.ctx.save();
        this.ctx.fillStyle = COLOR_PANEL;
        this.ctx.fillRect(panelX, panelY, panelW, panelH);
        this.ctx.restore();

        this.drawTextLine(lines.current.text, this.typedLine, panelX + textInset, panelY + textInset, true);
        this.drawTextLine(lines.next.text, '', panelX + textInset, panelY + textInset + 24, false);
    }

    drawGameOver() {
        this.ctx.save();

        const scoreFont = 28;
        const scoreBoxRight = this.width / 2 + 160;
        let y = this.height / 2 - scoreFont * 2.4;
        const framesSinceOver = this.frame - this.gameOverFrame;

        this.drawConfiguration(this.roundOptions, y - 48);

        this.ctx.font = `${scoreFont}px monospace`;
        this.ctx.textAlign = 'right';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.fillText(`WPM: ${this.finalWpm}`, scoreBoxRight, y);
        y += scoreFont * 1.4;
        this.ctx.fillText(`KEY ERRORS: ${this.keystrokeErrors}`, scoreBoxRight, y);
        y += scoreFont * 1.4;
        this.ctx.fillText(`WORD ERRORS: ${this.incorrectWords}`, scoreBoxRight, y);
        y += scoreFont * 1.4;
        if (!this.isDynamicRound()) {
            this.ctx.fillStyle = COLOR_DIM;
            this.ctx.fillText(`PREVIOUS BEST: ${this.previousHighScore}`, scoreBoxRight, y);
        }

        if (this.newHighScore) {
            y += scoreFont * 1.6;
            this.ctx.fillStyle = COLOR_GOOD;
            this.ctx.fillText('NEW HIGH SCORE!', scoreBoxRight, y);
        }

        if (framesSinceOver >= GAME_OVER_DELAY) {
            this.ctx.font = `${scoreFont * 0.9}px monospace`;
            this.ctx.fillStyle = COLOR_DIM;
            this.ctx.globalAlpha = promptThrobAlpha(framesSinceOver);
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Press space to restart', this.width / 2, this.height - 32);
        }

        this.ctx.restore();
    }

    analysisButtonBounds() {
        return { ...this.soundButtonBounds(), x: SOUND_BUTTON_MARGIN };
    }

    isRoundInProgress() {
        return !this.titleScreen && !this.gameOver;
    }

    canViewAnalysis() {
        return !this.isRoundInProgress() && (this.history.games.length > 0 || this.transcript.count > 0 || this.transcript.busy);
    }

    resetPracticeBounds() {
        return { x: this.width - 132, y: this.height - 36, width: 116, height: 26 };
    }

    analysisTabs() {
        const labels = ['Stats', 'Progress', 'Keyboard', 'Other Factors'];
        const width = 124;
        const gap = 8;
        const left = (this.width - labels.length * width - (labels.length - 1) * gap) / 2;

        return labels.map((label, index) => ({ label, x: left + index * (width + gap), y: 60, width, height: 22 }));
    }

    drawAnalysisTabs() {
        const tabs = this.analysisTabs();
        const bottom = tabs[0].y + tabs[0].height - 1;
        const margin = SOUND_BUTTON_MARGIN;

        this.ctx.save();
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.fillRect(margin, bottom, this.width - 2 * margin, 1);
        for (const tab of tabs) {
            const { label, x, y, width, height } = tab;
            const selected = this.analysisTab === label;
            const hovered = !selected && this.isControlHovered(tab);

            if (hovered) {
                this.ctx.fillStyle = '#f2f2f2';
                this.ctx.fillRect(x, y, width, height - 1);
            }
            if (selected) {
                this.ctx.strokeStyle = COLOR_TEXT;
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
                this.ctx.fillStyle = COLOR_BG;
                this.ctx.fillRect(x + 1, bottom, width - 2, 1);
            }
            this.ctx.fillStyle = selected || hovered ? COLOR_TEXT : COLOR_DIM;
            this.ctx.font = selected ? 'bold 14px monospace' : '14px monospace';
            this.ctx.fillText(label, x + width / 2, y + height / 2);
        }
        this.ctx.restore();
    }

    progressSourceButtons() {
        const choices = this.options.rows.find(row => row.key === 'wordLimit').choices;
        const step = Math.min(108, Math.floor((this.width - 32) / choices.length));
        const left = (this.width - choices.length * step + 4) / 2;

        return choices.map((choice, index) => ({ ...choice, x: left + index * step, y: 100, width: step - 4, height: 24 }));
    }

    drawPracticeTrend(history) {
        const left = 90;
        const right = this.width - 36;
        const top = 150;
        const bottom = this.height - 85;

        this.ctx.font = '14px monospace';
        this.ctx.fillStyle = COLOR_DIM;
        if (!history.length) {
            this.ctx.fillText('No completed games', this.width / 2, (top + bottom) / 2);
            return;
        }

        let lowest = Infinity;
        let highest = -Infinity;
        let bestIndex = 0;
        for (const [index, { wpm, smoothed }] of history.entries()) {
            lowest = Math.min(lowest, wpm, smoothed);
            highest = Math.max(highest, wpm, smoothed);
            if (wpm > history[bestIndex].wpm) bestIndex = index;
        }

        const minimum = Math.max(0, Math.floor(lowest / 5) * 5 - 5);
        const maximum = Math.ceil(highest / 5) * 5 + 5;
        const lastIndex = history.length - 1;
        const yAt = value => bottom - (value - minimum) / (maximum - minimum) * (bottom - top);
        const xAt = index => lastIndex ? left + index / lastIndex * (right - left) : (left + right) / 2;

        this.ctx.fillStyle = '#e5e5e5';
        for (let tick = 1; tick <= 3; tick++) {
            const y = Math.round(top + tick * (bottom - top) / 4);

            this.ctx.fillRect(left, y, right - left, 1);
        }
        this.ctx.fillStyle = COLOR_DIM;
        this.ctx.fillRect(left, top, 1, bottom - top + 1);
        for (let tick = 0; tick <= 4; tick++) {
            this.ctx.fillRect(left - 5, Math.round(top + tick * (bottom - top) / 4), 5, 1);
        }

        this.ctx.strokeStyle = '#888888';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        history.forEach((point, index) => {
            const x = xAt(index);

            if (index === 0) this.ctx.moveTo(x, yAt(point.smoothed));
            else this.ctx.lineTo(x, yAt(point.smoothed));
        });
        this.ctx.stroke();
        let hoveredIndex = -1;
        let nearestDistance = 64;
        const drawPoint = (point, index, color) => {
            const x = xAt(index);
            const y = yAt(point.wpm);

            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 3, 0, Math.PI * 2);
            this.ctx.fill();
            if (this.pointer) {
                const distance = (this.pointer.x - x) ** 2 + (this.pointer.y - y) ** 2;

                if (distance < nearestDistance) {
                    hoveredIndex = index;
                    nearestDistance = distance;
                }
            }
        };
        history.forEach((point, index) => {
            if (index !== bestIndex) drawPoint(point, index, COLOR_TEXT);
        });
        drawPoint(history[bestIndex], bestIndex, COLOR_GOOD);
        this.ctx.fillStyle = COLOR_DIM;
        this.ctx.textAlign = 'left';
        if (lastIndex) this.ctx.fillText('Game 1', left, bottom + 17);
        this.ctx.textAlign = lastIndex ? 'right' : 'center';
        this.ctx.fillText(`Game ${history.length}`, xAt(lastIndex), bottom + 17);
        this.ctx.textAlign = 'right';
        this.ctx.fillText(`${maximum} WPM`, left - 10, top);
        this.ctx.fillText(`${minimum} WPM`, left - 10, bottom);
        if (hoveredIndex !== -1) {
            const game = history[hoveredIndex];
            const date = new Date(game.timestamp).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

            this.drawTooltip([
                `Game ${hoveredIndex + 1}: ${date}`,
                `Duration: ${formatDuration(game.duration)}`,
                `WPM: ${game.wpm}`,
                `Key error rate: ${formatRate(game.keyAttempts ? game.keyErrors / game.keyAttempts : null)}`,
                `Word error rate: ${formatRate(game.wordAttempts ? game.wordErrors / game.wordAttempts : null)}`,
            ].join('\n'), this.pointer.x, this.pointer.y);
        }
    }

    drawPracticeBar(x, y, effect, { maximum = 0.4, centerline = true, heightLimit = 10, width = 24 } = {}) {
        if (effect?.score && maximum > 0) {
            const height = Math.min(Math.abs(effect.score) / maximum, 1) * heightLimit;

            this.ctx.fillStyle = effect.score < 0 ? '#a8dfaf' : '#f4b3b3';
            this.ctx.fillRect(x - width / 2, effect.score < 0 ? y - height : y, width, height);
        }
        if (centerline) {
            this.ctx.fillStyle = COLOR_DISABLED_BORDER;
            this.ctx.fillRect(x - width / 2, y, width, 1);
        }
    }

    practiceKeyboardItems(effects) {
        const left = 64;
        const top = 113;
        const step = 49;
        const stagger = [-step, 24, 38, 62];
        const items = [];

        PRACTICE_KEY_ROWS.forEach((keys, row) => {
            const y = top + row * 56;

            for (const [column, key] of keys.entries()) {
                const paired = Array.isArray(key);
                const label = paired ? key.join('') : key.toUpperCase();
                const base = paired ? key[0] : key;
                const x = left + column * step + stagger[row];

                items.push({ letter: label, name: label, effect: effects[`key:${base}`],
                    bounds: { x, y, width: 44, height: 48 } });
            }

            items.push({ name: ['Number row', 'Top letter row', 'Home row', 'Bottom row'][row], effect: effects[`row:${row}`],
                guide: { x: left + stagger[row] + 22, y: y + 24 },
                bounds: { x: 734, y, width: 32, height: 48 } });
        });

        const summaryStagger = stagger[3] + 10;

        for (const [slot, [base]] of PRACTICE_KEY_ROWS[0].entries()) {
            const column = PRACTICE_COLUMNS.findIndex(keys => keys.startsWith(base));
            if (column === -1) continue;

            const center = left + summaryStagger + (slot - 1) * step + 22;

            items.push({ name: `Column ${slot}`, effect: effects[`column:${column}`],
                guide: { x: left + stagger[0] + slot * step + 22, y: top + 24 },
                bounds: { x: center - 10, y: top + 224, width: 20, height: 42 } });
        }

        const columns = items.filter(item => item.name.startsWith('Column '));
        for (const [name, group] of [['Left hand', columns.slice(0, 5)], ['Right hand', columns.slice(5)]]) {
            const start = group[0].bounds.x;
            const last = group.at(-1).bounds;
            const end = last.x + last.width;
            let count = 0;
            let weight = 0;
            let weightedScore = 0;

            for (const { effect } of group) {
                if (!effect) continue;

                count += effect.count;
                weight += effect.weight;
                weightedScore += effect.weight * effect.score;
            }

            items.push({ name, brace: { start, end, y: 386 }, effect: weight > 0 ? { count, weight, score: weightedScore / weight } : null,
                bounds: { x: (start + end) / 2 - 30, y: 404, width: 60, height: 40 } });
        }

        for (const item of items) {
            if (!item.effect || item.effect.weight < 18 || (item.letter && item.effect.contexts < 3)) item.effect = null;
        }

        return items;
    }

    drawPracticeKeyboard(effects) {
        const items = this.practiceKeyboardItems(effects);
        const maximum = Math.max(0, ...items.map(item => Math.abs(item.effect?.score ?? 0)));
        const heightLimit = 20;

        this.ctx.strokeStyle = '#e3e3e3';
        this.ctx.fillStyle = this.ctx.strokeStyle;
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        for (const { guide, bounds } of items) {
            if (!guide) continue;

            const centerX = bounds.x + bounds.width / 2;
            const centerY = bounds.y + bounds.height / 2;

            if (guide.y === centerY) {
                const start = Math.round(Math.min(guide.x, centerX));
                const end = Math.round(Math.max(guide.x, centerX));

                this.ctx.fillRect(start, Math.round(centerY), end - start, 1);
            } else {
                this.ctx.moveTo(centerX, centerY);
                this.ctx.lineTo(guide.x, guide.y);
            }
        }
        this.ctx.stroke();

        this.ctx.font = '16px monospace';
        this.ctx.textAlign = 'center';
        for (const { letter, effect, bounds, brace } of items) {
            const { x, y, width, height } = bounds;
            const centerX = x + width / 2;
            const centerY = y + height / 2;

            if (letter) {
                this.ctx.fillStyle = COLOR_BG;
                this.ctx.fillRect(x, y, width, height);
                this.ctx.strokeStyle = COLOR_BAR_EMPTY;
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
            }
            if (brace) this.drawPracticeHandBrace(brace);
            this.drawPracticeBar(centerX, centerY, effect, { maximum, heightLimit,
                centerline: !letter, width: brace ? 40 : Math.min(24, width - 6) });
            if (letter) {
                this.ctx.fillStyle = COLOR_DIM;
                this.ctx.fillText(letter, centerX, centerY);
            }
        }

        this.drawHoveredPracticeTooltip(items);
    }

    drawPracticeHandBrace({ start, end, y }) {
        const center = (start + end) / 2;

        this.ctx.strokeStyle = '#d4d4d4';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(start, y);
        this.ctx.bezierCurveTo(start, y + 6, start + 4, y + 6, start + 10, y + 6);
        this.ctx.lineTo(center - 10, y + 6);
        this.ctx.bezierCurveTo(center - 4, y + 6, center, y + 6, center, y + 12);
        this.ctx.bezierCurveTo(center, y + 6, center + 4, y + 6, center + 10, y + 6);
        this.ctx.lineTo(end - 10, y + 6);
        this.ctx.bezierCurveTo(end - 4, y + 6, end, y + 6, end, y);
        this.ctx.stroke();
    }

    drawHoveredPracticeTooltip(items) {
        if (this.pointer) {
            const { x, y } = this.pointer;
            const item = items.find(item => item.effect && containsPoint(item.bounds, x, y));

            if (item) this.drawPracticeTooltip(item, x, y);
        }
    }

    drawPracticeTooltip({ name, effect, unit = 'keystroke', seconds }, x, y) {
        const percent = 100 * Math.expm1(effect.score);
        const lines = [name, `${percent >= 0 ? '+' : ''}${percent.toFixed(1)}% time`];
        if (unit) lines.push(`${effect.count} ${unit}${effect.count === 1 ? '' : 's'}`);
        if (seconds !== undefined) lines.push(`Time spent: ${formatDuration(seconds)}`);

        this.drawTooltip(lines.join('\n'), x, y);
    }

    drawTooltip(label, x, y) {
        this.ctx.font = '14px monospace';
        this.ctx.textAlign = 'left';

        const lines = label.split('\n');
        const width = Math.max(...lines.map(line => this.ctx.measureText(line).width)) + 16;
        const height = 24 + (lines.length - 1) * 18;
        const left = Math.min(x + 12, this.width - width - 12);
        const top = Math.max(0, y - height - 6);

        this.ctx.fillStyle = COLOR_BG;
        this.ctx.fillRect(left, top, width, height);
        this.ctx.strokeStyle = COLOR_DIM;
        this.ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);
        this.ctx.fillStyle = COLOR_TEXT;
        lines.forEach((line, index) => this.ctx.fillText(line, left + 8, top + 12 + index * 18));
    }

    drawPracticeOtherFactors(model) {
        const shiftItems = [['letters', 'Capitalized'], ['numbers', 'Number Symbols'], ['symbols', 'Alternate Symbols']]
            .map(([group, label]) => {
                const shifted = model.effects[`shift:${group}:true`];
                const unshifted = model.effects[`shift:${group}:false`];
                const effect = shifted && unshifted && { ...shifted,
                    score: shifted.score - unshifted.score, weight: Math.min(shifted.weight, unshifted.weight) };

                return [label, effect];
            });
        const letterPairs = Object.entries(model.effects)
            .filter(([feature, effect]) => feature.startsWith('pair:') && effect.weight >= 5)
            .sort((left, right) => left[1].score - right[1].score)
            .map(([feature, effect]) => [feature.slice(5).toUpperCase(), effect]);
        const fastest = letterPairs.filter(([, effect]) => effect.score < 0).slice(0, 10);
        const slowest = letterPairs.filter(([, effect]) => effect.score > 0).reverse().slice(0, 10);
        const sources = this.options.rows.find(row => row.key === 'wordLimit').choices;
        const { allTime } = this.history.stats();
        const sourceItems = sources.map(({ label, value }) => [label, model.effects[`source:${value}`],
            allTime.bySource.get(value)?.duration ?? 0]);
        const columns = [
            { x: 40, label: 'Position in word', unit: null, items: ['first', 'middle', 'last'].map(value => [value, model.effects[`position:${value}`]]) },
            { x: 230, label: 'Word length', unit: null, items: ['short', 'medium', 'long'].map(value => [value, model.effects[`size:${value}`]]) },
            { x: 400, label: 'Text source', items: sourceItems, barOffset: 115 },
            { x: 560, label: 'Fastest', items: fastest, unit: 'pair', minimumWeight: 5, barOffset: 57, rowHeight: 24 },
            { x: 680, label: 'Slowest', items: slowest, unit: 'pair', minimumWeight: 5, barOffset: 57, rowHeight: 24 },
            { x: 40, y: 285, label: 'Shift', items: shiftItems, unit: null, barOffset: 170 },
        ];
        const items = [];

        this.ctx.textAlign = 'left';
        this.ctx.font = 'bold 15px monospace';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Letter pairs', 655, 122);
        this.ctx.textAlign = 'left';
        for (const column of columns) {
            this.ctx.font = 'bold 15px monospace';
            this.ctx.fillStyle = COLOR_TEXT;
            const top = column.y ?? 150;

            this.ctx.fillText(column.label, column.x, top);
            this.ctx.font = '14px monospace';
            if (!column.items.length) this.ctx.fillText('Not enough data', column.x, top + 33, 108);
            const rowHeight = column.rowHeight ?? 28;

            column.items.forEach(([label, effect, seconds], index) => {
                const y = top + 33 + index * rowHeight;
                const visibleEffect = effect?.weight >= (column.minimumWeight ?? 18) ? effect : null;

                this.ctx.fillStyle = COLOR_DIM;
                this.ctx.fillText(label, column.x, y);
                const barOffset = column.barOffset ?? 130;

                this.drawPracticeBar(column.x + barOffset, y, visibleEffect);
                items.push({ name: `${column.label}: ${label}`, effect: visibleEffect, unit: column.unit, seconds,
                    bounds: { x: column.x, y: y - rowHeight / 2, width: barOffset + 20, height: rowHeight } });
            });
        }
        this.drawHoveredPracticeTooltip(items);
    }

    drawAnalysisLoading() {
        const center = this.width / 2;
        const middle = (this.height + 82) / 2;

        this.ctx.strokeStyle = COLOR_BAR_EMPTY;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(center, middle - 18, 13, 0, Math.PI * 2);
        this.ctx.stroke();
        const angle = performance.now() / 180;

        this.ctx.strokeStyle = COLOR_DIM;
        this.ctx.beginPath();
        this.ctx.arc(center, middle - 18, 13, angle, angle + Math.PI * 0.7);
        this.ctx.stroke();
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.font = 'bold 16px monospace';
        this.ctx.fillText('Analyzing data...', center, middle + 15);
    }

    drawPracticeStats() {
        const { today, allTime } = this.history.stats();
        const integer = value => value === null ? '-' : value.toLocaleString('en-US', { maximumFractionDigits: 0 });
        const rows = [
            ['Time spent', stats => formatDuration(stats.duration)],
            ['Keystrokes', stats => integer(stats.characters)],
            ['Average WPM', stats => integer(stats.average)],
            ['Best WPM', stats => integer(stats.best)],
            ['Key error rate', stats => formatRate(stats.keyRate)],
            ['Word error rate', stats => formatRate(stats.wordRate)],
        ];
        const columns = [[468, 'Today', today], [676, 'All time', allTime]];

        this.ctx.textAlign = 'right';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.font = 'bold 16px monospace';
        for (const [x, label] of columns) this.ctx.fillText(label, x, 135);
        this.ctx.fillStyle = COLOR_DISABLED_BORDER;
        this.ctx.fillRect(100, 154, 576, 1);
        this.ctx.font = '16px monospace';
        rows.forEach(([label, format], index) => {
            const y = 179 + index * 34;

            this.ctx.textAlign = 'left';
            this.ctx.fillStyle = COLOR_DIM;
            this.ctx.fillText(label, 100, y);
            this.ctx.textAlign = 'right';
            this.ctx.fillStyle = COLOR_TEXT;
            for (const [x, , stats] of columns) this.ctx.fillText(format(stats), x, y);
        });
        this.drawSourceTimeShares(columns, 179 + rows.length * 34, formatDuration, formatRate, integer);
    }

    drawSourceTimeShares(columns, centerY, duration, rate, integer) {
        const shades = [0, 25, 50, 75, 12.5, 37.5, 62.5, 87.5];
        const choices = this.options.rows.find(row => row.key === 'wordLimit').choices;

        const width = 152;
        const height = 14;
        const y = centerY - height / 2;
        let tooltip;

        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = COLOR_DIM;
        this.ctx.fillText('Top text sources', 100, centerY);
        for (const [right, , stats] of columns) {
            if (!stats.duration) {
                this.ctx.textAlign = 'right';
                this.ctx.fillStyle = COLOR_DIM;
                this.ctx.fillText('-', right, centerY);
                continue;
            }

            let x = right - width;
            let elapsed = 0;
            for (const [index, { value, label }] of choices.entries()) {
                const source = stats.bySource.get(value);
                if (!source?.duration) continue;

                const seconds = source.duration;
                elapsed += seconds;
                const end = right - width + Math.round(width * elapsed / stats.duration);
                if (end === x) continue;

                const shade = shades[index];
                this.ctx.fillStyle = `rgb(${shade}%, ${shade}%, ${shade}%)`;
                this.ctx.fillRect(x, y, end - x, height);
                if (this.pointer && this.pointer.x < end && containsPoint({ x, y, width: end - x, height }, this.pointer.x, this.pointer.y)) {
                    tooltip = [
                        `${label}: ${duration(seconds)} (${rate(seconds / stats.duration)})`,
                        `Average WPM: ${integer(source.average)}`,
                        `Key error rate: ${rate(source.keyRate)}`,
                        `Word error rate: ${rate(source.wordRate)}`,
                    ].join('\n');
                }
                x = end;
            }
        }
        if (tooltip) this.drawTooltip(tooltip, this.pointer.x, this.pointer.y);
    }

    drawAnalysis() {
        const model = this.practiceResult?.model;
        const center = this.width / 2;

        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.drawAnalysisTabs();

        if (this.analysisTab === 'Stats') {
            this.drawPracticeStats();
        } else if (this.analysisTab === 'Progress') {
            for (const button of this.progressSourceButtons()) {
                this.drawButton(button, button.label, { selected: this.progressSource === button.value, textInset: 4 });
            }
            this.drawPracticeTrend(this.history.progress(this.progressSource));
        } else if (this.transcript.busy) {
            this.drawAnalysisLoading();
        } else if (this.analysisTab === 'Keyboard') {
            this.drawPracticeKeyboard(model?.effects ?? {});
            if (!this.transcript.busy && !Object.keys(model?.effects ?? {}).length) {
                this.ctx.font = '14px monospace';
                this.ctx.fillStyle = COLOR_DIM;
                this.ctx.fillText('Collecting data', center, 420);
            }
        } else if (model && Object.keys(model.effects).length) {
            this.drawPracticeOtherFactors(model);
        } else if (!this.transcript.busy) {
            this.ctx.textAlign = 'center';
            this.ctx.font = '16px monospace';
            this.ctx.fillStyle = COLOR_DIM;
            this.ctx.fillText('Collecting data', center, 250);
        }

        this.ctx.restore();
        if (this.transcript.count) this.drawButton(this.resetPracticeBounds(), this.confirmPracticeReset ? 'Confirm Reset' : 'Reset Data', {
            quiet: !this.confirmPracticeReset,
        });
    }

    openAnalysis() {
        if (!this.canViewAnalysis()) return;

        this.confirmPracticeReset = false;
        this.analysisTab = 'Stats';
        this.progressSource = this.options.values.wordLimit;
        this.analysisOpen = true;
    }

    drawPauseOverlay() {
        this.ctx.save();

        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.globalAlpha = PAUSE_OVERLAY_ALPHA;
        this.ctx.fillRect(0, 0, this.width, this.height);
        this.ctx.globalAlpha = 1;

        const boxWidth = Math.min(this.width - 96, 420);
        const boxHeight = 120;
        const boxX = (this.width - boxWidth) / 2;
        const boxY = (this.height - boxHeight) / 2;

        this.ctx.fillStyle = COLOR_BG;
        this.ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
        this.ctx.strokeStyle = COLOR_TEXT;
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxWidth - 1, boxHeight - 1);

        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.font = 'bold 30px monospace';
        this.ctx.fillText('Paused', this.width / 2, boxY + 42);
        this.ctx.font = '20px monospace';
        this.ctx.fillStyle = COLOR_TEXT;
        this.ctx.fillText('Press space to resume', this.width / 2, boxY + 82);

        this.ctx.restore();
    }

    soundButtonBounds() {
        return {
            x: this.width - SOUND_BUTTON_WIDTH - SOUND_BUTTON_MARGIN,
            y: SOUND_BUTTON_MARGIN,
            width: SOUND_BUTTON_WIDTH,
            height: SOUND_BUTTON_HEIGHT,
        };
    }

    drawSoundToggle(muted) {
        this.drawButton(this.soundButtonBounds(), muted ? 'Unmute Sound' : 'Mute Sound');
    }

    isSoundToggleAt(x, y) {
        return containsPoint(this.soundButtonBounds(), x, y);
    }

    optionsButtonBounds() {
        const bounds = this.soundButtonBounds();

        return { ...bounds, x: bounds.x - bounds.width - 8 };
    }

    sourceStatus() {
        switch (this.options.values.wordLimit) {
            case 0:
                return { ready: this.sentences.length > 0, failed: this.loadError, name: 'sentences' };
            case 'hard-words':
                return { ready: this.hardWords.length > 0, failed: this.hardWordLoadError, name: 'hard words' };
            case 'passwords':
            case 'code':
                return { ready: true };
            default:
                return { ready: this.commonWords.length > 0, failed: this.wordLoadError, name: 'words' };
        }
    }

    titlePrompt() {
        const { ready, failed, name } = this.sourceStatus();

        if (failed) return `Could not load ${name}`;
        return ready ? 'Press space to start' : `Loading ${name}...`;
    }

    openOptions() {
        this.analysisOpen = false;
        if (this.options.open) return;

        this.optionsBefore = { ...this.options.values };
        this.resumeAfterOptions = this.isRoundInProgress() && !this.paused;
        this.pauseGame();
        this.options.open = true;
    }

    returnFromOptions(done) {
        if (this.options.open) return;

        const values = this.options.values;
        const changed = this.options.rows.some(row => values[row.key] !== this.optionsBefore[row.key]
            && (!this.isRoundInProgress() || (row.summary !== false && this.options.isEnabled(row, values))));

        keypressSounds.stopPreview();
        if (done && changed) this.reset();
        else if (this.resumeAfterOptions) this.resumeGame();
    }

    clickOptions(x, y) {
        if ((!this.options.open || this.analysisOpen || this.isRoundInProgress()) && containsPoint(this.analysisButtonBounds(), x, y)) {
            if (this.isRoundInProgress()) this.reset();
            else if (this.analysisOpen) this.analysisOpen = false;
            else this.openAnalysis();
            return;
        }

        if ((!this.options.open || this.analysisOpen) && containsPoint(this.optionsButtonBounds(), x, y)) {
            this.openOptions();
            return;
        }

        if (this.analysisOpen) {
            const tab = this.analysisTabs().find(bounds => containsPoint(bounds, x, y));
            const source = this.analysisTab === 'Progress'
                && this.progressSourceButtons().find(bounds => containsPoint(bounds, x, y));

            if (tab) {
                if (this.analysisTab === tab.label) return;

                this.analysisTab = tab.label;
                this.confirmPracticeReset = false;
            } else if (source) {
                this.progressSource = source.value;
                this.confirmPracticeReset = false;
            } else if (this.transcript.count && containsPoint(this.resetPracticeBounds(), x, y)) {
                if (this.confirmPracticeReset) {
                    this.transcript.reset();
                    this.practiceResult = null;
                }
                this.confirmPracticeReset = !this.confirmPracticeReset;
            } else {
                this.confirmPracticeReset = false;
            }
        } else if (this.options.open) {
            this.returnFromOptions(this.options.click(this.ctx, x, y));
        }
    }

    isControlHovered(bounds) {
        const hovered = this.pointer && containsPoint(bounds, this.pointer.x, this.pointer.y);

        if (hovered) this.hoveringControl = true;
        return hovered;
    }

    drawButton(bounds, label, options = {}) {
        drawCanvasButton(this.ctx, bounds, label, { ...options, hovered: !options.disabled && this.isControlHovered(bounds) });
    }

    draw() {
        this.hoveringControl = false;
        this.drawBackground();

        if (this.analysisOpen) {
            this.drawAnalysis();
        } else if (this.options.open) {
            this.options.draw(this.ctx, bounds => this.isControlHovered(bounds));
        } else if (this.titleScreen) {
            this.drawCenteredTitle(TITLE, this.titlePrompt());
        } else if (this.gameOver) {
            this.drawGameOver();
        } else {
            this.drawGame();
            this.drawHud();

            if (this.paused) {
                this.drawPauseOverlay();
            }
        }

        const playing = this.isRoundInProgress();
        const primaryLabel = playing ? 'Start Over' : this.analysisOpen ? 'Back' : 'View Analysis';

        if (!this.options.open || this.analysisOpen || playing) {
            this.drawButton(this.analysisButtonBounds(), primaryLabel, {
                disabled: !playing && !this.analysisOpen && !this.canViewAnalysis(),
            });
        }

        if (!this.options.open || this.analysisOpen) {
            this.drawButton(this.optionsButtonBounds(), 'Options');
        }
        this.drawSoundToggle(soundMuted);
    }

    keydown(e) {
        if (e.key === 'Escape' && e.repeat) return;

        if (this.analysisOpen || this.options.open) {
            if (e.key !== 'Escape' || hasModifierKey(e)) return;

            e.preventDefault();
            if (this.analysisOpen) {
                this.analysisOpen = false;
            } else {
                this.options.open = false;
                this.returnFromOptions(false);
            }
            return;
        }

        const wordBackspace = e.key === 'Backspace' && !e.metaKey && !e.shiftKey && !e.isComposing
            && ((e.ctrlKey && !e.altKey) || (e.altKey && !e.ctrlKey && /^Mac/.test(navigator.platform)));

        if (hasModifierKey(e) && !(wordBackspace && this.isRoundInProgress())) return;

        if (this.paused) {
            if (e.key !== ' ') return;

            e.preventDefault();
            this.resumeGame();
            return;
        }

        if (this.titleScreen) {
            if (e.key === ' ') {
                e.preventDefault();
                this.startGame();
            }
            return;
        }

        if (this.gameOver) {
            const framesSinceOver = this.frame - this.gameOverFrame;

            if (e.key === ' ') {
                e.preventDefault();
                if (framesSinceOver >= GAME_OVER_DELAY) {
                    this.startGame();
                }
            }
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            this.pauseGame();
            return;
        }

        const track = !e.isComposing && (isPrintableKey(e) || e.key === 'Enter');
        const before = track && this.practicePosition();

        this.typeKey(e, wordBackspace);
        if (track) this.transcript.record(e.key === 'Enter' ? '\r' : e.key, e.timeStamp, before, this.practicePosition());
        else if (e.isComposing) this.transcript.breakTiming();
    }

    practicePosition() {
        return { line: this.lineStart, cursor: this.typedLine.length, text: this.visibleLines().current.text };
    }

    typeKey(e, wordBackspace = false) {
        if (e.key === 'Backspace') {
            e.preventDefault();
            this.typedLine = wordBackspace ? this.typedLine.replace(/\S*\s*$/, '') : this.typedLine.slice(0, -1);
            return;
        }

        const currentText = this.visibleLines().current.text;

        if (e.key === 'Enter') {
            e.preventDefault();

            if (this.currentWordRange(currentText).end === currentText.length) {
                this.timerStarted = true;
                this.advanceWord(currentText);
            }
            return;
        }

        if (!isPrintableKey(e)) return;

        e.preventDefault();
        this.keyAttempts++;

        const range = this.currentWordRange(currentText);
        const nextWordFirstCharacter = this.nextWordFirstCharacter(currentText, range);

        if (this.hasErroneousSpace(range) && e.key === nextWordFirstCharacter) {
            this.timerStarted = true;
            this.jumpToNextWord(currentText, range, e.key);
            keypressSounds.play(e.code);
            return;
        }

        if (this.typedLine.length >= range.end) {
            this.timerStarted = true;

            if (e.key === ' ') {
                if (range.end === currentText.length) {
                    this.advanceLine();
                } else {
                    this.typedLine += ' ';
                    keypressSounds.play(e.code);
                }
            } else {
                this.keystrokeErrors++;
                errorSound.play();
            }
            return;
        }

        if (e.key !== currentText[this.typedLine.length]) {
            this.keystrokeErrors++;
        }

        const typedLine = this.typedLine + e.key;

        if (completedWordHasMistake(typedLine, currentText)) {
            errorSound.play();
        } else {
            keypressSounds.play(e.code);
        }

        this.timerStarted = true;
        this.typedLine = typedLine;
    }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keypressSounds = new KeyboardSounds(new SoundPool(KEYPRESS_SOUNDS, KEYPRESS_SOUND_CHANNELS, KEYPRESS_SOUND_VOLUME));
const dingSound = new SoundPool([DING_SOUND], DING_SOUND_CHANNELS, DING_SOUND_VOLUME);
const errorSound = new SoundPool([ERROR_SOUND], ERROR_SOUND_CHANNELS, ERROR_SOUND_VOLUME);
let soundMuted = readSoundMuted();

keypressSounds.setMuted(soundMuted);
dingSound.setMuted(soundMuted);
errorSound.setMuted(soundMuted);

const game = new Game(ctx, canvas.clientWidth, canvas.clientHeight);
if (new URLSearchParams(location.search).has('debug')) {
    globalThis.typerBGame = game;
}

function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
}

document.addEventListener('keydown', (e) => {
    game.keydown(e);
});
canvas.addEventListener('pointermove', (e) => {
    game.pointer = e.pointerType === 'touch' ? null : canvasPoint(e);
});
canvas.addEventListener('pointerleave', () => {
    game.pointer = null;
});
canvas.addEventListener('click', (e) => {
    const { x, y } = canvasPoint(e);

    if (!game.isSoundToggleAt(x, y)) {
        game.clickOptions(x, y);
        return;
    }

    soundMuted = !soundMuted;
    keypressSounds.setMuted(soundMuted);
    dingSound.setMuted(soundMuted);
    errorSound.setMuted(soundMuted);
    writeSoundMuted(soundMuted);
});
window.addEventListener('blur', () => game.pauseGame());
window.addEventListener('pagehide', () => game.transcript.save());
window.setInterval(() => game.transcript.save(), 10000);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        game.pauseGame();
    }
});

let lastTime = performance.now();
let accumulator = 0;

function mainLoop(now) {
    const delta = now - lastTime;

    lastTime = now;
    accumulator += delta;

    while (accumulator >= TICK_RATE) {
        game.update();
        accumulator -= TICK_RATE;
    }

    game.draw();
    const cursor = game.hoveringControl ? 'pointer' : '';
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
    requestAnimationFrame(mainLoop);
}

requestAnimationFrame(mainLoop);