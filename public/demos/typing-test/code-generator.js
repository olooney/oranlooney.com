// ES module. Supply a random function returning values in [0, 1).
// new CodeGenerator().line() or new CodeGenerator(Math.random, true).line()
// Repeated entries encode probabilities. Patterns are practice text.
const WORDS = 'user id name count total index value key item list map node tree parent child buffer stream token auth config error result status request response handler cache queue event data max min size offset limit path file line char byte hash seed state store query filter row column table policy quote rate premium client server retry timeout url schema field parse load save next prev get set is has new old temp raw safe async lazy default'.split(' ');
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = LOWER.toUpperCase();
const DIGITS = '0123456789';
const SYMBOLS = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
const MIN_LINE = 30;
const MAX_LINE = 120;
const MAX_DEPTH = 3;
const HARD_KEYS = "`~1234567890-=!@#$%^&*()_+[{}]\\|:;'\",<.>/?yghpb";
const HARD_MODE_LETTERS = "acdefijklmnoqrstuvwxzACDEFIJKLMNOQRSTUVWXZ";
const HARD_KEY_WEIGHTS = [
    1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1,
    1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];
const QUOTES = ["'", "\"", "`"];
const ESCAPES = [
    "\\n", "\\n", "\\n", "\\n", "\\n", "\\t", "\\t", "\\r\\n", "\\\\", "\\0", "\\x1b[0m", "\\x00",
    "\\u00e9", "\\u{1F600}", "\\b", "\\f", "\\v", "\\r",
];
const FORMATS = [
    "%s", "%d", "%.2f", "%-10s", "%x", "%%", "%(name)s", "{}", "{:?}", "{0}", "{:>8}", "{name}",
    "{:#?}", "{:08.3}",
];
const CONSTANTS = [
    "None", "None", "null", "null", "undefined", "true", "false", "True", "False", "nullptr", "NULL",
    "self", "this", "Self", "NaN", "Infinity", "0", "1", "-1", "0.0", "1e-9", "255", "''", "\"\"", "[]",
    "{}", "()", "_", "Ok(())", "Err(e)", "Some(x)", "Default::default()", "std::ptr::null()",
    "ptr::null_mut()", "Vec::new()", "new Map()", "dict()", "Number.MAX_SAFE_INTEGER", "sys.maxsize",
    "u64::MAX", "i32::MIN", "f64::EPSILON", "0xFF", "0xDEADBEEF", "'\\0'", "b'\\n'",
];
const TYPES = [
    "i32", "u8", "u64", "usize", "f64", "bool", "str", "&str", "&'a str", "String", "int", "float",
    "Any", "number", "string", "Self", "*const u8", "*mut T", "&mut T", "&[u8]", "&mut [i32]", "char *",
    "const char*", "void **", "int*", "*mut c_void",
];
const PTRS = ["p", "ptr", "buf", "node", "head", "tail", "argv", "ctx", "dst", "src", "out"];
const ASSIGN = [
    "=", "+=", "-=", "*=", "/=", "%=", "**=", "//=", "&=", "|=", "^=", "<<=", ">>=", "??=", "||=",
    "&&=", ":=",
];
const BINARY = [
    "+", "-", "*", "/", "%", "**", "//", "==", "!=", "===", "!==", "<", ">", "<=", ">=", "&&", "||",
    "&", "|", "^", "<<", ">>", ">>>", "??", "@",
];
const MATH_OPS = ["+", "+", "-", "-", "*", "*", "/", "/", "%", "**", "//", "<<", ">>", ">>>", "&", "|", "^"];
const MATH_NAMES = [
    "x", "y", "z", "n", "i", "j", "k", "dx", "dy", "t", "a", "b", "lo", "hi", "mid", "rate", "total",
    "count", "width", "height", "Math.PI", "math.pi", "math.e", "f64::EPSILON", "std::f64::consts::PI",
    "Number.EPSILON", "np.inf",
];
const MATH_FUNCS = [
    "Math.sqrt", "Math.abs", "Math.floor", "Math.round", "math.log2", "math.exp", "math.ceil", "abs",
    "int", "float", "np.sum", "np.mean", "f64::sqrt", "f64::ln",
];
const MATH_FUNCS2 = ["Math.max", "Math.min", "Math.pow", "math.hypot", "math.atan2", "pow", "divmod", "np.dot"];
const COMMENTS = [
    "// {}", "# {}", "/* {} */", "/// {}", "//! {}", "/** {} */", "// TODO: {}", "# FIXME: {}",
    "<!-- {} -->", "// @ts-ignore", "// @ts-expect-error", "# type: ignore[{}]", "# noqa: E501",
    "# noqa: F401,E731", "# pragma: no cover", "# pylint: disable=W0212",
    "// eslint-disable-line no-console", "// prettier-ignore", "/* istanbul ignore next */",
    "// NOLINT(*-magic-numbers)", "// $FlowFixMe[prop-missing]", "// SAFETY: !{}.is_null()",
];
const COMPARE_OPS = ["<", ">", "<=", ">=", "==", "!=", "==="];
const UNARY_OPS = ["-", "-", "!", "!", "~", "&", "&", "&mut ", "*", "*", "**", "&*", "!!", "--", "++"];
const SECRET_SUFFIXES = ["KEY", "SECRET", "TOKEN", "PASSWORD", "SALT", "API_KEY"];
const FAIL_VALUES = ["NULL", "nullptr", "-1", "false", "None", "Err(e)", "-EINVAL"];
const DERIVES = ["Debug", "Clone", "Copy", "PartialEq", "Eq", "Hash", "Default", "Serialize"];
const NUMBER_SUFFIXES = ["u8", "i32", "u64", "usize", "f64", "n", "j"];
const REGEXES = [
    "^\\d+$",
    "^-?\\d+$",
    "^-?\\d*\\.\\d+$",
    "^[+-]?\\d+(\\.\\d+)?$",
    "^[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?$",
    "^0[xX][0-9a-fA-F]+$",
    "^0b[01]+$",
    "^0o[0-7]+$",
    "^\\d{1,3}(,\\d{3})*(\\.\\d+)?$",
    "^\\$\\d+(\\.\\d{2})?$",
    "^\\d+%$",
    "^[1-9]\\d*$",
    "^(0|[1-9]\\d*)$",
    "\\d+",
    "\\s+",
    "\\S+",
    "\\w+",
    "\\W+",
    "\\b\\w+\\b",
    "^\\s+|\\s+$",
    "\\s{2,}",
    "[^\\x00-\\x7F]",
    "[\\r\\n]+",
    "\\r?\\n",
    "^$",
    "^.*$",
    ".*?",
    "(?i)hello",
    "^[\\w.+-]+@[\\w-]+\\.[\\w.-]+$",
    "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
    "^\\S+@\\S+\\.\\S+$",
    "^https?://[^\\s/$.?#]\\S*$",
    "^(https?|ftp)://[^\\s/$.?#]\\S*$",
    "https?://(www\\.)?[-\\w@:%+.~#=]{1,256}\\.[a-z]{2,6}",
    "^www\\.[\\w-]+\\.[a-z]{2,}$",
    "^([a-z0-9-]+\\.)+[a-z]{2,}$",
    "^[a-z0-9-]{1,63}$",
    "[?&]([^=&#]+)=([^&#]*)",
    "#([\\w-]+)$",
    "^/api/v\\d+/",
    "^/users/(\\d+)/?$",
    "^/posts/(?P<slug>[\\w-]+)/$",
    "^/(?<lang>[a-z]{2})/",
    ":(\\w+)",
    "\\{(\\w+)\\}",
    "^mailto:",
    "^data:([\\w/+]+);base64,",
    "^[\\w-]+\\.(jpg|jpeg|png|gif)$",
    "\\.(js|ts|tsx|jsx)$",
    "\\.py[cod]?$",
    "^.*\\.rs$",
    "^\\.env(\\..*)?$",
    "(?i)\\.(exe|dll|bat)$",
    "^(\\d{1,3}\\.){3}\\d{1,3}$",
    "^((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)$",
    "^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$",
    "^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$",
    ":(\\d{2,5})$",
    "^localhost(:\\d+)?$",
    "^10\\.\\d+\\.\\d+\\.\\d+$",
    "^192\\.168\\.\\d+\\.\\d+$",
    "^[\\w.-]+:\\d+$",
    "^\\d{3}-\\d{3}-\\d{4}$",
    "^\\(\\d{3}\\) \\d{3}-\\d{4}$",
    "^\\+?1?[-. ]?\\(?\\d{3}\\)?[-. ]?\\d{3}[-. ]?\\d{4}$",
    "^\\+\\d{1,3} \\d{4,14}$",
    "^\\+[1-9]\\d{1,14}$",
    "^\\d{3}\\.\\d{3}\\.\\d{4}$",
    "^(\\+44|0)7\\d{9}$",
    "^\\d{10}$",
    "x(\\d{1,5})$",
    "^\\d{5}(-\\d{4})?$",
    "^[A-Z]\\d[A-Z] ?\\d[A-Z]\\d$",
    "^[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}$",
    "^\\d{3}-\\d{2}-\\d{4}$",
    "^\\d{2}-\\d{7}$",
    "^[A-Z]{2}\\d{2}[A-Z0-9]{11,30}$",
    "^4\\d{12}(\\d{3})?$",
    "^5[1-5]\\d{14}$",
    "^3[47]\\d{13}$",
    "^\\d{4}[- ]?\\d{4}[- ]?\\d{4}[- ]?\\d{4}$",
    "^\\d{3,4}$",
    "^[A-HJ-NPR-Z0-9]{17}$",
    "^97[89]\\d{10}$",
    "^\\d{9}[\\dX]$",
    "^[A-Z]{3}$",
    "^POL-\\d{6}$",
    "^Q-\\d{4}-\\d{5}$",
    "^[A-Z]{3}-\\d{3,5}$",
    "^#\\d+$",
    "^[A-Z]+-\\d+$",
    "^\\d{4}-\\d{2}-\\d{2}$",
    "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$",
    "^\\d{2}/\\d{2}/\\d{4}$",
    "^(0?[1-9]|1[0-2])/(0?[1-9]|[12]\\d|3[01])/\\d{2,4}$",
    "^\\d{1,2}:\\d{2}$",
    "^([01]\\d|2[0-3]):[0-5]\\d$",
    "^([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d$",
    "^(1[0-2]|0?[1-9]):[0-5]\\d ?[AaPp][Mm]$",
    "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?(Z|[+-]\\d{2}:\\d{2})$",
    "^(19|20)\\d{2}$",
    "^Q[1-4] \\d{4}$",
    "^P(\\d+Y)?(\\d+M)?(\\d+D)?$",
    "^\\d+(ms|s|m|h|d)$",
    "^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$",
    "^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\\b",
    "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}$",
    "^(?=.*[A-Z])(?=.*[!@#$%^&*]).{12,}$",
    "^(?=.*\\d)(?=.*[^\\w\\s]).{8,64}$",
    "[!@#$%^&*(),.?\":{}|<>]",
    "^[^\\s]{8,}$",
    "(.)\\1{2,}",
    "^[A-Za-z0-9+/]+={0,2}$",
    "^[A-Za-z0-9_-]+$",
    "^[\\w-]+\\.[\\w-]+\\.[\\w-]*$",
    "^Bearer\\s+(\\S+)$",
    "^Basic [A-Za-z0-9+/=]+$",
    "^sk-[A-Za-z0-9]{32,}$",
    "^ghp_[A-Za-z0-9]{36}$",
    "^AKIA[0-9A-Z]{16}$",
    "^[a-f0-9]{32}$",
    "^[a-f0-9]{40}$",
    "^[a-f0-9]{64}$",
    "^\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}$",
    "-----BEGIN [A-Z ]+-----",
    "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    "^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$",
    "<script\\b[^>]*>",
    "(?i)(union|select|drop)\\s",
    "\\.\\./",
    "[<>&'\"]",
    "%[0-9A-Fa-f]{2}",
    "&(amp|lt|gt|quot|#39);",
    "&#x?[0-9a-fA-F]+;",
    "^[a-z][a-zA-Z0-9]*$",
    "^[A-Z][a-zA-Z0-9]*$",
    "^[a-z]+(_[a-z]+)*$",
    "^[A-Z]+(_[A-Z]+)*$",
    "^[a-z]+(-[a-z]+)*$",
    "^[_a-zA-Z$][\\w$]*$",
    "^[a-zA-Z_]\\w*$",
    "([a-z])([A-Z])",
    "(?<!^)(?=[A-Z])",
    "_([a-z])",
    "^#[0-9a-fA-F]{3}$",
    "^#([0-9a-fA-F]{3}){1,2}$",
    "^#[0-9a-fA-F]{8}$",
    "^rgba?\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+",
    "^hsl\\(\\d+, ?\\d+%, ?\\d+%\\)$",
    "^\\d+(px|em|rem|%|vh|vw)$",
    "^v?\\d+\\.\\d+\\.\\d+$",
    "^(\\d+)\\.(\\d+)\\.(\\d+)(-[\\w.]+)?(\\+[\\w.]+)?$",
    "^[~^]?\\d+(\\.\\d+){0,2}$",
    "^>=?\\d+(\\.\\d+)*$",
    "^\\s*//.*$",
    "^\\s*#.*$",
    "/\\*[\\s\\S]*?\\*/",
    "^\\s*$",
    "^\\s*import\\s+(\\w+)",
    "^from\\s+([\\w.]+)\\s+import",
    "^\\s*def\\s+(\\w+)\\(",
    "^\\s*fn\\s+(\\w+)",
    "^\\s*(pub\\s+)?struct\\s+(\\w+)",
    "^\\s*class\\s+(\\w+)",
    "^\\s*(export\\s+)?function\\s+(\\w+)",
    "\\bTODO\\b|\\bFIXME\\b",
    "console\\.log\\(.*\\);?",
    "\\$\\{([^}]+)\\}",
    "\\{\\{\\s*(\\w+)\\s*\\}\\}",
    "\\{(\\d+)\\}",
    "%(\\w+)s",
    "%[sdif]",
    "<(\\w+)[^>]*>(.*?)</\\1>",
    "<[^>]+>",
    "<!--[\\s\\S]*?-->",
    "^<\\?xml",
    "\"([^\"\\\\]|\\\\.)*\"",
    "'([^'\\\\]|\\\\.)*'",
    "`[^`]*`",
    "\\[([^\\]]+)\\]\\(([^)]+)\\)",
    "^#{1,6}\\s+(.*)$",
    "^\\s*[-*+]\\s+",
    "^\\s*\\d+\\.\\s+",
    "\\*\\*(.+?)\\*\\*",
    "^>\\s?",
    "^```(\\w+)?$",
    "^---$",
    "^\\[(\\w+)\\]$",
    "^(\\w+)\\s*=\\s*(.*)$",
    "^export\\s+(\\w+)=(.*)$",
    "^([A-Z_]+)=(.*)$",
    "\\$([A-Z_][A-Z0-9_]*)",
    "\\$\\{(\\w+)(:-[^}]*)?\\}",
    "^#!/usr/bin/env\\s+(\\w+)",
    "\"(\\w+)\":\\s*",
    ",\\s*([}\\]])",
    "^\\[.*\\]$",
    "^\\{.*\\}$",
    "^(\\d{4}-\\d{2}-\\d{2}) (\\d{2}:\\d{2}:\\d{2}) \\[(\\w+)\\]",
    "^\\[(DEBUG|INFO|WARN|ERROR)\\]",
    "\\b(ERROR|FATAL)\\b",
    "^(GET|POST|PUT|PATCH|DELETE) (\\S+) HTTP/\\d\\.\\d$",
    "^HTTP/\\d\\.\\d (\\d{3})",
    "^[45]\\d{2}$",
    "^Content-Type: ([\\w/+-]+)",
    "^application/(json|xml)$",
    "^([\\w-]+):\\s*(.*)$",
    ";\\s*charset=([\\w-]+)",
    "\\bat (\\S+) \\((.+):(\\d+):(\\d+)\\)",
    "File \"(.+)\", line (\\d+)",
    "error\\[E\\d{4}\\]",
    "^[A-Z]\\w+Error:",
    "(?m)^\\s+",
    "(?s)<body>(.*)</body>",
    "\\b(\\w+)\\s+\\1\\b",
    "[aeiou]",
    "[^aeiou\\s]",
    "[A-Za-z]+",
    "[^A-Za-z0-9]",
    "\\p{L}+",
    "\\p{Lu}",
    "[\\u4e00-\\u9fff]",
    "^[\\x20-\\x7E]*$",
    "[\\x00-\\x1F]",
    "[.!?]\\s+",
    "(?<=\\.)\\s+(?=[A-Z])",
    "^(yes|no|y|n)$",
    "(?i)^(true|false)$",
    "^(on|off|1|0)$",
    ",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)",
    "\\\\(.)",
    "\\\\[nrt\\\\\"]",
    "\\\\u[0-9a-fA-F]{4}",
    "[\\[\\]{}()]",
    "[-/\\\\^$*+?.()|[\\]{}]",
    "(\\w+)=(\"[^\"]*\"|\\S+)",
    "^[a-zA-Z0-9_]{3,20}$",
    "^@[\\w.]{1,30}$",
    "#[A-Za-z]\\w*",
    "^(\\d+)x(\\d+)$",
    "^(\\d+)-(\\d+)$",
    "^\\d+(,\\d+)*$",
    "^[A-Z][a-z]+( [A-Z][a-z]+)*$",
    "^.{8,128}$",
    "\\s*,\\s*",
    "\\s*\\|\\s*",
    "[/\\\\]",
    "^[a-zA-Z]:\\\\",
    "^(/[^/ ]*)+/?$",
    "^~/",
    "([^/]+)\\.(\\w+)$",
    "^.*/([^/]+)$",
];

