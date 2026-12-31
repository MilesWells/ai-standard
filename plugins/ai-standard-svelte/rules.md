# ai-standard-svelte rules are loaded

Shape every component by the `ai-standard-svelte:components` skill. Read it before you write, split, or review a `.svelte` file.

- Write Svelte 5 runes only (`$props`, `$state`, snippets, `onclick=`). Use no legacy syntax (`export let`, `<slot>`, `on:`, `class:`).
- Put a blank line between sibling DOM nodes in markup (elements, components, blocks), but not between SVG children or `<head>` children.
- Write no comments in markup or `<style>`. A bare `svelte-ignore` is allowed.
