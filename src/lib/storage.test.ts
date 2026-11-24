import Storage from 'expo-sqlite/kv-store';
import { deviceStorage } from './storage';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: {
  getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn(), getAllKeysSync: jest.fn(),
} }));

const values = new Map<string, string>();
beforeEach(() => {
  values.clear();
  jest.clearAllMocks();
  (Storage.getItemSync as jest.Mock).mockImplementation(key => values.get(key) ?? null);
  (Storage.setItemSync as jest.Mock).mockImplementation((key, value) => values.set(key, value));
  (Storage.removeItemSync as jest.Mock).mockImplementation(key => values.delete(key));
  (Storage.getAllKeysSync as jest.Mock).mockImplementation(() => [...values.keys()]);
});

it('reads previously persisted auth values without using prepareAsync', async () => {
  values.set('session', 'existing-session');
  await expect(deviceStorage.getItem('session')).resolves.toBe('existing-session');
  await expect(deviceStorage.getItem('missing')).resolves.toBeNull();
});

it('persists and removes auth values and sync cursors through the same KV store', async () => {
  await deviceStorage.setItem('cursor', '123');
  expect(Storage.setItemSync).toHaveBeenCalledWith('cursor', '123');
  expect(await deviceStorage.getItem('cursor')).toBe('123');
  await deviceStorage.removeItem('cursor');
  expect(await deviceStorage.getItem('cursor')).toBeNull();
});

it('rejects a failed storage operation instead of silently reporting success', async () => {
  (Storage.setItemSync as jest.Mock).mockImplementation(() => { throw new Error('Storage unavailable'); });
  await expect(deviceStorage.setItem('session', 'value')).rejects.toThrow('Storage unavailable');
});

it('removes all sync cursors on sign-out but keeps the sign-in session', async () => {
  values.set('session', 'auth');
  values.set('areti.sync.u1.focus_sessions.pulledUpTo', '2026-11-20T00:00:00Z');
  values.set('areti.sync.u1.subjects.pushedUpTo', '42');
  await deviceStorage.removeByPrefix('areti.sync.');
  expect([...values.keys()]).toEqual(['session']);
});
