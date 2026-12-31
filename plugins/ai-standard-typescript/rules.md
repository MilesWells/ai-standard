# ai-standard-typescript rules are loaded

Read `pstack:typescript-best-practices` before you write or review TypeScript.

- **Do not assert types.** Write no `as` casts and no `!` where a check, a narrower type, or a parser can prove the type. Parse external data at the boundary instead.
- **Fix a lint or type error at its root.** Do not suppress a rule, and do not add an override that turns one off for a file.
- **Replace a deprecated API when you touch its caller.**
- **Put logic that runs without a page in a `.ts` file**, not in a component file, so a script or a plain test can import it.
- `@ai-standard/checks/eslint/type-rules` holds the lint rules that enforce this. Use them with typescript-eslint's `recommendedTypeChecked` config.
