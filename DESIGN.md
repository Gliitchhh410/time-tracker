# Time Tracker design handoff

## Instructions for Codex

Implement the agreed **Daily Register** design in the existing Expo React Native employee client and React, Vite and Tailwind manager dashboard. Open the [interactive reference](design/Daily-Register.html) first. It is self-contained and runs offline. Use the [transparent hourglass](design/Time-Tracker.png) as the brand mark. Both files are in this repository.

This reference supersedes the earlier black-and-white dashboard, colorful cards, serif-heavy mockups and earlier typography examples. Keep the warm paper palette, thin rules, restrained burgundy and chronological layout. The latest typography pass uses **Geist Sans throughout**, including titles, names, timer, totals, navigation, form controls and dialogs. Keep these decisions consistent as new features land.

Use the prototype for visual hierarchy, content placement and interaction feedback. Build native components on mobile and semantic React components on the web. Preserve existing routes, data contracts, role checks, business logic and working features. The prototype toolbar, Compare mode, screen picker and phone frame are review tools only. Leave them out of the products.

## How to review

Open the HTML in a browser. Choose **Mobile**, **Manager** or **Compare**. Use **Jump to screen** to check these 19 starting states.

| Surface | Screens and interactions |
| --- | --- |
| Employee clock | Before shift, Working, On break, Completed. Include planned and actual times, break accounting, a clock-out confirmation and a receipt linking to History. |
| Employee tabs | Clock, Shifts, History, Profile. Check week navigation, expanded records, weekly totals, status, photo fallback, theme, reminder switches and sign out. |
| Employee account | Sign in, Create account, Verify email, Forgot password, Reset link, New password, Password updated. Retain input through errors. |
| Manager | Overview, Time entries, Shift planner, Reports, Manager sign in. Check review, correction, approval, add/edit/cancel shift, filters, periods and export. |

The demo clock jumps between sample times. Edits are temporary, the two previews have independent fixtures, and account and notification flows are illustrative. Keep production time and permissions server-authoritative. Calculate net time and overtime from real records. Retain loading, retry, empty, validation, confirmation and disabled states even where the reference only shows a happy path. Never use the mock sign-in or hard-coded staff identities as authentication.

## Visual system

| Token | Light | Dark |
| --- | --- | --- |
| Main surface | #FCF8F1 | #211D1A |
| Sidebar or secondary surface | #F0E9DF | #191613 |
| Text | #281B17 | #FAF1E6 |
| Secondary text | #75675F | #C0AFA2 |
| Hairline | #D7CBC0 | #50453F |
| Accent text and active indicators | #831B2A | #EEA69E |
| Selected surface | #F4E7E2 | #3E2A28 |
| Primary action | #801829 with #FFF9F1 text | Same |

- Use one shared type scale and shared control styles per platform. Load Geist locally. The reference embeds the variable font and its license. Use lining tabular numerals, 24-hour display times and stable timer widths.
- Mobile screen titles use 32px at weight 620. Desktop titles scale from 36 to 54px. Section titles use 19–23px. Body text uses 15px at 450. Settings and mobile actions use 16px at 520–580. Supporting labels and tabs use 14px. Reserve smaller sizes for captions and table headers.
- Use a centered hourglass on mobile and an hourglass alone in manager navigation. No visible product name beside it. Keep an accessible label. Use a circular neutral silhouette for missing photos, never initials.
- Group related content with alignment, spacing, single hairlines and a double rule below primary headings. Avoid repeated cards, floating decorations, gradients, emoji, colored metric tiles and ornamental shadows.
- The phone Clock combines location, logo and current time in one row. Keep the timer prominent and both actions reachable. The event line connects dot centers with no protruding ends. Keep bottom tabs visible above the safe area. Let content scroll on shorter phones.
- Manager Overview puts the roster first, grouped by working status. Place weekly summary and pending reviews beside it on wide screens. Collapse to horizontal navigation and stack sections at narrower widths. Keep dense tables locally scrollable without shifting the page.

## Interaction rules

- Share the same hover, focus, pressed and disabled treatments across tabs, buttons, inputs, planner cells and dialog actions. No text underlines, font swaps, scaling or position changes on hover. Static dates, employee rows and totals should not imply clickability.
- Hover-capable pointers get a quiet 7% accent tint on secondary controls, 13% on press. Primary actions darken to #69101F on hover and #500E19 on press. Keep a visible 2px focus outline. Provide touch feedback and generous targets on mobile.
- For Shifts and History, keep the logo, heading, arrows and footer mounted when changing weeks. Animate just the range and records in the direction of travel. The reference uses 16px over 270ms and 24px over 330ms respectively. Cancel interrupted transitions. Preserve the existing selection and focus.
- Tab content slides and fades briefly, with a sliding active indicator. Use subtle dialog and clock-state transitions. Honor reduced-motion preferences in the product. The preview has an explicit Motion switch for review.
- Scrollbars should retain native scrolling, appear while in use and fade after 800ms idle without layout movement. Keep the thumb visible while dragging.

## Acceptance checks

1. Compare both themes at 360 and 390px phone widths, 768px tablet, and 1280 and 1440px desktop. Check long names, large totals, small screens, keyboard access and visible focus.
2. Run the entire shift lifecycle including a break. Verify the work timer pauses, the timeline stays aligned and the receipt agrees with History.
3. Change weeks repeatedly on both employee list screens. The title, logo and navigation must stay still. Check the empty week and return to this week.
4. Check every account form, settings switch, manager filter, date control, dialog, planner action, report and export. Verify text and hover styling in context, including nested controls.
5. Run the existing dashboard build and lint, mobile type check and relevant workflow tests. Document any deliberate differences from the reference.
