// Shared proportions for the two-pane wide layout (docs/widescreen-2.9/SPEC.md).
//
// The layout was settled on the open iPhone Duo held sideways: about 951pt
// wide, of which the content gets ~857pt (the rail sits in the 84pt camera
// strip, and the guard adds 10pt on the far side). Larger screens (Android and iPad tablets)
// keep the same split as a share of the space beside the rail, not the Duo's
// point sizes, so nothing ends up as one narrow column and a wide empty gap.
// Each fraction is the Duo's fixed size divided by 857.

/** Today's list beside the open item (was 380pt on the Duo). */
export const TODAY_LIST_FRACTION = 0.44;

/** The expanded Reading's right column: Thought, practice, link (was 264pt). */
export const READING_ASIDE_FRACTION = 0.31;

/** Settings' centered column (was 560pt). */
export const SETTINGS_COLUMN_FRACTION = 0.65;

/** A journaling tool opened full screen: its centered column (was 680pt of 809pt). */
export const TOOL_COLUMN_FRACTION = 0.84;

export const pct = (fraction: number) => `${Math.round(fraction * 100)}%` as const;
