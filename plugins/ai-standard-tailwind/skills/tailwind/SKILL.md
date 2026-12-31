---
name: tailwind
description: Tailwind classes and tailwind-variants tv() recipes. Use when writing or reviewing a recipe or a component's className handling, when a class or a caller's override doesn't apply, or when adding a theme token.
---

# Tailwind and tv()

A component builds its classes with one `tv()` call. The merge removes earlier classes that conflict with later ones, so the caller's `className`, appended last, wins. The space and scrolling rules apply to any Tailwind repo. The recipe rules need tailwind-variants.

The facts below were measured on tailwind-variants 4.1.0, tailwind-merge 3.7.0 and 3.7.1, and tailwindcss 4.3.3. After an upgrade, trace a recipe before you rely on them.

## Tracing a class

A **trace** is the class string a real recipe call returns, plus the CSS that string compiles to. Settle every question about which class wins with a trace. The tools use the versions installed in the package you run them from:

- `node ${CLAUDE_SKILL_DIR}/scripts/trace.mjs '<tv options as JSON>' '<props as JSON>'` prints every class that went into the merge and marks the ones the merge removed. For a slot, add `--slot <name>` and `--slot-props '<JSON>'`.
- `node ${CLAUDE_SKILL_DIR}/scripts/compile-classes.mjs --theme <theme.css> <classes…>` prints the CSS that Tailwind generates for those classes, in stylesheet order.
- `node ${CLAUDE_SKILL_DIR}/scripts/check-theme-merge.mjs --theme <theme.css> --config '<twMergeConfig as JSON>'` checks that every `@theme` color, radius, and shadow token merges like a built-in value. It exits 1 and lists those that do not.

### When a class doesn't apply

1. Trace the recipe call. If the class is missing from the output, the merge removed it. Find the later class in the same group with the same modifiers.
2. If the output holds two classes for one property, the merge didn't recognize the conflict. Compile both. The rule Tailwind emits later wins. Tailwind sorts by modifiers, then property, then class name, so `rounded-card` loses to `rounded-md`.
3. If a class compiles to nothing, it isn't a utility. Usually it names a color that isn't a token.

The step is done when you can name the cause and show the traced string and compiled CSS that prove it.

## Recipe rules

Apply every rule to every recipe and component you write or review.

1. **Configure the merge for theme names.** The default merge accepts any name as a color, but only T-shirt names (`sm`, `lg`, `2xl`) for radius, shadow, and font size. It ignores `rounded-card` and misreads `shadow-card` as a shadow color. A recipe that uses a non-color theme name must merge with `twMergeConfig: { extend: { theme: { radius: ['card'], shadow: ['card'] } } }`, best through one shared `tv`.
   - Use `extend`, because `override` replaces the whole scale.
   - `tailwind-variants/lite`'s `createTV` silently ignores `twMergeConfig`. With lite, inject `twMerge: extendTailwindMerge(twMergeConfig)` from tailwind-merge.
   - `tailwind-variants/config` accepts `twMergeConfig` but adds about 14 kB gzipped. The default entry throws on it.
   - The config belongs to the recipe being called, so a plain `tv` child of a configured parent loses it.
2. **Add a non-color token and its merge config in one change.** That covers `--radius-*`, `--shadow-*`, `--text-*`, and `--spacing-*`. Colors need no config. Give them names that aren't sizes.
3. **Pass class props to slot functions.** Write `s.root({ className })`. On the recipe call, `field({ className })` compiles but reaches no slot, not even `base`.
4. **Resolve two axes that set one property with a compound variant.** `tv()` emits variant classes in the order their keys are declared, and emits compounds after every variant. With `extend`, the child's keys come first, so a child's new axis loses every conflict with the parent's. `extend` appends to an existing value and never replaces it.
5. **Use color tokens.** Declare every color in the theme's stylesheet.
6. **Destructure every variant key by name, and spread `...rest` before `className`.** React renders a string variant left in `rest` as a DOM attribute.
7. **Type `classNames` from the slots.** Use `Partial<Record<Exclude<keyof ReturnType<typeof recipe>, 'base' | 'root'>, string>>`, or an explicit union. A slotted recipe always has a phantom `base` slot. It and every other empty slot return `''`, so give every slot you render a class.
8. **Repeat the modifier an override replaces, spelled the same way.** `data-focus-visible:ring-4` replaces `data-focus-visible:ring-2`. A bare `ring-4` or `data-[focus-visible]:ring-4` stays beside it, because the merge compares modifiers as text.
9. **Drive a state the user must see from an attribute.** Write `aria-invalid:border-negative` or `data-[tone=negative]:border-negative`, which a caller's plain class can't remove. Any caller class that sets the same property removes a plain-class state such as `invalid: { true: … }`.

## Space and scrolling

- **A shadowed control reserves its shadow.** A control that draws an offset shadow outside its border box takes a margin of the same size, so the next control keeps its gap. Use a physical margin (`mr-*`, `mb-*`), because a shadow and a translate are physical.
- **Nothing measures a sticky offset.** A sticky header sticks at `top-0` of its own scroll box. Each element between the page frame and the scroll box is a flex column with `min-h-0`, or the box grows to its content and never scrolls.

## Where the tailwind-variants docs are wrong for 4.1.0

- The Overrides page says class props on the recipe call reach the `base` slot. They reach no slot (rule 3).
- The TypeScript page says a variant without a default stays required. Every `VariantProps` key is optional. To require one, write `Omit<V, 'k'> & Required<Pick<V, 'k'>>`.
- The Extending page's `iconOnly` example never applies its `px-0` (rule 4).
