export const RELATIONSHIPS = [
  { key: 'mother', label: 'Mother' },
  { key: 'father', label: 'Father' },
  { key: 'grandmother', label: 'Grandmother' },
  { key: 'grandfather', label: 'Grandfather' },
  { key: 'partner', label: 'Partner' },
  { key: 'sibling', label: 'Sibling' },
  { key: 'aunt_uncle', label: 'Aunt or uncle' },
  { key: 'adult_child', label: 'Child (adult)' },
  { key: 'friend', label: 'Friend' },
  { key: 'mentor', label: 'Mentor' },
  { key: 'other', label: 'Other' },
] as const

export type Relationship = (typeof RELATIONSHIPS)[number]['key']

export function isRelationship(value: unknown): value is Relationship {
  return RELATIONSHIPS.some(r => r.key === value)
}

/** Label for display, or null when none is set (older rows) or it says nothing. */
export function relationshipLabel(value: string | null | undefined): string | null {
  if (!value || value === 'other') return null
  return RELATIONSHIPS.find(r => r.key === value)?.label ?? null
}
