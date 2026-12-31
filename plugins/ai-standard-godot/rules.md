# ai-standard-godot rules are loaded

Follow the GDScript style guide; `gdformat` and `gdlint` enforce most of it. Type every variable, parameter, and return.

- **Names.** A name that holds an id ends in `_id`, and one that holds a count ends in `_count`. Signals are past-tense events, such as `health_changed`. Input action names, group names, and the keys of saved data follow the naming rules too. Saved data that players already have keeps the names it was written with.
- **Comments.** Only `# gdlint:` directives and `#region` / `#endregion` may be comments.
- **Rules apart from nodes.** Keep game rules in plain scripts that take values and return values, so a GUT test can run them without a scene tree. Nodes read input, call those rules, and show the result.
- **One type per concept.** Each concept that `GLOSSARY.md` names has one type that holds its rules. If the concept has no type yet, create one before you add the rule to a player, a mob, or a map.
- **Variants.** Express a variant as a subclass or a named property. A null value must not stand for a game rule.
- **Resources.** Keep values that belong together in one resource, not in arrays whose positions must match.
- **One source for a value.** Read a value from the place that defines it, such as a size from its collision shape, so no script holds a copy.
- **Signals.** An object finishes its own work before it emits a signal. A listener never writes a value back for the emitter to read.
- **Typed calls.** Call methods on a typed reference. `has_method()` and `call()` hide the dependency from the compile check.
- **Test code outside the game.** Game scripts do not know about replays or tests. A test scene contains the same nodes as a real map, so the game needs no null checks for it.
- **Scenes.** When scenes share nodes, instance one scene. Edit `.tscn` and `.tres` files as text only for small, clear changes, such as a property value. Make structural changes in a way that Godot itself writes.
- **Addons.** Do not edit a vendored addon. Upgrade it whole.
- **Test layers, cheapest first.** A rule in a plain GUT test, a node's wiring in a GUT test that adds the scene, then how it looks on the running game. A visual check needs a deterministic scene: seed any random number generator, and take no input.
