# tree-sitter-actionscript

[![CI](https://github.com/grammar-grove/tree-sitter-actionscript/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-actionscript/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for ActionScript, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

The grammar starts from the source files of
[Rileran/tree-sitter-actionscript](https://github.com/Rileran/tree-sitter-actionscript) at commit
`24919034fc78fdf9bedaac6616b6a60af20ab9b5`. Upstream history was not carried over, and the tests here were written
anew from the ActionScript 3 language reference. The repository is not a fork: do not merge upstream into it.

## Known limitations

- A semicolon may be left out at the end of a line, before `}` and before `else`, not between two other statements on
  one line.
- As in ECMAScript, a line that starts with `[` or `(` continues the line before. Metadata on a line of its own is told
  apart by its capitalised name.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

[MIT](LICENSE). The copyright lines cover the upstream grammar (Rileran), rules it shares with
[jcs090218/tree-sitter-actionscript](https://github.com/jcs090218/tree-sitter-actionscript) (Jen-Chieh Shen), rules and the semicolon scanner taken from
[tree-sitter-javascript](https://github.com/tree-sitter/tree-sitter-javascript) (Max Brunsfeld), `queries/tags.scm`
taken from [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack) (Kreuzberg, Inc.) and
the changes made here.
