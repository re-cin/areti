import { subjectNameTaken } from './subjectName';

const subjects = [{ id: 'a', name: 'Physics' }, { id: 'b', name: 'Math' }];

test('names match ignoring case and surrounding spaces', () => {
  expect(subjectNameTaken('physics', subjects)).toBe(true);
  expect(subjectNameTaken('  PHYSICS ', subjects)).toBe(true);
  expect(subjectNameTaken('Physics 2', subjects)).toBe(false);
  expect(subjectNameTaken('', subjects)).toBe(false);
});

test('renaming a subject to its own name (another case) is allowed', () => {
  expect(subjectNameTaken('PHYSICS', subjects, 'a')).toBe(false);
  expect(subjectNameTaken('math', subjects, 'a')).toBe(true);
});