const WEIGHTED_KEYS = [...HARD_KEYS].map((key, i) => key.repeat(HARD_KEY_WEIGHTS[i])).join('');

export class CodeGenerator {
    constructor(random = Math.random, hardMode = false) {
        this.random = random;
        this.hardMode = hardMode;
    }

    integer(min, max) {
        return min + Math.floor(this.random() * (max - min + 1));
    }

    pick(items) {
        return items[this.integer(0, items.length - 1)];
    }

    weighted(rules) {
        let roll = this.random() * rules.reduce((total, [weight]) => total + weight, 0);

        for (const [weight, rule] of rules) {
            roll -= weight;
            if (roll < 0) return rule();
        }
        return rules.at(-1)[1]();
    }

    list(min, max, make) {
        return Array.from({ length: this.integer(min, max) }, make);
    }

    words(count) {
        return this.sample(WORDS, count);
    }

    sample(items, count) {
        const available = items.slice();
        return Array.from({ length: count }, () => available.splice(this.integer(0, available.length - 1), 1)[0]);
    }

    identifier(style) {
        if (style === undefined) {
            const name = this.identifier(this.integer(0, 3));
            return this.random() < 0.08 ? this.pick(['_', '__', '$']) + name : name;
        }
        const roll = this.integer(1, 100);
        const [first, ...rest] = this.words(roll <= 50 ? 1 : roll <= 95 ? 2 : 3);
        const title = word => word[0].toUpperCase() + word.slice(1);
        if (style === 0) return first + rest.map(title).join('');
        if (style === 1) return [first, ...rest].map(title).join('');
        const snake = [first, ...rest].join('_');
        return style === 2 ? snake : snake.toUpperCase();
    }

