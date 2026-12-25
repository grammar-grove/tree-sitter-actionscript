(identifier) @variable

(line_comment) @comment
(block_comment) @comment

(string) @string
(regex) @string.regexp
(number) @number
[(true) (false)] @boolean
[(null) (undefined)] @constant.builtin

(type_hint (identifier) @type)
(any_type) @type.builtin
(class_declaration name: (identifier) @type)
(class_declaration superclass: (identifier) @type)
(class_declaration interfaces: (identifier) @type)
(interface_declaration name: (identifier) @type)
(interface_declaration supertype: (identifier) @type)

(member_expression property: (identifier) @property)
(pair key: (identifier) @property)

(function_declaration name: (identifier) @function)
(method_declaration name: (identifier) @function.method)
(anonymous_function name: (identifier) @function)
(call_expression function: (identifier) @function)
(call_expression function: (member_expression property: (identifier) @function.method))

(xml (identifier) @tag)
(xml_attribute (identifier) @attribute)
(annotation (identifier) @attribute)

((identifier) @variable.builtin
  (#match? @variable.builtin "^(this|super|arguments)$"))

[
  "as" "break" "case" "catch" "class" "const" "continue" "default" "delete" "do" "each" "else" "extends" "final"
  "finally" "for" "function" "get" "if" "implements" "import" "in" "instanceof" "interface" "internal" "is"
  "namespace" "new" "override" "package" "private" "protected" "public" "return" "set" "static" "switch" "throw" "try"
  "typeof" "use" "var" "void" "while" "with" "dynamic" "include"
] @keyword

; `default xml namespace` is one unnamed token; the captures of the other children apply inside this one.
(default_namespace_statement) @keyword

[
  "=" "+" "-" "*" "/" "%" "==" "!=" "===" "!==" "<" ">" "<=" ">=" "<<" ">>" ">>>" "&" "^" "|" "&&" "||" "!" "~"
  "++" "--" "+=" "-=" "*=" "/=" "%=" "<<=" ">>=" ">>>=" "&=" "^=" "|=" "&&=" "||=" "?" "<>" "</>"
] @operator

["." ".." "::" "," ";" ":"] @punctuation.delimiter
["(" ")" "[" "]" "{" "}"] @punctuation.bracket
