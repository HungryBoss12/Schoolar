# Schoolar hero design rules

Reviewed against Schoolar revision `d3059d3`. Values describe the shipped landing hero and navigation. The last section identifies changes I recommend. Dimensions are CSS pixels unless marked otherwise. Type is **size / line height**. Padding follows CSS order. Measurements are rounded to two decimals where useful.

## What matches the reference

| Capture | Cal.com | Schoolar |
| --- | --- | --- |
| Desktop, 1440 × 900 | [First screen](calcom/viewport-1440x900.png) · [Hero](calcom/hero-1440x900.png) · [Widget](calcom/widget-1440x900.png) | [First screen](schoolar/viewport-1440x900.png) · [Hero](schoolar/hero-1440x900.png) · [Widget](schoolar/widget-1440x900.png) |
| Mobile, 390 × 844 | [First screen](calcom/viewport-390x844.png) · [Hero](calcom/hero-390x844.png) · [Widget](calcom/widget-390x844.png) | [First screen](schoolar/viewport-390x844.png) · [Hero](schoolar/hero-390x844.png) · [Widget](schoolar/widget-390x844.png) |

I compared [Cal.com’s computed styles](calcom/hero-tokens.json) with the local Schoolar page in Playwright Chromium. The following outer boxes agree at both sizes. Each cell gives **width × height, then top edge from the unscrolled viewport**.

| Element | 1440 × 900 | 390 × 844 |
| --- | --- | --- |
| Header | 1320 × 64 at 8 | 374 × 64 at 8 |
| Headline | 980 × 172.78 at 300 | 346 × 136.08 at 238 |
| Supporting line | 1292 × 28 at 492.78 | 346 × 47.59 at 390.08 |
| Primary action | 312 × 64 at 552.78 | 346 × 56 at 469.67 |
| Illustrated preview frame | 1292 × 614 at 801.78 | 346 × 684 at 803.67 |
| Booking window | 933 × 440 at 895.78 | 322 × 606 at 857.67 |

Schoolar uses tighter headline tracking than Cal.com’s `−0.01em`. The mobile school photo is about 59 × 34 compared with 63 × 41 in the reference. The smaller first line keeps “Find peer tutors.” together. Schoolar uses the reference browser toolbar space for preview modes and playback. On mobile, the shorter detail and calendar areas leave room for all five time slots across two rows.

## 1. Establish a single reading order

Center the landing message. Align the header logo, subcopy box and preview frame to the same left edge, **74** on desktop and **22** on mobile. Use left alignment for the booking content. On other pages, retain that shared edge and keep task content left aligned.

| Constraint | Desktop | Mobile at 390 |
| --- | --- | --- |
| Header and hero width | `min(1320px, 100% - 48px)` | `100% - 16px` |
| Header outer top inset, sticky offset | 8, 8 | 8, 8 |
| Header padding, main gap, account-action gap | 0 14, 24, 16 | 0 14, 8, 12 |
| Intro padding | 168 14 96 | 112 14 96 |
| Badge to title | 28 | 20 |
| Title to supporting copy | 20 | 16 |
| Supporting copy to buttons | 32 | 32 |
| Action grid | Max 640, two equal columns, gap 16 in both directions | One column, gap 16 |
| Tertiary action to supporting text | 4 horizontally | 0 vertically |
| Shortcut group | Four labeled targets, 36 high, gap 12 | Gap 8, wrap as needed |
| Preview to down arrow, then end of hero | 20, circle 44, bottom padding 24 | Same |

Within a control, use **4** between a text link and its arrow, **8** between a label and icon. Within a card use **8** between related facts and **16** extra space after descriptive copy. Reserve the large intro padding for a landing page.

The desktop nav has an additional 24 left margin, 4 between items and 14 horizontal padding per item. Header controls are 36 high. The sign-up control uses 1 14 0 padding and a 6 icon gap.

## 2. Build hierarchy with type

Use **DM Sans Variable** throughout. Keep tracking normal unless specified. **Instrument Serif italic** appears only on the final word “mocks.” including its period. Keep controls, data, navigation and card titles in DM Sans.

