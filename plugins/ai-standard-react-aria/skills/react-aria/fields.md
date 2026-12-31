# Fields: `useTextField`

## Wiring

- The hook returns four prop objects. `labelProps` goes on the `<label>` and gives it an `id` and `for`. `inputProps` goes on the `<input>`. `descriptionProps` and `errorMessageProps` give their `<p>` elements ids.
- `aria-describedby` lists the description id, then the error id. The error id is there only while `isInvalid`.
- Render the description only when one is given, and the error only while `isInvalid`. With no description the client drops its id, but server HTML still names it until hydration.
- Type `label` as a required `string`. Without a label, react-aria only warns in the console.
- Input attributes such as `inputMode`, `name`, `autoComplete`, `pattern`, `enterKeyHint`, and `data-*` reach the `<input>`. `onChange` receives the string, not the event.

## Validation

| Mode | Shows the error | Blocks submit |
| --- | --- | --- |
| `validate`, `validationBehavior: 'aria'` (the hooks' default) | every keystroke | no |
| `validate`, `'native'` | on blur or submit | yes, and focuses the field |
| `isInvalid` + `errorMessage` | when you set it | your handler decides |

Numeric and percentage fields use the third mode. Run your parser on submit, then pass `isInvalid={error !== null}` and `errorMessage={error}`. Clear the error in `onChange` when it should go as the person types. In aria mode `validate` flags half-typed values such as `2.` and never blocks a bad submit.

Native mode renders `required=""` and `title=""`; aria mode renders `aria-required="true"`.
