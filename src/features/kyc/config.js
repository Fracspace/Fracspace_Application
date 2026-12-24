/**
 * Shows the new e-KYC flow in the Wallet tab (labelled KYC) for customers who
 * aren't verified and haven't uploaded documents the old way, and adds the
 * "Verify your identity" row to Profile. On in every build since 2026-12-07
 * (owner's decision). Customers who already uploaded documents keep the old
 * ProfileVerification screen and its review message.
 *
 * Two off switches, for a rollback:
 * - `account.ekyc` in GET /app/flags: 'hidden' sends everyone back to the old
 *   ProfileVerification upload within a refresh (no release). The last answer
 *   is kept on the phone; before any answer it reads 'live'.
 * - KYC_FLOW_ENABLED: false turns it off in code (an OTA, if the flag can't).
 */
export const KYC_FLOW_ENABLED = true;

export const EKYC_FLAG = 'account.ekyc';

/** The new e-KYC is on: the code switch and the remote flag (not 'hidden'). */
export const ekycOn = (flagState, enabled = KYC_FLOW_ENABLED) => !!enabled && flagState !== 'hidden';
