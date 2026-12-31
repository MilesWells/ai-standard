# Links: `useLink` under `createLink`

Measured with `@tanstack/react-router` 1.170.43 (router-core 1.171.36).

## The link to write

```tsx
const PASSED = new Set(['onMouseEnter', 'onMouseLeave', 'onTouchStart', 'style', 'target'])

export function Anchor({ className, ref, children, onClick, ...props }: AnchorProps) {
  const local = useObjectRef(ref)
  const { linkProps } = useLink(props, local)
  const { focusProps, isFocusVisible } = useFocusRing()
  const dom = filterDOMProps(props, { isLink: true, labelable: true, propNames: PASSED })
  return <a ref={local} {...mergeProps(dom, { onClick }, linkProps, focusProps)}
    data-focus-visible={isFocusVisible || undefined} className={className}>{children}</a>
}
export const Link = createLink(Anchor)
```

## Why each part

- **`onClick` on the element.** If the router's `onClick` goes into `useLink`, Enter bypasses it. During a keyboard press `usePress` lets the browser's own click through without preventing it, so the browser follows `href`. `usePress` calls `onClick` only on key up. Under browser history Enter becomes a full page load.
- **`onClick` exactly once.** Listing it in `PASSED` as well runs the caller's handler twice on Enter and on ctrl-click. A mouse click hides the problem, because the router skips an event that is already prevented.
- **`PASSED` carries the preload handlers.** `useLink` drops `onMouseEnter`, `onMouseLeave`, and `onTouchStart`, and without them hover and touch preload stop. Focus preload still works, because `useLink` passes `onFocus` on.
- **No react-aria `RouterProvider`.** Wiring it to `router.navigate({ href })` fixes the reload, but the loader runs twice on every Enter, and under hash history it navigates to the wrong place first.

## Measured, for the fixed Anchor

A click, Enter, and `el.click()` each navigate in the client and run the caller's `onClick` once. A ctrl-click leaves the router where it is, opens a new tab, and runs `onClick` once. Hover runs the loader with `preload: true`. The active link has `data-status="active"`, `aria-current="page"`, and `class="active"`.