| Role | Desktop | Mobile at 390 | Weight and treatment |
| --- | --- | --- | --- |
| Schoolar wordmark | 22 / 22 | Same | 600, −0.025em, S-ribbon 32 high, gap 8 |
| Nav and account actions | 14 / 21 | Same | 500 |
| Intro badge and inset “1:1” | 14 / 20 and 12 / 20 | Same | 500 and 650 |
| H1, max width 980 | 80 / 86.4 | 42 / 45.36 base | 700, leading 1.08, centered flex rows, 0.16em column gap |
| Italic accent | 89.6 / 0 | 47.04 / 0 | 400, 1.12em, −0.025em, pine. Zero inline leading preserves the parent line box |
| Balanced supporting copy | 20 / 28 | 17 / 23.8 | 500, muted, full intro width |
| Main actions | 20 / 28 | 18 / 28 | 500 |
| Teaching link and note | 14 / 21 | Same | 500 ink link, 400 muted note |
| Preview label and mode buttons | 13 / 19.5 | Label unchanged, modes 12 / 18 | 500 and 550 |
| Lesson title | 21 / 25.2 | 19 / 22.8 | 700, −0.04em |
| Month and day headings | 16 / 24 | Same | 650 on month or day, 500 on supporting text |
| Dates and times | 14 / 21 | Dates 14 / 21, times 13 / 19.5 | 500, tabular numerals |
| Weekdays and time format | 12 / 18 and 12 / 18 | Same | 500, uppercase weekdays |

**Headline composition.** Desktop line one carries “Find”, photo, “peer tutors.” and the lesson tile. Line two carries “IELTS”, clock and “and SAT mocks.” The first line tracks at −0.058em and the second at −0.04em. At 390, the lesson tile moves to the second line with IELTS and the clock. “and SAT mocks.” takes a full third line at −0.034em. Keep the accessible heading a continuous sentence. The three inline visuals are decorative.

**Inline objects.** Size each against its local font. Desktop height is 0.86em, radius 0.2em, fill the field color with a 1px inset hairline. The photo is 1.5em wide with `cover` at center 38%. The lesson tile is 1.66em wide with 0.125em padding and 0.048em gap. Its labels are 0.19em / 1.25 at 650, the duration is 0.88 of that size at 500. The clock is 1.45em wide with a 0.74em face and a 0.19em local clock label at 600. At 80px these objects measure 120, 132.8 and 116 wide.

## 3. Keep surfaces quiet and actions ranked

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#193924` | Headings, primary fills, selected dates and times |
| Moss, lime, sky | `#5E8647`, `#9AC44B`, `#5FA1CF` | Availability, accent sweep and checks, focus and hover rings |
| Ice and canvas | `#E5F1F9`, `#EEF5FA` | Available dates and hover, page wash. Landing background stays white through 82% then fades to canvas |
| Pine | `color-mix(in srgb, #5E8647 55%, #193924)` | Italic accent and link hover |
| Muted | `color-mix(in srgb, #193924 76%, #E5F1F9)` | Secondary text |
| Field and header | `#F2F6F7`, `#F5F8F7` | Inline tiles, toolbar and navigation |
| Hairline and edge | `1px solid #1939241C`, `0 1px 2px #1939240D` | Dividers and small control shadow |

**One filled action per group.** The two main actions have equal dimensions, 8 16 padding, 8 icon gap and 14 radius.

1. **Find a tutor** uses a 21 icon, white text, ink fill and 1px ink border. Shadow is `inset 0 1px #FFFFFF29, 0 1px 2px #1939240D`. Hover fill is `#304D39`. Header sign-up uses the same raised edge with radius 12 and pine hover.
2. **Enter a mock code** uses a 20 icon, white fill, ink text, hairline and edge shadow. Hover fill is the field color.
3. **Become a tutor** uses a 15 arrow, zero padding, no fill, border or shadow. Hover adds pine text and underline.

Keyboard focus is a 3px sky outline offset 2. Tutoring, IELTS, SAT and FAQ use muted 14 / 21 type at 500, 0 6 padding and an 8 radius. Hover or keyboard focus shows ink on the field fill. The exam shortcuts select the corresponding sample.

