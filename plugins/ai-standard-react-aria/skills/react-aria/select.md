# Select: state plus five hooks

## Composition

Call `useSelectState(props)` once. Every hook below takes that state.

| Call | Spread onto |
| --- | --- |
| `useSelect(props, state, triggerRef)` | `labelProps` on the `<label>`, `valueProps` on the value `<span>`, `hiddenSelectProps` on `<HiddenSelect>` |
| `useButton(triggerProps, triggerRef)` | trigger `<button>` |
| `usePopover({ triggerRef, popoverRef }, state)` | inside `<Overlay>`: underlay `<div>`, popover `<div>` with a `<DismissButton onDismiss={state.close}>` before and after the list |
| `useListBox(menuProps, state, ref)` | `<ul>`, rendered only while `state.isOpen` |
| `useOption({ key }, state, ref)` | each `<li>` |

Children are `<Item key="min">minutes</Item>` from react-stately. The key is the value `onChange` receives and the value the form submits, so use the domain's codes as keys.

## What tests can rely on

- The trigger is a `button[aria-haspopup=listbox]`. Its `aria-labelledby` names the value's id, then the label's id.
- The `<label>` has an id and no `for`.
- The trigger's text, without its `aria-hidden` parts, is the chosen option.
- No `[role=listbox]` exists while the list is closed.
- `HiddenSelect` is a native `<select name>` in a 1px `aria-hidden` box. Setting its value updates the state, which is how autofill works.

## Tab while open

With the composition above, Tab leaves the list open and puts focus on `<body>`. Three behaviors combine:

1. `Overlay` wraps the list in `FocusScope restoreFocus`, which handles Tab in a document capture listener. It looks for the next tabbable element after the trigger.
2. The modal popover has made the rest of the page `inert`, so the listener finds nothing. It prevents the key, stops the event, and blurs.
3. `useOverlay` ignores a blur to `<body>`, and it handles Escape on the popover, which no longer has focus.

Handle Tab in a `window` capture listener, which runs before the document listener:

```tsx
useEffect(() => {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !listRef.current?.contains(document.activeElement)) return
    e.preventDefault(); e.stopPropagation()
    const focused = state.selectionManager.focusedKey
    if (focused != null) state.setValue(focused)
    state.close()
    triggerRef.current?.focus()
  }
  window.addEventListener('keydown', onKeyDown, true)
  return () => window.removeEventListener('keydown', onKeyDown, true)
}, [state, triggerRef])
```

## Keyboard, as measured

ArrowDown, Space, or Enter opens the list with focus on the selected option. Enter selects and closes, Escape closes, and both return focus to the trigger. Typing on the closed trigger changes the value without opening the list, as a native select does.
