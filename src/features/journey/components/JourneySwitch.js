// Wraps a purchase screen (My purchase, Pay, Bank, Receipt, Result) so it
// closes to Home once the server turns the journey off (`account.purchase`
// served 'hidden', a rollback). A screen reached while the switch is live, or
// with no answer yet, opens as usual; a failed /app/flags call never closes it.
import React, {useEffect} from 'react';
import {useNavigation} from '@react-navigation/native';
import {usePurchaseFlagState} from '../flag';
import {journeyClosed} from '../logic';

export function withJourneySwitch(Screen) {
  function JourneySwitch(props) {
    const nav = useNavigation();
    const closed = journeyClosed(usePurchaseFlagState().served);
    useEffect(() => {
      if (closed) {
        nav.navigate('BottomNavigations', {screen: 'HomeStack'}); // pops the purchase screens
      }
    }, [closed, nav]);
    return closed ? null : <Screen {...props} />;
  }
  JourneySwitch.displayName = `JourneySwitch(${Screen.displayName || Screen.name || 'Screen'})`;
  return JourneySwitch;
}
