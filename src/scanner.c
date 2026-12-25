// Automatic semicolon insertion, after tree-sitter-javascript's scanner (MIT, Max Brunsfeld).
#include "tree_sitter/parser.h"

#include <wctype.h>

enum TokenType { AUTOMATIC_SEMICOLON };

void *tree_sitter_actionscript_external_scanner_create(void) { return NULL; }
void tree_sitter_actionscript_external_scanner_destroy(void *payload) {}
unsigned tree_sitter_actionscript_external_scanner_serialize(void *payload, char *buffer) { return 0; }
void tree_sitter_actionscript_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {}

static void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static bool is_space(int32_t c) { return iswspace(c) || c == 0xFEFF || c == 0xA0 || c == 0x2028 || c == 0x2029; }

static bool is_word(int32_t c) { return c == '_' || c == '$' || iswalnum(c); }

// Skips spaces and comments, setting `newline` if they cross a line end. False at a `/` that opens no comment.
static bool skip_trivia(TSLexer *lexer, bool *newline) {
    for (;;) {
        while (is_space(lexer->lookahead)) {
            if (lexer->lookahead == '\n' || lexer->lookahead == '\r' || lexer->lookahead == 0x2028) {
                *newline = true;
            }
            skip(lexer);
        }
        if (lexer->lookahead != '/') {
            return true;
        }
        skip(lexer);
        if (lexer->lookahead == '/') {
            while (!lexer->eof(lexer) && lexer->lookahead != '\n' && lexer->lookahead != '\r') {
                skip(lexer);
            }
        } else if (lexer->lookahead == '*') {
            skip(lexer);
            while (!lexer->eof(lexer)) {
                if (lexer->lookahead == '*') {
                    skip(lexer);
                    if (lexer->lookahead == '/') {
                        skip(lexer);
                        break;
                    }
                } else {
                    if (lexer->lookahead == '\n') {
                        *newline = true;
                    }
                    skip(lexer);
                }
            }
        } else {
            return false;
        }
    }
}

static void skip_name(TSLexer *lexer) {
    while (is_word(lexer->lookahead) || lexer->lookahead == '.') {
        skip(lexer);
    }
}

// Whether the `[` at the lookahead opens metadata (`[Event(name="x")]` on a line of its own, before another line)
// rather than indexing the expression on the line before.
static bool is_metadata(TSLexer *lexer) {
    bool newline = false;
    skip(lexer);
    if (!skip_trivia(lexer, &newline) || !iswupper(lexer->lookahead)) {
        return false;
    }
    skip_name(lexer);
    if (!skip_trivia(lexer, &newline)) {
        return false;
    }
    if (lexer->lookahead == '(') {
        unsigned depth = 0;
        int32_t quote = 0;
        do {
            int32_t c = lexer->lookahead;
            if (quote) {
                if (c == '\\') {
                    skip(lexer);
                } else if (c == quote) {
                    quote = 0;
                }
            } else if (c == '"' || c == '\'') {
                quote = c;
            } else if (c == '(') {
                depth++;
            } else if (c == ')') {
                depth--;
            }
            skip(lexer);
        } while (depth > 0 && !lexer->eof(lexer));
        if (!skip_trivia(lexer, &newline)) {
            return false;
        }
    }
    if (lexer->lookahead != ']') {
        return false;
    }
    skip(lexer);
    newline = false;
    if (!skip_trivia(lexer, &newline)) {
        return false;
    }
    return newline && (is_word(lexer->lookahead) || lexer->lookahead == '[' || lexer->lookahead == '}');
}

// The lookahead starts a word: false if it is an operator that continues the line before.
static bool starts_statement(TSLexer *lexer) {
    char word[11] = {0};
    unsigned length = 0;
    while (is_word(lexer->lookahead)) {
        if (length < sizeof(word) - 1) {
            word[length] = lexer->lookahead < 128 ? (char)lexer->lookahead : '?';
        }
        length++;
        skip(lexer);
    }
    static const char *const OPERATORS[] = {"as", "in", "is", "instanceof"};
    for (unsigned i = 0; i < sizeof(OPERATORS) / sizeof(OPERATORS[0]); i++) {
        const char *name = OPERATORS[i];
        unsigned j = 0;
        while (name[j] && name[j] == word[j]) {
            j++;
        }
        if (!name[j] && j == length) {
            return false;
        }
    }
    return true;
}

// `else` ends the statement before it wherever it stands, as in `if (a) b() else c()`: the word is reserved, so nothing
// else it could continue.
static bool is_else(TSLexer *lexer) {
    for (const char *c = "else"; *c; c++) {
        if (lexer->lookahead != *c) {
            return false;
        }
        skip(lexer);
    }
    return !is_word(lexer->lookahead);
}

bool tree_sitter_actionscript_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
    if (!valid_symbols[AUTOMATIC_SEMICOLON]) {
        return false;
    }
    lexer->result_symbol = AUTOMATIC_SEMICOLON;
    lexer->mark_end(lexer);

    bool newline = false;
    if (!skip_trivia(lexer, &newline)) {
        return false;
    }
    if (lexer->eof(lexer) || lexer->lookahead == '}') {
        return true;
    }
    if (!newline) {
        return is_else(lexer);
    }

    switch (lexer->lookahead) {
    case ',':
    case ':':
    case ';':
    case '*':
    case '%':
    case '>':
    case '<':
    case '=':
    case '?':
    case '^':
    case '|':
    case '&':
    case '/':
    case '(':
        return false;
    case '[':
        return is_metadata(lexer);
    // `.5` starts a statement, `.name` and `..name` continue one.
    case '.':
        skip(lexer);
        return iswdigit(lexer->lookahead);
    // `++` and `--` start a statement, `+` and `-` continue one.
    case '+':
    case '-': {
        int32_t sign = lexer->lookahead;
        skip(lexer);
        return lexer->lookahead == sign;
    }
    // `!x` starts a statement, `!=` continues one.
    case '!':
        skip(lexer);
        return lexer->lookahead != '=';
    default:
        return !is_word(lexer->lookahead) || starts_statement(lexer);
    }
}
