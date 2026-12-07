import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
// import WalletAmount from './WalletAmount';
// import PaidSuccessfully from './PaidSuccessfully';
import WalletAmount from '../Version2_O/WalletAmount';
import PaidSuccessfully from '../Version2_O/PaidSuccessfully';
// New UI takes over WalletAmount when NEW_UI is on (src/app/screens.js).
import { uiScreen } from '../../src/app/screens';


const Stack = createNativeStackNavigator();

export default function WalletStack() {
  return (
    <Stack.Navigator initialRouteName='WalletAmount' screenOptions={{headerShown: false}}>
      <Stack.Screen name="WalletAmount" component={uiScreen('WalletAmount', WalletAmount)} />
      <Stack.Screen name="PaidSuccessfully" component={uiScreen('PaidSuccessfully', PaidSuccessfully)} />
    </Stack.Navigator>
  );
}