---
name: react-aria
description: react-aria and react-stately hooks. Use when writing or reviewing a component built on one (button, link, field, select, menu, combo box, tooltip, toast, dialog), or a story that tests one.
---

# react-aria hooks

These rules are for the hooks, not for React Aria Components. They were measured on react-aria 3.53.1 and react-stately 3.51.0. After an upgrade, or when the docs are silent, read the installed source under `node_modules/react-aria/dist/private/` and `react-stately/dist/private/`, and measure in a browser before you rely on it.

## The shape

```tsx
const local = useObjectRef(ref)
const { xProps, isPressed } = useX(aria, local)
const { focusProps, isFocusVisible } = useFocusRing()
<button ref={local}
  {...mergeProps(xProps, focusProps)}
  data-pressed={isPressed || undefined}
  data-focus-visible={isFocusVisible || undefined}
  className={styles({ tone, className })} />
```

## Rules

- **Merge, never spread twice.** `useButton` and `useFocusRing` both return `onFocus` and `onBlur`; `{...a} {...b}` drops the first set and the caller's `onFocus` silently stops running.
- **One owner per handler.** `mergeProps` chains handlers, so a handler present in two of the merged objects runs twice. Give each to exactly one object.
- **State attributes end in `|| undefined`.** React writes `false` as `"false"`, and `data-pressed:` matches any value.
- **Rings by element.** Pressables style `data-focus-visible:`, which shows for keyboard focus only. Text inputs style the CSS `focus-visible:` pseudo-class. It is true on a mouse click into an input, where `isFocusVisible` is false.
- **Some outputs feed `useButton`.** `useSelect`'s `triggerProps` and `useToast`'s `closeButtonProps` are `AriaButtonProps`, not DOM props. Pass them through `useButton`, then spread the result.
- **The element the hook is told about is the element you render.** A `useButton` with `elementType: 'div'` on a `<button>` drops `type="button"`.
- **react-aria owns the accessible names it generates.** Spread `labelProps` on every `<label>`; keep the toast close button's built-in `aria-label="Close"`. Tests find controls by both.
- **Current names.** Select takes `value` and `onChange`. `selectedKey` and `onSelectionChange` are deprecated. Import from the `react-aria` root, except `filterDOMProps`, which comes from `react-aria/filterDOMProps`.

## Per component

Read the matching file before writing or reviewing the component:

- [links.md](links.md) for a link component, or anything under TanStack Router's `createLink`. The router's `onClick` goes on the element, not into `useLink`.
- [fields.md](fields.md) for `useTextField`, numeric fields, and validation.
- [select.md](select.md) for `useSelect`, popovers, and listboxes.
- [toasts.md](toasts.md) for `useToast`, its queue, and its region.

### Menu

- `menuTriggerProps` are `AriaButtonProps`. Pass them through `useButton`.
- The popover is portalled to `document.body`, outside the trigger's container. Code that asks whether focus is still inside the trigger's region follows the trigger's `aria-controls` to the menu.
- Tab and Shift+Tab while open must close the menu and return focus to the trigger. Handle Tab in a window capture listener, as [select.md](select.md) shows. Without the listener, the modal popover sends focus to `body` and leaves the menu open.

### Combo box

- A blur on the input is not always a person leaving. When the list opens on the chosen option, react-aria moves virtual focus and dispatches a `blur` whose `relatedTarget` is the option, while the input keeps the real focus. It does so when effects run twice, as under `StrictMode`. A handler that resets the search on blur must ignore that one.

### Non-modal popover

- react-aria caps the popover's height to the space beside the field when it opens. A search opens it with one line, so results that arrive later hit a cap that is too small, and react-aria lifts the cap inside its resize observer. Chrome reports that as `ResizeObserver loop completed with undelivered notifications`. Take the cap off with `max-height: none !important`.
- The popover's content must then cap its own height. `50dvh - 4rem` fits above or below the field in any window.

### Tooltip

- It opens on mouse hover after a delay of about 1.5 to 1.8 s, and at once on keyboard focus. A test that hovers one waits for `role=tooltip` with a timeout of 4 s. While open, the bubble describes the trigger through `aria-describedby`.
- react-aria opens on hover only when the last input was a pointer, and `pointerenter` fires before `pointermove`. So a hover that is the page's first pointer input opens nothing. Open the tooltip on the first mouse move over the trigger instead.
- react-aria opens no tooltip on a touch tap. Open it yourself when a touch lifts, unless it was open before the press, so a second tap closes it. A tap elsewhere closes it through blur.
- Text that a phone user must read needs a button that toggles the tooltip on press, with `shouldCloseOnPress: false` on the trigger.

### Simulated input in stories

- Chrome sends real pointer events for its own resting mouse while a story runs. After a simulated hover or press, a real `pointerover` or `pointerleave` can end it, because both mice share pointer id 1. Use touch (`[TouchA]`, or `[TouchA>]` and `[/TouchA]` to hold) unless the story is about hover.

## Verify

Prove interaction behavior in a real browser with real input. jsdom output and the source show where to look, and only a browser run shows what happens. A component is done when its story drives every input in its row and each one passes.

| Component | Inputs the story drives |
| --- | --- |
| Button | mouse, Enter held (one press), Tab (ring), caller `onFocus` fires |
| Link | click, **Enter**, ctrl-click, hover preload; a marker set before Enter survives (no reload) |
| Text field | label by `label.control`, error id in `aria-describedby`, mouse-click ring |
| Select | mouse, ArrowDown/Enter/Escape, type-ahead, **Tab while open** |
| Toasts | each timeout on fake timers, the visible limit, F6 then close returns focus |
| Menu | click, ArrowDown/Enter/Escape, Enter on an item, **Tab and Shift+Tab while open**, right edge of the viewport |
| Tooltip | hover after the delay, hover as the first pointer input, keyboard focus and `aria-describedby` |
| Tooltip button | hover, Tab, a tap at 375 px opens and a second tap closes |

When a probe navigates, serve it over http with browser history. Hash history keeps a native navigation inside the page, which hides a full page load.
