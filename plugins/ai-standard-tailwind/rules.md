# ai-standard-tailwind rules are loaded

Read the `ai-standard-tailwind:tailwind` skill before you write or review a `tv()` recipe or a component's `className` handling, when a class or an override does not apply, and when you add a theme token.

- Use theme tokens instead of raw color values.
- Write the canonical class: `data-pressed:` for `data-[pressed]:`, `w-93.75` for `w-[375px]`, `size-80` for `h-80 w-80`. The `better-tailwindcss/enforce-canonical-classes` lint rule rewrites most of them. Run the formatter after it, because the class order can change.