**Corner construction.** For parallel nested edges use **outer radius = inner radius + actual inset**. Include the border in the inset when measuring from the outer edge. For example, the preview switcher is 10 = 7 + 3. The badge’s left edge is 8 = 4 + 3 padding + 1 border. Its inner chip is 24 high with 0 8 padding and `#ECF6DA` fill. The outer badge has minimum width `min(100%, 285px)`, height 32 (34 mobile), padding 0 12 0 3, gap 8 and a hairline. The lesson tile approximates 16 = 6.08 + 10 on desktop. The preview frame and floating window have independent corners because their insets differ by side.

**Elevation.** Header radius 18, flat at rest. Past 20px scroll, use `0 0 0 1px #1939241C, 0 6px 18px #1939240A`. Active nav items use radius 10 and `#E5EEE8` with no shadow. Keep internal card panels white and separate columns with single hairlines. Reserve the large shadow for the floating window.

## 4. Show a usable example

- **Frame.** Inset 14 horizontally. Radius 16, padding 94 24 80, inset hairline. Use plain Ice Wash `#E5F1F9` so the calendar is the focal point. Keep “Sample preview” visible in a 30-high strip with 0 28 padding, 16 icon, 8 gap and `#FFFFFFBF` fill.
- **Window.** Center at max width 933, radius 12, no padding. Shadow is `0 0 0 0.5px #19392429, 0 1px 2px #1939240F, 0 24px 64px -8px #162D3D52`. The white sheet meets the toolbar at a 1px hairline and shares the bottom 12 radius. No second shadow.
- **Toolbar.** Height 46, padding 0 16, gap 12. Tutoring / IELTS / SAT share a 360 maximum-width track, `#E5ECEE` fill and 3 padding. Active white thumb shadow is `0 1px 3px #19392422`. Buttons are at least 30 high, padding 0 6, gap 6. The 32 square playback control sits 10 from the right with radius 8.
- **Lesson.** Sheet minimum height 394, columns `30% 1fr 23.6%`. Details use 20 padding, 8 gap and 16 extra space under the description. Show the lesson, duration and “Hourly rate shown upfront”. This is a local example with no tutor identity, price or real availability claim.
- **Calendar.** Padding 26 20 20. Month row and arrow targets are 32 high, arrow radius 6. Use seven Sunday-first columns, gap 4, margin above 8, weekday row 32 and equal flexible date rows. Dates use ice fill and radius 8. Start at tomorrow in the visitor’s calendar. A date change clears the selected time.
- **Times.** Padding 26 16 20. The 12h / 24h switch uses 24-high buttons, padding 0 7. Start five slots 18 below the header, gap 8, height 40, radius 8, hairline. Unselected slots have a 6 moss dot. Hover adds a 1px inset sky ring. Selected dates and times use white on ink with a check on the chosen time.
- **Exam modes.** Keep the same window. Center a sample question at max width 620 with 24 padding, a 20 prompt with 48 minimum height, 12 below it, answer controls at least 44 high and 12 above feedback.

## 5. Use motion to clarify state

| Trigger | Schoolar behavior |
| --- | --- |
| H1 mount | Opacity 0 → 1 in 120ms ease-out, no translation |
| Italic word | One 1300ms linear pass after 240ms. A 90° pine 30% → lime 50% → pine 70% gradient clipped to text moves from 100% to 0% horizontally at 350% width |
| Inline study photo | One 8s CSS ease cycle. Second photo opacity 0 at 0–42%, 1 at 51–95%, 0 at 100% |
| Header scroll | Over the first 64px, Motion easeInOut moves the brand up 3 and the wordmark left 8 while word opacity goes 1 → 0 |
| Nav and preview selection | Shared Motion layout indicator, spring stiffness 420, damping 32, mass 0.8 |
| CTA press | Scale 0.975 with 165ms `cubic-bezier(0.22, 1, 0.36, 1)`. Hover changes surface without moving the button |
| Mode change | Sheet opacity 0 → 1 and scale 0.985 → 1 in 260ms ease-out. Sample task and result enter from 4px below in 240ms with the CTA curve |
| Calendar selection | Background and text colors transition in 100ms ease-out |
| Sample cursor | Travel 570ms `cubic-bezier(0.34, 0.03, 0.14, 1)`. Press 290ms ease-out, scale 0.78 at 45%. Ripple scales 0.2 → 1.25 and fades out over 520ms ease-out |

