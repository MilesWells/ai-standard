# Stories

- Name each story for the behavior it shows, and give it a `play` that asserts that behavior. A story that only renders proves nothing a screenshot does not.
- Test each behavior in the cheapest layer that can show it:
  1. A plain test for a pure function, such as a parser or the words for a refusal.
  2. A component story for what a form or panel does alone: its fields, what it sends, its refusals, and how it looks without permission.
  3. A story of a whole page for what needs the route tree: the address, a redirect, a 404, or a command that refreshes another panel.
  4. An end-to-end test for what needs the real server: a cookie, a socket, server rendering, or a stored row.
- A presentational component gets a small `Host` that holds its state with `useState` and prints what it reports.
- The browser sends scroll and resize events on a later frame. A play that causes one, then acts on what the event updates, waits two frames first: `await new Promise(settled => requestAnimationFrame(() => requestAnimationFrame(settled)))`.
- A layout that must not wrap gets a story at 320 px with a play that measures it. Storybook's font can be narrower than the app's, so also check the running app.
- Look at every new screenshot baseline before you commit it, and confirm with `git status` that only the new files appear. Do not run the suite with an update flag, which can rewrite every baseline. To retake one on purpose, delete that baseline and run the suite again.
