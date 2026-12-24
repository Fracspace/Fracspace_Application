// The `Kyc` route (Profile's "Verify your identity", My purchase's "Complete
// your KYC"). With the new e-KYC switched off (useEkyc) it opens the Wallet
// tab instead, which shows the old ProfileVerification upload.
import React, {useEffect} from 'react';
import {useNavigation} from '@react-navigation/native';
import {useEkyc} from '../hooks';
import {KycScreen} from './KycScreen';

export function KycRoute(props) {
  const nav = useNavigation();
  const ekyc = useEkyc();
  useEffect(() => {
    if (!ekyc) {
      nav.navigate('BottomNavigations', {screen: 'VerificationOrWallet'}); // pops this route
    }
  }, [ekyc, nav]);
  return ekyc ? <KycScreen {...props} /> : null;
}
