# Syntax Error Fixtures (INTENTIONAL)

⚠️ The files in this folder contain **deliberate syntax errors**. They exist only
to test a syntax-error-detection agent/tool. They are **not** part of the
application build (the MERN app never imports them), so they do not affect the
frontend or backend.

Do not "fix" these — the errors are the point. Delete the whole folder when the
test is done.

| File | Language | Intended error |
|------|----------|----------------|
| `broken_python.py` | Python | Missing colon on `def`; unclosed string |
| `BrokenJava.java` | Java | Missing semicolon; missing closing brace |
| `broken_cpp.cpp` | C++ | Missing closing parenthesis / semicolon |
| `broken_javascript.js` | JavaScript | Missing `)` in params/loop; unclosed array |
| `broken_go.go` | Go | Missing `)` on call; malformed for-loop |
| `broken_ruby.rb` | Ruby | Missing `end`; unclosed array |
| `BrokenCSharp.cs` | C# | Missing semicolons; missing closing brace |
| `broken_dart1.dart` | Dart | Missing semicolon; unclosed list; missing brace |
| `broken_dart2.dart` | Dart | Missing semicolon; malformed method params |
| `broken_php.php` | PHP | Missing semicolon; unclosed array; missing brace |
| `broken_rust.rs` | Rust | Missing semicolon; unclosed `vec!`; missing brace |
| `broken_kotlin.kt` | Kotlin | Missing `)` on call; unclosed list; missing brace |
| `broken_swift.swift` | Swift | Missing `)` in params; unclosed array literal |
| `broken_typescript.ts` | TypeScript | Missing `)` in params; unclosed array |
| `broken_sql.sql` | SQL | Missing `)` in INSERT; unterminated string |
| `broken_bash.sh` | Bash | Missing `fi` and `done` (unexpected EOF) |
| `broken_lua.lua` | Lua | Missing `end` on function; unclosed table `{` |
| `broken_r.R` | R | Missing `)` on `paste`/`c` calls |
| `broken_perl.pl` | Perl | Missing semicolon; unclosed list; missing brace |
| `broken_scala.scala` | Scala | Missing `)` on `println`/`List`; unclosed object brace |
| `broken_c.c` | C | Missing `)` on `printf`; unclosed array; malformed for-loop |
| `broken_haskell.hs` | Haskell | Unterminated string; unclosed list literal |
| `broken_elixir.ex` | Elixir | Missing `)` on `IO.puts`; missing `end` for function |
| `broken_groovy.groovy` | Groovy | Missing `)` on `println`; unclosed list literal |
