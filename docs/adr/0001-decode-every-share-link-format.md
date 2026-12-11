# Decode every share link format that was ever published

Share links are posted in forums and chats, and saved builds keep their query in each player's browser, so no format can be retired. The share link codec (`src/services/urlCodecService.ts`) therefore keeps a decoder for every legacy format, even though the app writes only the compact format. Remove a legacy decoder only together with a decision that breaks those links, and record that decision in a new ADR.

## Consequences

- Changing the meaning of a stored value breaks old links even when the parser is untouched. Perk IDs, weapon `numId`s and string IDs, attribute IDs, column type names, and column type indexes must keep their meaning.
- A perk link carries the perk's tier, and the decoder drops a perk whose tier no longer matches `perks.json`. A game patch that moves a perk to another tier therefore removes it from existing links.