    number() {
        const range = (min, max) => min + this.random() * (max - min);
        return this.pick([
            () => String(this.integer(-99, 9999)),
            () => range(-100, 100).toFixed(this.integer(1, 4)),
            () => `${range(-9.99, 9.99).toFixed(2)}e${this.pick(['', '-', '+'])}${this.integer(1, 30)}`,
            () => `0x${this.integer(0, 16 ** this.integer(2, 6) - 1).toString(16).toUpperCase()}`,
            () => `0b${this.integer(2, 255).toString(2)}`,
            () => `0o${this.integer(8, 4095).toString(8)}`,
            () => `${this.integer(1, 999)}_${String(this.integer(0, 999)).padStart(3, '0')}_${String(this.integer(0, 999)).padStart(3, '0')}`,
            () => `${this.integer(0, 255)}${this.pick(NUMBER_SUFFIXES)}`,
        ])();
    }

    shuffle(chars) {
        for (let index = chars.length - 1; index > 0; index--) {
            const swap = this.integer(0, index);
            [chars[index], chars[swap]] = [chars[swap], chars[index]];
        }
        return chars;
    }

    literal() {
        const chars = [this.pick(LOWER), this.pick(UPPER), this.pick(DIGITS), this.pick(SYMBOLS), this.pick(SYMBOLS),
            ...this.list(3, 11, () => this.pick(LOWER + UPPER + DIGITS + SYMBOLS + SYMBOLS))];
        this.shuffle(chars);
        const quote = this.pick(QUOTES);
        let body = chars.map(char => char === quote || char === '\\' ? `\\${char}` : char).join('');
        if (quote === '`') body = body.replaceAll('${', '\\${');
        const prefix = quote === '`' ? '' : this.pick(['', '', '', 'b', 'r']);
        return `${prefix}${quote}${body}${quote}`;
    }

