// Toasts wait while the offline screen covers them (ToastProvider `paused`).
jest.mock('react-native-reanimated', () => require('../jest/reanimatedMock'));
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})}));

const React = require('react');
const {act, create} = require('react-test-renderer');
const {Text} = require('react-native');
const {ToastProvider, useToast} = require('../src/ui/patterns/Toast');

let toast;
function Grab() {
  toast = useToast();
  return null;
}
const shown = r => r.root.findAllByType(Text).map(t => t.props.children).filter(c => typeof c === 'string');
const tree = paused => (
  <ToastProvider paused={paused}>
    <Grab />
  </ToastProvider>
);

describe('ToastProvider paused', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('holds a toast sent while paused and shows it, for its full time, when unpaused', () => {
    let r;
    act(() => {
      r = create(tree(true));
    });
    act(() => toast('We couldn’t confirm your withdrawal.'));
    expect(shown(r)).toEqual([]);
    act(() => jest.advanceTimersByTime(5000));
    act(() => r.update(tree(false)));
    expect(shown(r)).toEqual(['We couldn’t confirm your withdrawal.']);
    act(() => jest.advanceTimersByTime(1000));
    expect(shown(r)).toEqual(['We couldn’t confirm your withdrawal.']);
    act(() => jest.advanceTimersByTime(1000));
    expect(shown(r)).toEqual([]);
  });

  it('a toast on screen when pausing comes back afterwards', () => {
    let r;
    act(() => {
      r = create(tree(false));
    });
    act(() => toast('Saved'));
    expect(shown(r)).toEqual(['Saved']);
    act(() => r.update(tree(true)));
    expect(shown(r)).toEqual([]);
    act(() => r.update(tree(false)));
    expect(shown(r)).toEqual(['Saved']);
  });

  it('shows at once when not paused', () => {
    let r;
    act(() => {
      r = create(tree(false));
    });
    act(() => toast('Hi'));
    expect(shown(r)).toEqual(['Hi']);
  });
});
