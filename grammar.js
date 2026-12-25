// Language reference (does not always work):
// https://help.adobe.com/en_US/FlashPlatform/reference/actionscript/3/language-elements.html

// https://help.adobe.com/en_US/as3/learn/WS597e5dadb9cc1e02-6e28df0f130d240d5d7-8000.html
const PREC = {
  PRIMARY: 16, // [] {x:y} () f(x) new x.y x[y] <></> @ :: ..
  POSTFIX: 15, // x++ x--
  UNARY: 14, // ++x --x + - ~ ! delete typeof void
  MULTIPLICATIVE: 13, // * / %
  ADDITIVE: 12, // + -
  BITWISE_SHIFT: 11, // << >> >>>
  RELATIONAL: 10, // < > <= >= as in instanceof is
  EQUALITY: 9, // == != === !==
  BITWISE_AND: 8, // &
  BITWISE_XOR: 7, // ^
  BITWISE_OR: 6, // |
  LOGICAL_AND: 5, // &&
  LOGICAL_OR: 4, // ||
  CONDITIONAL: 3, // ?:
  ASSIGNEMENT: 2, // = *= /= %= += -= <<= >>= >>>= &= ^= |=
  COMMA: 1, // ,
};

module.exports = grammar({
  name: "actionscript",

  // A semicolon the source leaves out at the end of a line, as tree-sitter-javascript reads it.
  externals: ($) => [$._automatic_semicolon],

  extras: ($) => [$.line_comment, $.block_comment, /[\s\uFEFF\u00A0\u2028\u2029]/],

  supertypes: ($) => [$.declaration, $.expression, $.primary_expression],

  conflicts: ($) => [
    [$._declaration_annotation, $._statement_annotation],
    [$.property_attribut, $.primary_expression],
    [$.sequence_expression, $.pair],
    [$.annotation, $.primary_expression],
    [$.class_attribut, $.property_attribut],
    [$.primary_expression, $.for_in_statement],
    [$.primary_expression, $.for_each_in_statement],
  ],

  word: ($) => $.identifier,

  inline: ($) => [$._expressions, $.statement, $._assignable, $._xml_tag],

  rules: {
    program: ($) => repeat($.statement),

    // Declarations

    declaration: ($) =>
      choice(
        $.variable_declaration,
        $.constant_declaration,
        $.function_declaration,
        $.class_declaration,
        $.interface_declaration,
        $.package_declaration,
        $.namespace_declaration,
      ),

    namespace_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        repeat($.property_attribut),
        "namespace",
        field("name", $.identifier),
        optional(seq("=", field("value", $.expression))),
        $._semicolon,
      ),
    package_declaration: ($) => seq("package", optional(field("name", $._data_type)), field("body", $.statement_block)),

    class_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        repeat($.class_attribut),
        "class",
        field("name", $._data_type),
        optional(field("superclass", seq("extends", $._data_type))),
        optional(field("interfaces", seq("implements", sep1($._data_type, ",")))),
        field("body", $.statement),
      ),

    annotation: ($) =>
      seq("[", sep1(seq($.identifier, optional(seq("(", optional(sep1($.expression, ",")), ")"))), ","), "]"),
    // Metadata belongs to the declaration after it where there is one, and else stands alone, as `[Event]` does
    // at the end of a class. Both outrank reading the brackets as an array. The optional `;` also keeps these rules
    // from being merged into `annotation`, which would drop their precedence.
    _declaration_annotation: ($) => prec.dynamic(2, seq($.annotation, optional(";"))),
    _statement_annotation: ($) => prec.dynamic(1, seq($.annotation, optional(";"))),

    // https://help.adobe.com/fr_FR/as3/learn/WS5b3ccc516d4fbf351e63e3d118a9b90204-7f36.html
    class_attribut: ($) => choice("dynamic", "final", "internal", "public"),

    interface_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        optional($.interface_attribut),
        "interface",
        field("name", $.identifier),
        optional(field("supertype", seq("extends", sep1($._data_type, ",")))),
        "{",
        field(
          "body",
          repeat(
            choice($.method_declaration, $.include_statement, $.import_statement, $.use_statement, $.empty_statement),
          ),
        ),
        "}",
      ),

    //https://help.adobe.com/en_US/as3/learn/WS5b3ccc516d4fbf351e63e3d118a9b90204-7f41.html
    interface_attribut: ($) => choice("internal", "public"),

    method_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        "function",
        optional($.accessor),
        field("name", choice("get", "set", $.identifier)),
        "(",
        field("parameters", optional($.function_parameters)),
        ")",
        optional(field("return_type", $.type_hint)),
        $._semicolon,
      ),

    // Above `anonymous_function`: `function name() {}` where a statement stands is a declaration.
    function_declaration: ($) =>
      prec.right(
        PREC.PRIMARY + 1,
        seq(
          repeat($._declaration_annotation),
          repeat($.property_attribut),
          "function",
          optional($.accessor),
          // awful way to allow function named 'get' or 'set'
          field("name", choice("get", "set", $.identifier)),
          "(",
          field("parameters", optional($.function_parameters)),
          ")",
          optional(field("return_type", $.type_hint)),
          // A `native` function has no body.
          choice(field("body", $.statement_block), ";"),
        ),
      ),

    function_parameters: ($) =>
      sep1(
        choice(
          seq($.identifier, optional(field("type", $.type_hint)), optional(field("default", seq("=", $.expression)))),
          $.rest,
        ),
        ",",
      ),

    variable_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        repeat($.property_attribut),
        "var",
        sep1($._declarator, ","),
        $._semicolon,
      ),

    _declarator: ($) =>
      seq(
        field("name", $.identifier),
        optional(field("type", $.type_hint)),
        optional(seq("=", field("value", $.expression))),
      ),

    constant_declaration: ($) =>
      seq(
        repeat($._declaration_annotation),
        repeat($.property_attribut),
        "const",
        sep1($._declarator, ","),
        $._semicolon,
      ),

    // https://help.adobe.com/fr_FR/as3/learn/WS5b3ccc516d4fbf351e63e3d118a9b90204-7f36.html
    property_attribut: ($) =>
      choice(
        "internal",
        "private",
        "protected",
        "public",
        "static",
        "final",
        "override",
        $.identifier, // namespace
        // A conditional compilation constant, as in `CONFIG::release public function f():void {}`.
        seq($.identifier, "::", $.identifier),
      ),

    _semicolon: ($) => choice($._automatic_semicolon, ";"),

    accessor: ($) => choice("get", "set"),

    rest: ($) => seq("...", $.identifier, optional(field("type", $.type_hint))),

    // Statements

    statement: ($) =>
      choice(
        $.import_statement,
        $.use_statement,
        $.declaration,
        $.expression_statement,
        $.statement_block,
        $.if_statement,
        $.switch_statement,
        $.for_statement,
        $.for_in_statement,
        $.for_each_in_statement,
        $.while_statement,
        $.do_statement,
        $.try_statement,
        $.with_statement,
        $.break_statement,
        $.continue_statement,
        $.return_statement,
        $.throw_statement,
        $.empty_statement,
        $.labeled_statement,
        $.include_statement,
        $.default_namespace_statement,
        $.conditional_block,
        $._statement_annotation,
      ),

    // Conditional compilation: `CONFIG::debug { ... }`.
    conditional_block: ($) => seq(field("condition", $.namespace_expression), field("body", $.statement_block)),

    include_statement: ($) => prec.right(seq("include", field("path", $.string), optional($._semicolon))),

    default_namespace_statement: ($) =>
      // One token, so that `default:` of a `switch` is not the start of this.
      seq(token(seq("default", /\s+/, "xml", /\s+/, "namespace")), "=", field("value", $.expression), $._semicolon),

    import_statement: ($) => seq("import", $._data_type, $._semicolon),

    use_statement: ($) => seq("use", "namespace", field("name", $._data_type), $._semicolon),

    expression_statement: ($) => seq($._expressions, $._semicolon),

    // `{}` where a statement stands is a block, not an empty object left without its semicolon.
    // A block statement takes the semicolon inserted after it, which would otherwise make `{}` an empty object.
    statement_block: ($) => prec.right(PREC.PRIMARY + 1, seq($._block, optional($._automatic_semicolon))),
    _block: ($) => prec(PREC.PRIMARY + 1, seq("{", repeat($.statement), "}")),

    if_statement: ($) =>
      prec.right(
        seq(
          "if",
          field("condition", $.parenthesized_expression),
          field("consequence", $.statement),
          optional(field("alternative", $.else_clause)),
        ),
      ),

    else_clause: ($) => seq("else", $.statement),

    switch_statement: ($) => seq("switch", field("value", $.parenthesized_expression), field("body", $.switch_body)),
    switch_body: ($) => seq("{", repeat(choice($.switch_case, $.switch_default)), "}"),
    switch_case: ($) => seq("case", field("value", $._expressions), ":", field("body", repeat($.statement))),
    switch_default: ($) => seq("default", ":", field("body", repeat($.statement))),

    for_statement: ($) =>
      seq(
        "for",
        "(",
        field(
          "initializer",
          choice(seq("var", sep1($._declarator, ","), ";"), $.expression_statement, $.empty_statement),
        ),
        field("condition", choice($.expression_statement, $.empty_statement)),
        field("increment", optional($._expressions)),
        ")",
        field("body", $.statement),
      ),

    for_in_statement: ($) =>
      seq(
        "for",
        "(",
        optional("var"),
        field("left", seq(choice($.identifier, $.subscript_expression, $.member_expression), optional($.type_hint))),
        "in",
        field("right", $.expression),
        ")",
        field("body", $.statement),
      ),

    for_each_in_statement: ($) =>
      seq(
        "for",
        "each",
        "(",
        optional("var"),
        field("left", seq(choice($.identifier, $.subscript_expression, $.member_expression), optional($.type_hint))),
        "in",
        field("right", $.expression),
        ")",
        field("body", $.statement),
      ),

    while_statement: ($) => seq("while", field("condition", $.parenthesized_expression), field("body", $.statement)),

    do_statement: ($) =>
      prec.right(
        seq(
          "do",
          field("body", $.statement),
          "while",
          field("condition", $.parenthesized_expression),
          optional($._semicolon),
        ),
      ),

    with_statement: ($) => seq("with", field("object", $.parenthesized_expression), field("body", $.statement)),

    try_statement: ($) =>
      seq(
        "try",
        field("body", $.statement_block),
        field("handler", repeat($.catch_clause)),
        optional(field("finalizer", $.finally_clause)),
      ),
    catch_clause: ($) =>
      seq(
        "catch",
        "(",
        field("parameter", $.identifier),
        optional(field("type", $.type_hint)),
        ")",
        field("body", $.statement_block),
      ),
    finally_clause: ($) => seq("finally", field("body", $.statement_block)),

    break_statement: ($) => seq("break", optional(field("label", $.identifier)), $._semicolon),

    continue_statement: ($) => seq("continue", optional(field("label", $.identifier)), $._semicolon),

    return_statement: ($) => seq("return", optional($._expressions), $._semicolon),

    throw_statement: ($) => seq("throw", optional($._expressions), $._semicolon),

    empty_statement: ($) => ";",

    labeled_statement: ($) => prec.dynamic(-1, seq(field("label", $.identifier), ":", field("body", $.statement))),

    // Expressions

    _expressions: ($) => choice($.expression, $.sequence_expression),

    sequence_expression: ($) =>
      seq(field("left", $.expression), ",", field("right", choice($.expression, $.sequence_expression))),

    expression: ($) =>
      choice(
        $.primary_expression,
        $.assignment_expression,
        $.augmented_assignment_expression,
        $.unary_expression,
        $.binary_expression,
        $.ternary_expression,
        $.update_expression,
        $.cast_expression,
        $.new_expression,
      ),

    primary_expression: ($) =>
      choice(
        $._contextual_name,
        $.subscript_expression,
        $.member_expression,
        $.descendant_expression,
        $.namespace_expression,
        $.parenthesized_expression,
        $.identifier,
        $.regex,
        $.true,
        $.false,
        $.undefined,
        $.null,
        $.number,
        $.string,
        $.object,
        $.array,
        $.vector,
        $.xml,
        $.anonymous_function,
        $.call_expression,
        $.generic_data_type,
      ),

    subscript_expression: ($) =>
      prec(PREC.PRIMARY, seq(field("object", choice($.expression)), "[", field("index", $.expression), "]")),

    member_expression: ($) =>
      prec(
        PREC.PRIMARY,
        seq(
          field("object", choice($.expression)),
          ".",
          field("property", choice($.identifier, "*", $.parenthesized_expression, alias("@*", $.identifier))),
        ),
      ),

    descendant_expression: ($) =>
      prec(
        PREC.PRIMARY,
        seq(
          field("object", $.expression),
          "..",
          field("property", choice($.identifier, "*", alias("@*", $.identifier))),
        ),
      ),

    namespace_expression: ($) =>
      prec(
        PREC.PRIMARY,
        seq(
          field(
            "object",
            choice($.expression, alias(choice("public", "private", "protected", "internal"), $.identifier)),
          ),
          "::",
          field("property", choice($.identifier, "*", $.array)),
        ),
      ),

    parenthesized_expression: ($) => prec(PREC.PRIMARY, seq("(", $._expressions, ")")),

    object: ($) => prec(PREC.PRIMARY, seq("{", optional(seq(sep1($.pair, ","), optional(","))), "}")),

    pair: ($) => seq(field("key", choice($.identifier, $.string, $.number)), ":", field("value", $.expression)),

    // An array may leave elements out, as in `[a, , b]`.
    array: ($) => prec(PREC.PRIMARY, seq("[", commaSepWithGaps($.expression), "]")),

    vector: ($) => prec(PREC.PRIMARY, seq("<", field("type", $._data_type), ">", field("value", $.array))),

    // E4X literals: elements, `<>...</>` lists and CDATA sections. `{}` embeds an expression.
    xml: ($) =>
      choice(
        seq(
          "<",
          $._xml_tag,
          repeat($._xml_attribute_or_code),
          ">",
          repeat($._xml_content),
          "</",
          optional($._xml_tag),
          ">",
        ),
        seq("<", $._xml_tag, repeat($._xml_attribute_or_code), "/>"),
        seq("<>", repeat($._xml_content), "</>"),
        $._cdata,
        $._xml_comment,
      ),

    _xml_tag: ($) => choice($.identifier, alias($._xml_name, $.identifier), $._xml_code),
    // A name with `.`, `-` or `:` in it, such as `mx:Button`.
    _xml_name: ($) => token(/[\p{L}_][\p{L}\p{Nd}_]*([.\-:][\p{L}\p{Nd}_]+)+/),
    _xml_code: ($) => seq("{", $.expression, "}"),
    _xml_attribute_or_code: ($) => choice($.xml_attribute, $._xml_code),
    _xml_content: ($) => choice($.xml, $._xml_code, token(prec(-1, /[^<>{}\s][^<>{}]*/))),
    _cdata: ($) => token(seq("<![CDATA[", /([^\]]|\][^\]]|\]\]+[^\]>])*/, /\]+\]>/)),
    _xml_comment: ($) => token(seq("<!--", /([^-]|-[^-])*/, "-->")),

    xml_attribute: ($) =>
      seq(choice($.identifier, alias($._xml_name, $.identifier), $._xml_code), "=", choice($.string, $._xml_code)),

    anonymous_function: ($) =>
      prec(
        PREC.PRIMARY,
        seq(
          "function",
          optional(field("name", $.identifier)),
          "(",
          field("parameters", optional($.function_parameters)),
          ")",
          optional(field("return_type", $.type_hint)),
          field("body", alias($._block, $.statement_block)),
        ),
      ),

    call_expression: ($) =>
      prec(
        PREC.PRIMARY,
        seq(field("function", $.expression), "(", field("parameters", optional(sep1($.expression, ","))), ")"),
      ),

    assignment_expression: ($) =>
      prec(PREC.ASSIGNEMENT, seq(field("left", $._assignable), "=", field("right", $.expression))),

    augmented_assignment_expression: ($) =>
      prec(
        PREC.ASSIGNEMENT,
        seq(
          field("left", $._assignable),
          field("operator", choice("*=", "/=", "%=", "+=", "-=", "<<=", ">>=", ">>>=", "&=", "^=", "|=", "&&=", "||=")),
          field("right", $.expression),
        ),
      ),

    _assignable: ($) =>
      choice(
        $.member_expression,
        $.subscript_expression,
        $.identifier,
        $.namespace_expression,
        $.descendant_expression,
        $.parenthesized_expression,
        $._contextual_name,
      ),

    // `dynamic` and `final` are keywords only before a declaration, `include` only before a path.
    _contextual_name: ($) => alias(choice("dynamic", "final", "include"), $.identifier),

    unary_expression: ($) =>
      prec(
        PREC.UNARY,
        seq(field("operator", choice("+", "-", "~", "!", "delete", "typeof", "void")), field("argument", $.expression)),
      ),

    binary_expression: ($) =>
      choice(
        ...[
          ["*", PREC.MULTIPLICATIVE],
          ["/", PREC.MULTIPLICATIVE],
          ["%", PREC.MULTIPLICATIVE],
          ["+", PREC.ADDITIVE],
          ["-", PREC.ADDITIVE],
          ["<<", PREC.BITWISE_SHIFT],
          [">>", PREC.BITWISE_SHIFT],
          [">>>", PREC.BITWISE_SHIFT],
          ["<", PREC.RELATIONAL],
          [">", PREC.RELATIONAL],
          ["<=", PREC.RELATIONAL],
          [">=", PREC.RELATIONAL],
          ["in", PREC.RELATIONAL],
          ["instanceof", PREC.RELATIONAL],
          ["is", PREC.RELATIONAL],
          ["==", PREC.EQUALITY],
          ["!=", PREC.EQUALITY],
          ["===", PREC.EQUALITY],
          ["!==", PREC.EQUALITY],
          ["&", PREC.BITWISE_AND],
          ["^", PREC.BITWISE_XOR],
          ["|", PREC.BITWISE_OR],
          ["&&", PREC.LOGICAL_AND],
          ["||", PREC.LOGICAL_OR],
        ].map(([op, pre]) => prec.left(pre, seq($.expression, op, $.expression))),
      ),

    cast_expression: ($) => prec.left(PREC.RELATIONAL, seq($.expression, "as", $._data_type)),

    ternary_expression: ($) =>
      prec.right(
        PREC.CONDITIONAL,
        seq(field("condition", $.expression), "?", field("iftrue", $.expression), ":", field("iffalse", $.expression)),
      ),

    update_expression: ($) =>
      choice(
        prec(PREC.POSTFIX, seq(field("argument", $.expression), field("operator", choice("++", "--")))),
        prec(PREC.UNARY, seq(field("operator", choice("++", "--")), field("argument", $.expression))),
      ),
    new_expression: ($) => prec.left(seq("new", $._constructor)),

    // The constructed name takes its own member and index operators, so that
    // `new a.b.C()` constructs `a.b.C` and not `a`.
    _constructor: ($) =>
      choice(
        $.identifier,
        $.generic_data_type,
        $.vector,
        $.parenthesized_expression,
        alias($._constructor_member, $.member_expression),
        alias($._constructor_subscript, $.subscript_expression),
      ),

    _constructor_member: ($) =>
      prec(PREC.PRIMARY, seq(field("object", $._constructor), ".", field("property", $.identifier))),

    _constructor_subscript: ($) =>
      prec(PREC.PRIMARY, seq(field("object", $._constructor), "[", field("index", $.expression), "]")),

    // Data types

    _data_type: ($) => prec.right(choice($.any_type, $.identifier, $.generic_data_type, $.scoped_data_type)),

    any_type: ($) => "*",

    generic_data_type: ($) => seq($.identifier, ".<", field("type_parameters", sep1($._data_type, ",")), ">"),

    scoped_data_type: ($) => seq($.identifier, ".", $._data_type),

    type_hint: ($) => seq(":", field("type", $._data_type)),

    // Primitive

    true: ($) => "true",
    false: ($) => "false",
    undefined: ($) => "undefined",
    null: ($) => "null",

    // from https://github.com/tree-sitter/tree-sitter-javascript/blob/master/grammar.js
    number: ($) => {
      const hex_literal = seq(choice("0x", "0X"), /[\da-fA-F](_*[\da-fA-F])*/);

      const decimal_digits = /\d(_*\d)*/;
      const signed_integer = seq(optional(choice("-", "+")), decimal_digits);
      const exponent_part = seq(choice("e", "E"), signed_integer);

      const binary_literal = seq(choice("0b", "0B"), /[0-1](_*[0-1])*/);

      const octal_literal = seq(choice("0o", "0O"), /[0-7](_*[0-7])*/);

      const bigint_literal = seq(choice(hex_literal, binary_literal, octal_literal, decimal_digits), "n");

      const decimal_integer_literal = choice(
        "0",
        seq(optional("0"), /[1-9]/, optional(seq(repeat("_"), decimal_digits))),
      );

      const decimal_literal = choice(
        seq(decimal_integer_literal, ".", optional(decimal_digits), optional(exponent_part)),
        seq(".", decimal_digits, optional(exponent_part)),
        seq(decimal_integer_literal, exponent_part),
        decimal_digits,
      );

      // Numeric constants
      // https://help.adobe.com/en_US/FlashPlatform/reference/actionscript/3/package-detail.html
      const nan = "NaN";
      const pInfinity = "Infinity";

      return token(choice(hex_literal, decimal_literal, binary_literal, octal_literal, bigint_literal, nan, pInfinity));
    },

    // String literals

    // From tree-sitter-javascript string literal
    // https://github.com/tree-sitter/tree-sitter-javascript/blob/master/grammar.js
    string: ($) =>
      choice(
        seq('"', repeat(choice($._unescaped_double_string_fragment, $._escape_sequence)), '"'),
        seq("'", repeat(choice($._unescaped_single_string_fragment, $._escape_sequence)), "'"),
      ),

    _unescaped_double_string_fragment: ($) => token.immediate(prec(1, /[^"\\]+/)),

    _unescaped_single_string_fragment: ($) => token.immediate(prec(1, /[^'\\]+/)),

    _escape_sequence: ($) =>
      token.immediate(
        seq("\\", choice(/[^xu0-7]/, /[0-7]{1,3}/, /x[0-9a-fA-F]{2}/, /u[0-9a-fA-F]{4}/, /u\{[0-9a-fA-F]+\}/)),
      ),

    regex: ($) =>
      seq("/", field("pattern", $.regex_pattern), token.immediate("/"), optional(field("flags", $.regex_flags))),

    regex_pattern: ($) =>
      token.immediate(
        prec(
          -1,
          repeat1(
            choice(
              seq(
                "[",
                repeat(
                  choice(
                    seq("\\", /./), // escaped character
                    /[^\]\n\\]/, // any character besides ']' or '\n'
                  ),
                ),
                "]",
              ), // square-bracket-delimited character class
              seq("\\", /./), // escaped character
              /[^/\\\[\n]/, // any character besides '[', '\', '/', '\n'
            ),
          ),
        ),
      ),

    regex_flags: ($) => token.immediate(/[a-z]+/),

    // symbol "#", "$" "§" because they can show up in decompiled code
    // "@" also covers the E4X attribute identifier operator.
    identifier: ($) => /[\p{L}_$#§@][\p{L}\p{Nd}_$#§@]*/,

    // Comments

    line_comment: ($) => token(seq("//", /[^\n]*/)),
    // The body is any text without the two-character terminator: a run of stars
    // belongs to the body unless a slash follows it.
    block_comment: ($) => token(seq("/*", repeat(choice(/[^*]/, /\*+[^*/]/)), /\*+\//)),
  },
});

function commaSepWithGaps(rule) {
  return seq(optional(rule), repeat(seq(",", optional(rule))));
}

function sep1(rule, separator) {
  return seq(rule, repeat(seq(separator, rule)));
}