    textString() {
        const quote = this.pick(QUOTES);
        let body = this.words(this.integer(1, 2)).join(' ');
        if (this.random() < 0.4) body += this.pick([': ', '=', ' ', '\\t']) + this.pick(FORMATS);
        if (this.random() < 0.15) body += ` \\${quote}${this.pick(WORDS)}\\${quote}`;
        if (this.random() < 0.6) body += this.pick(ESCAPES);
        const prefix = quote !== '`' && this.random() < 0.1 ? 'b' : '';
        return `${prefix}${quote}${body}${quote}`;
    }

    regex(js = this.random() < 0.5) {
        let pattern = this.pick(REGEXES);
        if (!js) return !pattern.includes('"') ? `r"${pattern}"` : !pattern.includes("'") ? `r'${pattern}'` : `r#"${pattern}"#`;
        let flags = this.pick(['', '', 'g', 'i', 'gi', 'm', 'u', 'gm']);
        const inline = /^\(\?([ims])\)/.exec(pattern);
        if (inline) {
            if (!flags.includes(inline[1])) flags += inline[1];
            pattern = pattern.slice(4);
        }
        if (pattern.includes('\\p{') && !flags.includes('u')) flags += 'u';
        return `/${pattern.replaceAll('(?P<', '(?<').replaceAll('/', '\\/')}/${flags}`;
    }