The reference also fades the title in 120ms. Its window swap adds a 100ms delay and 2px blur. Schoolar omits both. Cal.com transitions the button shadow over 150ms. Schoolar keeps the edge fixed and gives feedback on press.

**Playback.** Tutoring → IELTS → SAT repeats with six intervals of 660, 760, 820, 740, 1850 and 720ms per scene, totaling 5550ms. Advance only while at least 25% of the frame is visible and the document is active. Manual picks and keyboard focus on preview content stop autoplay. Preserve play/pause. The separate clock reads local time every 30 seconds. Render TAS (Asia/Tashkent) on export, then use the browser’s resolved time zone and its short name or a three-letter city label.

**Reduced motion.** MotionConfig follows the user setting. CSS animations and transitions stop, the brand stays visible, the indicator updates instantly and shortcut scrolling is immediate. No automated cursor or cycling. The playback control becomes Reset and the visitor can still use the sample.

## Responsive changes

| Threshold | Changes from wider layout |
| --- | --- |
| ≤1199 viewport | Intro top padding 136, H1 `min(70px, 8.3vw)` |
| ≤1020 | Frame padding 78 16 48. Sheet minimum 550, columns `38% 1fr`. Times span both columns, padding 12 16 16, top divider, five equal slots in one row with 12 above |
| ≤920 | Collapse nav into a menu 8 below the header with 12 padding and 0 12 link padding |
| ≤767 | Use mobile dimensions above. H1 `clamp(30px, 10.77vw, 56px)`. Frame radius 12, padding 54 12 24. Label padding 0 20. Toolbar padding 0 8, gap 4, playback control in flow |
| ≤767 booking | One column, rows 110 / 309 / 140 plus 1 top border. Details padding 10 20, gap 2, hide large icon and description. Metadata 13. Calendar padding 12 20, weekday row 26, top gap 4. Times padding 5 16, three columns, 8 above, gap 8, no dots. Exam padding 16, stacked choices with gap 12 |
| ≤640 | First headline row 0.9375em with 1.152 leading, about 39.38 / 45.36 at 390. Lesson tile 1.97 × 0.99em, clock 1.67 × 0.98em, dial 0.87em. Both labels 0.23em |
| ≤370 | Wordmark 18, mark 27, header actions gap 8, sign-up padding 0 9, badge text 13. First title row 0.9em with 1.2 leading |
| ≤430 **window width** | Hide mode icons, use 12 text with 0 3 padding |
| ≤300 **window width** | Calendar, slots area and exam side padding 8, details side padding 12, slot text 12, hide slot check |

## What I would change

1. **Bring the interaction into the first screen.** I copied the reference’s vertical spacing too closely. Only 4.22px of the window is visible on desktop, and it begins 13.67px below the mobile viewport. The label alone does little to explain the product. I’d reclaim space from the intro and the 96px gap after the shortcuts until the three modes and a useful part of the example are visible.
2. **Remove the check beside the fixed headline time.** The checked “2:00 PM” resembles a confirmed lesson even after someone selects a different slot. I’d use a duration-only illustration and keep the check exclusively on the visitor’s selected example slot.

## 6. Landing sections below the hero

These rules extend the hero to longer instructional content. Measurements are CSS pixels. Mobile values start at a viewport width of 767 or less.

| Rule | Desktop | Mobile | Reason |
| --- | --- | --- | --- |
| Section H2 | 42 / 45.36 | 32 / 34.56 | The page needs a level between the H1 and the 21px lesson title. Use the hero’s 700 weight, 1.08 leading and −0.04em tracking. Keep the single italic accent in the H1. |
| Instructional text | 16 / 24, weight 500 | Same, with 14 / 21 for checklist labels | Repeated steps and answers need a readable size between the preview’s compact labels and the hero’s supporting copy. |
| Space on each side of section dividers | 64 | 48 | Twice the group gap separates complete tasks. A single hairline divides sections. The teaching banner uses the preceding section’s bottom space. |
| Columns | Two equal columns with 32 between them | Single column, gap 24 | Align the guide text, checklist and FAQ to the same center axis. Stack at 920 and below so the calendar-sized controls keep their space. |
| Featured grid | Four columns, two at 1020 or less | One at 540 or less | Preserve room for names, certificates and rates. Gap 16. Use 3:2 cover media and reserve two lines each for names and certificates. |
| Checklist | 22 square checkboxes, radius 6, progress line 4 high | Same | The existing square control and the thin progress line keep task status easy to scan alongside the text count. |

