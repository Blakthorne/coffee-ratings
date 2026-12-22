// What a brand-new diary starts with, beyond the defaults its tables give it.

/**
 * Someone new may have no scale, so the cup form does not ask for weights and times until
 * they say it should: on their first brewer, or later under Gear. The column's own default
 * is on, for diaries and backups from before there was a choice.
 */
export const NEW_DIARY_SQL = 'update settings set weights_and_times = 0';