    type(depth = 1) {
        if (depth <= 0 || this.random() < 0.5) return this.pick(TYPES);
        const child = () => this.type(depth - 1);
        return this.pick([
            () => `Vec<${child()}>`, () => `Option<${child()}>`, () => `HashMap<${child()}, ${child()}>`,
            () => `list[${child()}]`, () => `dict[${child()}, ${child()}]`, () => `Array<${child()}>`,
            () => `[${child()}; ${this.integer(2, 64)}]`, () => `(${child()}, ${child()})`,
            () => `Box<dyn Fn(${child()}) -> ${child()}>`, () => `${child()} | None`,
            () => `&mut ${child()}`, () => `*const ${child()}`, () => `Rc<RefCell<${child()}>>`,
        ])();
    }

    args(depth) {
        return this.list(0, 3, () => {
            const roll = this.random();
            if (roll < 0.12) return this.pick(['&', '&', '&mut ', '*', '*', '**', '...']) + this.identifier();
            return (roll < 0.25 ? `${this.identifier(2)}=` : '') + this.expression(depth);
        }).join(', ');
    }

    params() {
        return this.list(1, 3, () => this.weighted([
            [3, () => this.identifier(0)], [3, () => this.identifier(2)],
            [4, () => `${this.identifier(2)}: ${this.type()}`], [2, () => `${this.identifier(2)}=${this.number()}`],
            [1, () => `mut ${this.identifier(2)}`], [1, () => `${this.pointer()}: &mut ${this.type()}`],
            [1, () => `*${this.identifier(2)}`], [1, () => `**${this.identifier(2)}`], [1, () => `...${this.identifier(0)}`],
        ])).join(', ');
    }

    pointer() {
        return this.random() < 0.5 ? this.pick(PTRS) : this.identifier(2);
    }

    call(d) {
        return `${this.identifier()}(${this.args(d)})`;
    }

    method(d) {
        const sep = this.pick(['.', '.', '?.', '::', '->']);
        return `${this.postfix(d)}${sep}${this.identifier()}(${this.args(d)})`;
    }

    postfix(depth) {
        if (depth <= 0 || this.random() < 0.5) return this.identifier();
        const d = depth - 1;
        return this.pick([
            () => this.call(d), () => `(${this.expression(d)})`,
            () => `${this.postfix(d)}[${this.expression(d)}]`, () => this.method(d),
        ])();
    }

