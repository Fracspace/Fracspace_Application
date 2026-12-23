const mockUpdate = jest.fn();
jest.mock('@legacy/index', () => ({updateFCMToken: (...a) => mockUpdate(...a)}));

const {sendPushToken, __resetPushToken} = require('../src/features/home/usePushToken');

beforeEach(() => {
  mockUpdate.mockReset();
  __resetPushToken();
});

test('sends {email, fcmToken} once per account and token', async () => {
  mockUpdate.mockResolvedValue({data: {success: true}});
  expect(await sendPushToken('a@b.c', 'tok1')).toBe(true);
  expect(mockUpdate).toHaveBeenCalledWith(JSON.stringify({email: 'a@b.c', fcmToken: 'tok1'}));
  expect(await sendPushToken('a@b.c', 'tok1')).toBe(false);
  expect(await sendPushToken('a@b.c', 'tok2')).toBe(true);
  expect(await sendPushToken('x@y.z', 'tok2')).toBe(true);
  expect(mockUpdate).toHaveBeenCalledTimes(3);
});

test('nothing without an email or token', async () => {
  expect(await sendPushToken('', 'tok')).toBe(false);
  expect(await sendPushToken('a@b.c', null)).toBe(false);
  expect(mockUpdate).not.toHaveBeenCalled();
});

test('a failed or refused send is tried again', async () => {
  mockUpdate.mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce({data: {success: false}}).mockResolvedValueOnce({data: {success: true}});
  expect(await sendPushToken('a@b.c', 't')).toBe(false);
  expect(await sendPushToken('a@b.c', 't')).toBe(false);
  expect(await sendPushToken('a@b.c', 't')).toBe(true);
});
