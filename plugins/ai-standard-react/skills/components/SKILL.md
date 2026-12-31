---
name: components
description: How to shape React components, forms, inputs, tables, and their stories. Use when writing, splitting, or reviewing a .tsx component or story, or when one-component-per-file, component-has-stories, or no-nested-ternary reports an error.
---

# React components

A component does one job, lives in its own file, and has its own stories. A reader opens one file and follows it top to bottom. Plain code that repeats a few lines beats a shared abstraction the reader must open to understand.

## Rules

Apply every rule to the code you write and to the code you review. Each rule ends with its reason.

1. **Keep it simple.** A component's code lives in the component. Share only plain presentational components with ordinary props and small pure functions. Write the logic out where it is used, with no generic configurable hook, codec or descriptor layer, conditional-spread prop trick, or mapped or conditional type. Reason: a reader follows one file, and abstraction moves the complexity instead of removing it.
2. **One component per file, with its stories beside it.** Reason: a reader finds a component by its file name, and each component's stories pin its behavior.
3. **One component per use.** A prop that picks the data or the style for the same markup is fine. A prop that picks different markup, fields, words, or behavior is a mode, and so is a set of props that callers always pass together. Write one component for each mode, even when a library takes the behavior as an option. Reason: each component then holds only its own case, with no branch for another caller.
4. **One input per kind of value.** Write `DurationInput`, not a generic input that branches on `kind`. An input takes its field's props (`label`, `value`, `onChange`) and knows nothing about the form around it. Reason: rule 3, applied to inputs.
5. **A form owns its contract and its state.** It calls its own command or mutation, checks its own permission, and keeps its fields in plain `useState`. A caller passes only what the form cannot find itself, usually the record it edits and an `onDone`. Reason: a reader sees everything the form does in one file.
6. **A prop exists only when the caller knows something the component does not.** If every caller passes the same value, it is not a prop. Reason: each such prop is one more thing every caller must get right.
7. **Names say what they hold.** In a form that means `ProfileFields`, `fieldsFrom`, `editedFields`. Not `Text`, `EMPTY`, or `textOf`. Reason: the reader learns what a value is without reading its definition.
8. **Branch with `if`/`else`, a lookup table, or a small named function.** Use one ternary per expression at most. Reason: a chain of ternaries hides which condition leads to which result.
9. **State with more than two cases is one named state, not several flags.** Reason: flags allow combinations that should not exist.
10. **A form resets when it is closed or the page is left.** Give it no undo or reset button. Reason: the button adds state and markup for something closing the form already does.
11. **A route file holds its route and its screen.** Every other component the screen renders has its own file. Reason: rule 2, applied to routes.
12. **A control shows what it does before anyone uses it, and a change of its state moves nothing around it.** An unsorted column header draws a neutral icon the size of its sorted arrow. Measure the size before and after in the component's story. Reason: a layout that shifts under the pointer causes wrong clicks.

`@ai-standard/checks` enforces rule 2 with `one-component-per-file` and `component-has-stories`, and ESLint's `no-nested-ternary` enforces rule 8. Never add an override that turns one off for a file. Fix the file instead.

A part of a design system follows the rules that are not about forms or routes. A component that knows nothing about the domain, with no router, data hook, or domain wording, belongs there.

## Tables and lists

- Every table has a default order that a reader can see. Order it by a column it shows, never by an id it does not show.
- A paged list sorts and filters on the server, because the client holds only the loaded pages. Show no count or total over the rows, for the same reason. A total the page needs comes from the server with the first page.
- A row that opens its record is one link. The row is `relative`, and the first cell's link has a pseudo-element that covers the row. The link's text names the record, so a screen reader reads one link per row.
- A list whose search a person returns to with Back keeps its search, filters, and sort in the address. Personal data, such as an email, stays out of the address.

## Stories

Read [stories.md](stories.md) before you write or change a story.

## How to split a component

1. Pin the behavior first with stories or screenshots. A refactor passes with no change to them.
2. List the modes the component switches on. Each becomes a component. Move each mode's schema, labels, permission, and command into that component's file.
3. Move markup that every mode repeats into a small presentational part, with props only for what differs between modes.
4. Migrate every caller and delete the old component in the same change. When a split makes a page swap one component for another, the swap remounts the element and can drop keyboard focus. If that fails a story, the story wins: keep one component and record why in the PR's Decisions.
5. Write stories for each new component, then run every check.

## Worked example

Five settings pages once shared one `SettingsForm`. It took a schema, a field table, `allowed`, and `onSubmit`, and its one input branched on each field's `kind`. A first split moved that into a `useSettingsDraft` hook and a typed codec layer. That failed review, because the complexity had moved instead of going away.

The result that passed is five forms, each of which reads top to bottom in one file:

1. A `GroupFields` type, and a `fieldsFrom(group)` function that turns the record into the text the inputs show.
2. The form's own permission check and its own command.
3. `useState` for `editedFields`, `reason`, and `tried`. The fields nobody has edited follow the live record: `{ ...fieldsFrom(group), ...editedFields }`.
4. Each field read with a pure function, such as `readCount`, which returns a value or an error.
5. A patch built with one `if` per changed field.
6. `canSubmit`, which is false while the command is pending, and a `submit` that marks the form tried, sends, and calls `onDone`.
7. The markup.

The five forms repeat the `reason`, `tried`, and submit lines. Rule 1 accepts that repetition.
