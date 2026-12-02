# OFM VA Design System

## Direction

Dot-Grid Minimalism: a dark, precise workspace with a regular field of micro-points and an electric-blue signal color. The texture supports the technical character without competing with offers, profile details, or messages.

## Palette

- Page: `#080c14`, overlaid with a low-contrast 18px radial micro-dot grid.
- Surfaces: `#0f1623`, raised `#141e2e`, soft `#1a2639`.
- Text: `#edf3ff`; secondary `#a9b6ca`; quiet `#8796ad`.
- Borders: `#263449` and `#374b66`.
- Primary accent: `#63adff`; interactive hover: `#83c0ff`.
- Destructive and warning states retain distinct semantic colors.

## Components and layout

Use Inter for body and interface text, with Space Grotesk for headings and the wordmark. Keep role sizes and weights consistent, restrained 6–8px control radii, thin blue-slate outlines, and clear text contrast. Primary actions use a solid blue fill with dark text. Inputs have a darker inset surface and a visible blue focus state. Active navigation, selected filters, and chat messages use muted navy-blue fills rather than glow effects.

Use a consistent family of 18px rounded-stroke SVG utility icons for navigation, search, actions, and states. Keep platform logos as their supplied brand assets.

The sign-in page keeps its two-column product explanation and account flow on wide screens, stacking on mobile. Authenticated pages retain the shared sidebar/top-bar workspace and collapse the sidebar into the existing mobile menu. Panels remain quiet, solid surfaces over the dotted page background.

The wordmark keeps an outlined empty logo slot until an administrator uploads the site image. The profile editor previews a member-owned photo and clearly separates community-facing name/photo from private personal details. Community notifications use compact actionable message bubbles and unread counts on the chat modes.

Offer cards show the complete description, the selected network or role labels, and a quiet unique-view count. The admin offer form allows up to three network or role selections.

The community composer accepts image attachments with a local preview. Messages show compact owner-only edit and delete actions; private chat photos remain in private storage and are signed only for message participants.

The community uses a two-pane messaging layout: the public room and accepted contacts stay in a compact conversation list beside the active thread. Member discovery and friend requests remain available in the sidebar; narrow screens stack the contact list above the conversation. Keep the existing dark navy surfaces and blue accent.

The admin area includes a live presence panel: active users seen during the last five minutes and a horizontal country breakdown refreshed every fifteen seconds. Only admins can read the aggregates. The country is estimated from the connection IP through the configured GeoIP provider; retain only the country and recent activity.

## Interaction

Preserve the existing email/password flow, six-digit confirmation, Google and Discord sign-in, workspace navigation, and reduced-motion behavior. The dot grid stays still while very subtle blue ambient glows drift slowly behind it; disable this motion for users who prefer reduced motion. Blue consistently marks focus, selection, and primary action; red and amber continue to communicate errors and warnings. Keep profile presentation, location, and portfolio private; only the display name and profile photo appear in community lists.
