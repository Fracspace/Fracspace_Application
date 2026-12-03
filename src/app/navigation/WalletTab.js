// The Wallet tab ("VerificationOrWallet"). Verified customers get their
// wallet, as before. Unverified ones who haven't sent documents the old way
// get the new e-KYC while KYC_FLOW_ENABLED (dev builds for now); everyone else
// keeps the legacy VerificationOrWallet (ProfileVerification) unchanged.
import React from 'react';
import {KYC_FLOW_ENABLED, KycScreen} from '@features/kyc';
import {LegacyWalletTab} from '@legacy/stacks';
import {useSession} from '@hooks/useSession';

export function WalletTab(props) {
  const {user, verified} = useSession();
  // Same rule as the parked branch: customers already waiting on a manual
  // review of uploaded documents keep seeing that screen.
  if (KYC_FLOW_ENABLED && !verified && !(user?.documents?.length > 0)) {
    return <KycScreen tab />;
  }
  return <LegacyWalletTab {...props} />;
}
