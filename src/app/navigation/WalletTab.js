// The Wallet tab ("VerificationOrWallet"). Verified customers get their
// wallet, as before. Unverified ones who haven't sent documents the old way
// get the new e-KYC (useEkyc: KYC_FLOW_ENABLED and the `account.ekyc` flag);
// everyone else gets the old document upload, redrawn dark (DocumentsScreen),
// which also shows "We've received your documents" once they're sent.
import React from 'react';
import {DocumentsScreen, KycScreen, useEkyc} from '@features/kyc';
import {LegacyWalletTab} from '@legacy/stacks';
import {useSession} from '@hooks/useSession';

export function WalletTab(props) {
  const {user, verified} = useSession();
  const ekyc = useEkyc();
  if (verified) {
    return <LegacyWalletTab {...props} />;
  }
  // Same rule as the parked branch: customers already waiting on a manual
  // review of uploaded documents keep seeing that screen.
  if (ekyc && !(user?.documents?.length > 0)) {
    return <KycScreen tab />;
  }
  return <DocumentsScreen tab />;
}
