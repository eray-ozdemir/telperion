/**
 * The inline markdown `Inline` renders: `code`, **bold** / __bold__ and [links](url); everything else is plain text. Bold
 * may hold code, whose `*` and `_` do not end it.
 */
export const INLINE_TOKEN = /(`[^`]+`|\*\*(?:`[^`]+`|[^*`])+\*\*|__(?:`[^`]+`|[^_`])+__|\[[^\]]+\]\([^)\s]+\))/g;

/** A link token's label and URL */
export const LINK_TOKEN = /^\[([^\]]+)\]\(([^)]+)\)$/;

/** A bold token's content, itself inline markdown */
export const BOLD_TOKEN = /^(?:\*\*|__)(.+)(?:\*\*|__)$/s;
