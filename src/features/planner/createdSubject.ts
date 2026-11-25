/** Hands the subject made on the New Subject screen back to the screen that opened it (Set Exam). */
let created: string | null = null;

export function setCreatedSubject(id: string) {
  created = id;
}

/** The subject created since the last call, once. */
export function takeCreatedSubject(): string | null {
  const id = created;
  created = null;
  return id;
}
