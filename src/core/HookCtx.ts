/**
 * Potency of the evolution whose hook is running right now. Damage and healing done inside a hook
 * are scaled by it (Combat / Player read it), so rarity boosts hook-based evolutions as well.
 */
export const HookCtx = { potency: 1 };
