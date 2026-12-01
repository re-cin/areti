// Subject names must be unique, ignoring upper/lower case and spaces around the name.

/** "Physics", " physics " and "PHYSICS" are the same name. */
export const subjectNameKey = (name: string) => name.trim().toLowerCase();

/** True when another subject already has this name (`exceptId` = the subject being renamed). */
export function subjectNameTaken(name: string, subjects: readonly { id: string; name: string }[], exceptId?: string): boolean {
  const key = subjectNameKey(name);
  return key.length > 0 && subjects.some((s) => s.id !== exceptId && subjectNameKey(s.name) === key);
}

export const SUBJECT_NAME_TAKEN = 'A subject with this name already exists.';
