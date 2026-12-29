# MyCircle — editorial interaction portrait

Latest layout decision: expose only the default concentric rings layout, with no layout picker. Older configs naming other presets fall back to rings. Keep other editing tools and internal algorithms unchanged.

Settings presentation: keep the six collapsible groups as numbered editorial chapters with short descriptions. Inside, use fine-rule fieldsets for related controls, separate long-label hints from titles, align range values in small numeric readouts, and separate adjustment recovery from save/transfer actions. Presentation metadata stays in editor.js, not the parameter schema. No new sidebar or card grid.

Purpose: make the interaction circle the subject, with quiet, precise editing tools.
Approved direction: white editorial poster; black typography, fine rules, 4–6px control radii. Real avatars keep colour. No card grid or sidebar.

- Composition: restrained masthead, always-visible connection form, centred circle with peripheral data annotations, grouped bottom toolbar. User-marked decoration removed: brand tagline, help button, intro, connection summary (including privacy note and toggle), portrait eyebrow, rank note, underprint and footer. Keep the separate form privacy note and sample-data disclosure.
- Type: system sans for Chinese and controls; local Georgia italic for the English editorial accent; tabular numbers for counts. No external fonts or new dependencies.
- Connection: credential fields stay visible before and after reading; no collapsible connection summary. Import gate unchanged.
- Mobile: connection fields stack, peripheral annotations become a caption, controls wrap by functional group, export remains full-width and touch accessible.
- States: sample clearly labelled; loading text and disabled action; connection errors keep fields accessible; connected state collapses; logout clears values and expands; empty member search remains readable.
- Finish: inspect desktop and mobile rendered captures, expanded and connected states; test collapse/reopen, language switch, toolbar, export and existing regression suite. Preserve fetching and the original scoring formula.
- Parameter expansion (user approved): retain the visual direction and grouped bottom toolbar; advanced controls live in six collapsible groups, never a new sidebar or card grid. The layout extension adds nine presets and geometry controls. Preview and image export use the same scene/SVG; data filters operate on loaded events only, and alternate ranking does not rewrite the weighted score.
