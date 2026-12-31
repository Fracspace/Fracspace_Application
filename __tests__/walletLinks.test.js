// The new UI must never open the old wallet, and login tokens never reach a log.
import fs from 'fs';
import path from 'path';

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('wallet pushes, links and notifications open the Wallet tab in the new UI', () => {
  expect(read('App.js')).toMatch(/'wallet_section'\) \{[\s\S]{0,140}redirectData = NEW_UI\s+\? \{ screen: 'BottomNavigations', params: \{ screen: 'VerificationOrWallet' \} \}/);
  expect(read('src/features/notifications/screens/NotificationsScreen.js')).not.toContain("navigate('WalletAmount')");
  expect(read('Screen/Navigation/NavigationStack.js')).toContain("component={uiScreen('WalletAmount', WalletAmount)}");
});

test.each(['App.js', 'Screen/Version2_O/Auth/LoginPanel.js', 'Screen/Version2_O/Auth/SignupPanel.js', 'Screen/Version2_O/HomePage.js'])('%s logs no token', f => {
  const live = read(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  expect(live).not.toMatch(/console\.\w+\([^\n]*,\s*(token|newToken|payload|resData\?\.data)\s*\)/);
});
