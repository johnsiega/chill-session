// The 13 "little weirdos" by pebonius (CC0). sam has four faces in the pack; we use the plain one.
export const CREATURES = ['ghost', 'cat', 'frog', 'raptor', 'gelatine', 'horseman', 'spook', 'pinkman', 'rockman', 'skull', 'stareyes', 'walter', 'sam'] as const;
export type CreatureId = (typeof CREATURES)[number];
export const spriteOf = (c: CreatureId) => (c === 'sam' ? 'samnormal' : c);
export const titleOf = (c: CreatureId) => c[0].toUpperCase() + c.slice(1);
export const isCreature = (x: unknown): x is CreatureId => (CREATURES as readonly unknown[]).includes(x);
