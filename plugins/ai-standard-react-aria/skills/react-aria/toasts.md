# Toasts: queue, region, toast

## Composition

- `ToastQueue` from react-stately is a class instance that lives outside React. `add(content, { timeout, onClose })` returns a key, and `close(key)` removes that toast. Create the queue in a provider component with `useState(() => new ToastQueue({ maxVisibleToasts: 4 }))`, and hand out a notify function through context. A module-level queue is shared by every request a server process renders.
- `useToastQueue(queue)` subscribes a component to the queue. Call `useToastRegion({}, state, ref)` for the region and `useToast({ toast }, state, ref)` for each toast, and pass `closeButtonProps` through `useButton`.

## What tests can rely on

The region is a `role="region"` whose label counts its toasts ("2 notifications."). Each toast is a `role="alertdialog"`. Its message is a `role="alert"`, which screen readers announce at once. The close button has `aria-label="Close"` from react-aria's strings.

## Timing and order

- A toast nobody touches closes at exactly its timeout. The docs set 5 s as the minimum.
- Hover or focus in the region pauses every visible timer, and each resumes with the time it had left.
- The newest toasts show first, and only the first `maxVisibleToasts` are visible. A timer starts when its toast mounts and pauses when it unmounts. So a toast pushed out by newer ones comes back with a full timeout. When error toasts must stay visible, give them their own queue and region.

## Focus

F6 reaches the region. Tab goes to the newest toast, then its close button. Closing by keyboard moves focus to the next toast, and closing the last returns it to where it was. Closing with the mouse leaves focus in place, and the other timers keep running.
