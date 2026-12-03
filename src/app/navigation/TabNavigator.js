// The new UI's tab navigator. Same tab route names as the legacy one; each tab
// hosts its legacy stack until that tab is redesigned (Home is new already).
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {HomeScreen} from '@features/home';
import {LegacyHomeStack, LegacyHubStack, LegacyPortfolioStack, LegacyProfileStack} from '@legacy/stacks';
import {colors} from '@ui';
import {TabBar} from './TabBar';
import {WalletTab} from './WalletTab';
import {ROUTES} from './routes';

const Tab = createBottomTabNavigator();
const HomeStackNav = createNativeStackNavigator();

// Home tab: the new Home, with the old Home stack behind it so property
// details, bookings etc. still open: navigate('HomeLegacy', {screen: '…'}).
function HomeTab() {
  return (
    <HomeStackNav.Navigator screenOptions={{headerShown: false, contentStyle: {backgroundColor: colors.bg}}}>
      <HomeStackNav.Screen name={ROUTES.homeV2} component={HomeScreen} />
      <HomeStackNav.Screen name="HomeLegacy" component={LegacyHomeStack} />
    </HomeStackNav.Navigator>
  );
}

const renderTabBar = props => <TabBar {...props} />;

export function TabNavigator() {
  return (
    <Tab.Navigator screenOptions={{headerShown: false, sceneStyle: {backgroundColor: colors.bg}}} tabBar={renderTabBar}>
      <Tab.Screen name="HomeStack" component={HomeTab} />
      <Tab.Screen name="VerificationOrWallet" component={WalletTab} />
      <Tab.Screen name="SpecialSectionStack" component={LegacyHubStack} />
      <Tab.Screen name="DashboardStack" component={LegacyPortfolioStack} />
      <Tab.Screen name="ProfileStack" component={LegacyProfileStack} />
    </Tab.Navigator>
  );
}