- **Frame.** Subtract 14 on each side of the nav measure. At 1440 the content is 1292 wide and starts at 74. At 390 it is 346 wide and starts at 22. Fade the hero’s final canvas color into white over the first 360 so the transition ends within the featured area when the roster is empty.
- **Media.** The square library illustration keeps both students in view. Between 768 and 920 use a 3:2 crop at center 38% to limit the height of the stacked image. Keep the teaching photo at 3:2 with cover sizing. Use the preview frame’s 16 radius, 12 on mobile. Flush media shares the parent’s clip.
- **Cards.** Use white, the hero hairline and edge shadow. The checklist borrows the booking window’s 12 radius and field-colored header. The empty roster is a row with 32 padding and 16 column gap, stacked with 24 16 padding on mobile. Use the existing light field color for the teaching banner. Skip metallic textures on reading surfaces.
- **Actions.** Reuse the hero’s compact 56-high button at both sizes. The landing actions have 18 / 28 type, weight 500, 8 16 padding, 8 icon gap and 14 radius. Use the outline variant for the empty roster so the invitation to teach stays subordinate to finding a tutor. Use full-width actions on mobile.
- **Footer.** Use the shared full-width forest footer with the 51px dark-mode logo, lime italic “Grow together.” and circular back-to-top control. Keep one section gap below the teaching banner.
- **Motion.** Use the sample task’s 4px rise and opacity fade over 240ms with the shared settle curve for section entry and FAQ answers. Rotate the disclosure plus 45° over the same interval. Reuse the 165ms press at scale 0.975 and the preview selection spring. Reduced motion keeps content in its final state.

Compare the [desktop before](schoolar/landing-before-1440x900.png) and [after](schoolar/landing-after-1440x900.png), or the [mobile before](schoolar/landing-before-390x844.png) and [after](schoolar/landing-after-390x844.png).


## 7. Entry views and working forms

Keep the public directory on the same measure as the landing page. Use its H1, one italic accent, 64 / 48 section padding, 32 / 24 grid gap and 16 / 12 card corners. A form title uses the section H2 scale so the fields stay in view. Keep each form on white paper with an edge shadow. Primary, outlined and text actions follow the landing ranks.

| Pattern | Measurement and reason |
| --- | --- |
| Authentication | Retain the 530 maximum width of the email form. Use the 620 copy measure for certificate and schedule steps. Allow 22 on each side on phones. A short input line is easier to scan than a full directory row. |
| Fields | Text and select controls use 16 / 24 at 500, 8 12 padding, 44 minimum height, radius 8, hairline and edge shadow. Use 8 between label and input. Search borrows the 56 action height, 14 radius and 48 left inset for the icon. Native time fields use 14 type with 4 8 padding to fit a range. |
| Profile | Use the booking window’s 933 maximum width and its 23.6% side column for the section index. Leave 24 between columns. At 767 and below move the links above the form. Separate field groups with 16 vertical padding and a hairline. |
| Booking | Follow the sample’s three columns, 12 radius and 394 minimum height. Use disabled dates for days without times and date rows at least 36 high. At 1020 and below move times under the calendar, with a minimum track of 120. At 767 and below stack details, calendar and two columns of times. Keep one 44-high Continue control in the narrow column. Show the chosen date and time again on review. |
| Weekly hours | Use 30% for the weekday, flexible ranges, 32 square add/remove controls and an 8 gap. Separate days with 16 vertical padding and a hairline. On phones put ranges below the day. Daily availability remains a separate set of UTC hour choices. |
| Motion | Reuse the 240ms, 4px sample transition for review and change the axis to horizontal for forward/back application steps. Show the final state immediately with reduced motion. |

[Before captures](schoolar/views-before/) · [After captures](schoolar/views-after/). The `isolated/` folders show components outside their authenticated shell. Their empty forms and the labeled sample picker are layout checks only.