    math(depth) {
        const atom = () => this.weighted([
            [40, () => this.pick(MATH_NAMES)], [25, () => String(this.integer(0, 999))],
            [15, () => this.pick(['0.5', '1.0', '2.0', '3.14', '0.01', '1e-6', '1e9', '-1', '255', '1024'])],
            [10, () => `${this.pick(MATH_NAMES.slice(0, 15))}[${this.pick(MATH_NAMES.slice(0, 15))}]`], [10, () => this.number()],
        ]);
        if (depth <= 0 || this.random() < 0.2) return atom();
        const left = this.math(depth - 1);
        const right = this.math(depth - 1);
        const op = this.pick(MATH_OPS);
        return this.weighted([
            [2, () => `${left} ${op} ${right}`], [1, () => `(${left} ${op} ${right})`],
            [1, () => `(${left} ${op} ${right}) ${this.pick(MATH_OPS)} ${atom()}`],
            [1, () => `${this.pick(MATH_FUNCS)}(${left})`],
            [1, () => `${this.pick(MATH_FUNCS2)}(${left}, ${right})`],
            [1, () => `(${left}).powi(${this.integer(2, 4)})`], [1, () => `${this.integer(0, 9)} <= ${left} < ${right}`],
            [1, () => `(${left}) as f64 / ${right}`],
        ]);
    }

    interpolation() {
        return this.pick([
            () => this.identifier(0),
            () => `${this.identifier(0)}.${this.identifier(0)}`,
            () => `${this.identifier(0)}?.${this.identifier(0)}`,
            () => `${this.identifier(2)}[${this.integer(0, 9)}]`,
            () => `${this.identifier(0)}()`,
            () => `${this.identifier(2)} + ${this.integer(1, 9)}`,
            () => `${this.identifier(2)} * ${this.identifier(2)}`,
            () => `*${this.pointer()}`,
            () => `${this.pointer()}->${this.identifier(2)}`,
        ])();
    }

    pointerExpression(d) {
        const p = () => this.pointer(), f = () => this.identifier(2);
        return this.pick([
            () => `*${p()}`,
            () => `**${p()}`,
            () => `&${p()}`,
            () => `&mut ${p()}`,
            () => `&${p()}[${this.expression(d)}]`,
            () => `*(${p()} + ${this.integer(1, 16)})`,
            () => `(*${p()}).${f()}`,
            () => `${p()}->${f()}`,
            () => `${p()}->${f()}->${f()}`,
            () => `&*${p()}`,
            () => `*${p()}++`,
            () => `&self.${f()}`,
            () => `*${p()}.as_ptr()`,
            () => `&${p()}[..${this.integer(1, 64)}]`,
            () => `(*${p()})[${this.expression(d)}]`,
            () => `&${p()}->${f()}`,
        ])();
    }

    regexExpression(d) {
        const target = this.postfix(d);
        const js_repl = this.pick(["\"$1\"", "'$1-$2'", "\"$<name>\"", "''", "\"\\n\""]);
        const py_repl = this.pick(["r\"\\1\"", "r\"\\g<1>\"", "\"\"", "\" \"", "\"\\n\""]);
        return this.pick([
            () => `${this.regex(true)}.test(${target})`,
            () => `${target}.replace(${this.regex(true)}, ${js_repl})`,
            () => `${target}.match(${this.regex(true)})?.[1]`,
            () => `re.sub(${this.regex(false)}, ${py_repl}, ${target})`,
            () => `re.fullmatch(${this.regex(false)}, ${target})`,
            () => `Regex::new(${this.regex(false)})?.is_match(&${target})`,
            () => `re.compile(${this.regex(false)}, re.I | re.M)`,
        ])();
    }

    assignTarget(d) {
        return this.pick([
            () => this.identifier(),
            () => `self.${this.identifier(2)}`,
            () => `this.#${this.identifier(0)}`,
            () => `*${this.identifier(2)}`,
            () => `${this.identifier()}[${this.expression(d)}]`,
        ])();
    }

    slice(d) {
        const lo = this.random() < 0.6 ? this.expression(d) : '';
        const hi = this.random() < 0.6 ? this.expression(d) : this.integer(1, 9);
        const step = this.random() < 0.3 ? ':' + this.pick([-1, 2, -2]) : '';
        return `${this.postfix(d)}[${lo}:${hi}${step}]`;
    }

    objectLiteral(d) {
        const entries = this.list(1, 3, () => {
            if (this.random() < 0.05) return '...' + this.identifier(0);
            const key = this.random() < 0.4 ? this.textString() : this.identifier(0);
            return `${key}: ${this.expression(d)}`;
        });
        return `{${entries.join(', ')}}`;
    }

    arrow(d) {
        let body = this.expression(d);
        if (this.random() < 0.4) body = `{ return ${body}; }`;
        return `(${this.params()}) => ${body}`;
    }

