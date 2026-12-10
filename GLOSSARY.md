# The Last Spell Planner

A planner where players design a hero for the game "The Last Spell" and share the plan as a link.

## Language

**Build**:
One planned hero: its perk columns, ranked weapons, starred attributes, and a name.
_Avoid_: planner state (in prose), loadout

**Racial column**:
The sixth perk column, whose type follows the build's race: misc for humans, dwarf or elf otherwise.

**Share link**:
A URL that carries a whole **Build** in its query string, so that anyone who opens it sees the same **Build**.
_Avoid_: build URL, permalink

**Compact share link**:
The current **Share link** form: a plain-text name and one URL-safe base64 value that holds the rest of the **Build**.

**Legacy share link**:
A **Share link** in a form written before 2026-03-01, with one query parameter per perk column, weapons, and attributes. These links still exist and must keep opening.
_Avoid_: old URL, v1 link

**Saved build**:
A **Build** stored in one browser under a name, so the player can reopen it from the sidebar.
_Avoid_: favourite, bookmark