    macro(d) {
        const name = this.pick(['vec', 'println', 'format', 'assert_eq', 'matches', this.identifier(2)]);
        if (name === 'vec') return `vec![${this.list(1, 4, () => this.expression(d)).join(', ')}]`;
        const args = this.args(d);
        return `${name}!(${this.textString()}${args ? ', ' : ''}${args})`;
    }

    path(d) {
        const generic = this.random() < 0.4;
        const name = this.identifier(1);
        const type = generic ? `::<${this.type()}>` : '';
        return `${name}${type}::${this.identifier(2)}(${this.args(d)})`;
    }

    template() {
        const tail = this.pick(ESCAPES);
        return `\`${this.words(this.integer(1, 2)).join(' ')} \${${this.interpolation()}}${tail}\``;
    }

    fstring() {
        const spec = this.pick(['', '!r', ':>10', ':.2f', '=', ':#x', ':_']);
        const tail = this.pick(['', ...ESCAPES]);
        return `f"${this.words(this.integer(1, 2)).join(' ')}: {${this.interpolation()}${spec}}${tail}"`;
    }

    comprehension(d) {
        const variable = this.identifier(2);
        if (this.random() < 0.5) {
            return `[${this.expression(d)} for ${variable} in ${this.expression(d)} if ${this.expression(d)}]`;
        }
        const key = this.identifier(2), val = this.identifier(2);
        return `{${key}: ${val} for ${key}, ${val} in ${this.postfix(d)}.items()}`;
    }

    expression(depth) {
        if (depth <= 0 || this.random() < 0.3) return this.weighted([
            [24, () => this.identifier()], [14, () => this.pick(CONSTANTS)], [10, () => this.number()],
            [15, () => this.literal()], [29, () => this.textString()], [8, () => this.regex()],
        ]);
        const d = depth - 1;
        const child = () => this.expression(d);
        return this.weighted([
            [10, () => `${child()} ${this.pick(BINARY)} ${child()}`],
            [8, () => this.math(depth)],
            [3, () => this.pick(UNARY_OPS) + this.postfix(d)],
            [6, () => this.call(d)],
            [4, () => this.method(d)],
            [3, () => `${this.postfix(d)}[${child()}]`],
            [2, () => this.slice(d)],
            [2, () => `(${child()})`],
            [3, () => `[${this.list(1, 4, child).join(', ')}]`],
            [3, () => this.objectLiteral(d)],
            [1, () => `(${child()}, ${child()})`],
            [2, () => `${child()} ? ${child()} : ${child()}`],
            [1, () => `${child()} if ${child()} else ${child()}`],
            [2, () => this.arrow(d)],
            [1, () => `lambda ${this.params()}: ${child()}`],
            [2, () => `${this.random() < 0.3 ? 'move ' : ''}|${this.params()}| ${child()}`],
            [2, () => this.macro(d)],
            [2, () => this.path(d)],
            [2, () => this.pick([() => this.call(d) + '?', () => this.call(d) + '.await?', () => 'await ' + this.method(d)])()],
            [2, () => this.template()],
            [2, () => this.fstring()],
            [1, () => `${child()}${this.pick(['..', '..='])}${child()}`],
            [1, () => this.comprehension(d)],
            [1, () => `${this.postfix(d)} as ${this.type()}`],
            [5, () => this.pointerExpression(d)],
            [3, () => this.regexExpression(d)],
        ]);
    }

    cForLoop() {
        const v = this.pick(['i', 'j', 'k', 'n', 'idx']);
        const cmp = this.pick(['<', '<=', '>', '>=', '!=']);
        const step = this.pick(['++', '--', ' += 2', ' -= 1', ' <<= 1']);
        const body = `${this.pointer()}[${v}] ${this.pick(ASSIGN)} ${this.expression(1)};`;
        const kind = this.pick(['let', 'int', 'size_t']);
        return `for (${kind} ${v} = ${this.number()}; ${v} ${cmp} ${this.expression(1)}; ${v}${step}) { ${body} }`;
    }

    rustStruct() {
        const derives = this.sample(DERIVES, this.integer(1, 3)).join(', ');
        const lt = this.pick(["'a", "'b", "'de", "'src"]);
        const field = this.pick([`&${lt} str`, `&${lt} [u8]`, `&${lt} mut ${this.type()}`, `Option<&${lt} str>`]);
        return `#[derive(${derives})] pub struct ${this.identifier(1)}<${lt}> { ${this.identifier(2)}: ${field} }`;
    }

    statement(d) {
        const e = depth => this.expression(depth);
        const p = () => this.pointer();
        const snake = () => this.identifier(2), camel = () => this.identifier(0);
        const upper = () => this.identifier(3), pascal = () => this.identifier(1);
        const typ = () => this.type();
        const text = this.weighted([
            [9, () => `${e(d)};`],
            [3, () => `let ${snake()}: f64 = ${this.math(d + 1)};`],
            [3, () => `${this.pick(MATH_NAMES.slice(0, 20))} ${this.pick(ASSIGN.slice(0, 13))} ${this.math(d + 1)}`],
            [2, () => `return ${this.math(d + 1)};`],
            [1, () => `assert ${this.math(d)} ${this.pick(COMPARE_OPS)} ${this.math(d)}`],
            [4, () => `let mut ${snake()}: ${typ()} = ${e(d)};`],
            [3, () => `const ${upper()}: ${typ()} = ${e(d)};`],
            [1, () => `const { ${camel()}, ...${camel()} } = ${e(d)};`],
            [6, () => `${this.assignTarget(d)} ${this.pick(ASSIGN)} ${e(d)}`],
            [3, () => `if (${e(d)}) { return ${e(d)}; } else { ${camel()}++; }`],
            [1, () => `if (${snake()} := ${e(d)}) is not None: ${snake()} -= 1`],
            [3, () => `return ${e(d)};`],
            [2, () => `def ${snake()}(${this.params()}) -> ${typ()}: return ${e(d)}`],
            [2, () => `pub fn ${snake()}(&self, ${this.params()}) -> Result<${typ()}> { ${e(d)} }`],
            [1, () => `@${snake()}(${this.args(d)})`],
            [2, () => `assert ${e(d)} != ${e(d)}, ${this.textString()}`],
            [1, () => this.cForLoop()],
            [1, () => `while ${e(d)} { ${e(d)}; }`],
            [2, () => `match ${e(d)} { Some(${snake()}) => ${e(d)}, _ => ${e(d)} }`],
            [1, () => this.rustStruct()],
            [1, () => `except (${pascal()}Error, KeyError) as ${snake()}: raise ${e(d)}`],
            [2, () => `const ${upper()}_RE = ${this.regex(true)};`],
            [2, () => `${upper()}_PATTERN = re.compile(${this.regex(false)})`],
            [1, () => `let ${snake()}_re = Regex::new(${this.regex(false)}).unwrap();`],
            [1, () => `let ${p()}: *const ${typ()} = &${p()} as *const _;`],
            [1, () => `${this.pick(["int", "char", "void", "u8"])} *${p()} = &${p()}[${e(d)}];`],
            [1, () => `*${p()}${this.pick(["++", "--", ""])} = *${p()}${this.pick(["++", "--", ""])};`],
            [1, () => `unsafe { *${p()} = ${e(d)}; }`],
            [1, () => `${p()}->${snake()} = ${e(d)};`],
            [1, () => `if (!${p()} ${this.pick(["||", "&&"])} !*${p()}) return ${this.pick(FAIL_VALUES)};`],
            [1, () => `fn ${snake()}<'a>(&'a mut self, ${p()}: &mut [u8]) -> &'a str { ${e(d)} }`],
            [1, () => `const ${upper()}_${this.pick(SECRET_SUFFIXES)} = ${this.literal()};`],
            [0.5, () => `${this.identifier(2)} = login(${camel()}, password=${this.literal()})`],
            [0.5, () => `${snake()}.set_secret(&${this.literal()}).await?;`],
            [0.5, () => `os.environ["${upper()}_${this.pick(SECRET_SUFFIXES)}"] = ${this.literal()}`],
            [0.5, () => `if (${p()}->${snake()} !== ${this.literal()}) throw new ${pascal()}Error(${e(d)});`],
        ]);
        if (this.random() >= 0.12) return text;
        const comment = this.pick(COMMENTS).replace('{}', this.words(this.integer(1, 2)).join('_'));
        return text + '  ' + comment;
    }

    hardLine(maxLength = 80) {
        this.checkLength(maxLength);
        const length = this.integer(Math.min(MIN_LINE, maxLength), Math.min(80, maxLength));
        const ordinary = Math.floor(length / 3);
        const units = [];
        let remaining = length - ordinary;
        while (remaining > 0) {
            const unit = remaining >= 2 && this.random() < 0.12
                ? this.pick(['\\\\', "\\'"]) : this.pick(WEIGHTED_KEYS);
            units.push(unit);
            remaining -= unit.length;
        }
        for (let i = 0; i < ordinary; i++) units.push(this.pick(HARD_MODE_LETTERS));
        return this.shuffle(units).join('');
    }

    checkLength(maxLength) {
        if (!Number.isSafeInteger(maxLength) || maxLength < 0) {
            throw new RangeError('maxLength must be a nonnegative safe integer');
        }
    }

    // A narrow viewport may require an exact fit. Never cut a string or escape.
    line(maxLength = MAX_LINE) {
        if (this.hardMode) return this.hardLine(maxLength);
        this.checkLength(maxLength);
        const minLength = Math.min(MIN_LINE, maxLength);
        if (maxLength < 2) return 'x'.repeat(maxLength);
        for (let attempt = 0; attempt < 256; attempt++) {
            const text = this.statement(this.integer(1, MAX_DEPTH));
            if (text.length >= minLength && text.length <= maxLength) return text;
        }
        // Use a complete expression even with a constant random source.
        if (minLength < 4) return this.pick(LOWER).repeat(minLength - 1) + ';';
        const body = this.list(minLength - 3, minLength - 3, () => this.pick(LOWER + DIGITS + '!@#%&*+-_')).join('');
        return `"${body}";`;
    }
}
