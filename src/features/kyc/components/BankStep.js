// Bank step body (board card 3). Account number twice plus IFSC, then the ₹1
// check. Logic from the parked KycBank (4d158a3 / 8c41fbb). The board's
// "Account holder name" field is left out: POST /kyc/bank takes no name, the
// bank returns the holder's name and the server compares it. The re-enter
// field stays (a typo here costs a paid check). Values live only in this
// component's state; never stored or logged.
import React, {useRef, useState} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {Text, colors, fonts} from '@ui';
import {verifyBank} from '../api';
import {checkError, isStepLocked, setKyc} from '../store';
import {ACC_RE, IFSC_RE, clean, ifscIssue} from '../logic';
import {Field, KyButton, Note, Why} from './parts';

/** `onDone(kyc, status)` after a passed / needs_review answer; `onOff()` when KYC is switched off (503). */
export function BankStep({onDone, onOff}) {
  const [acc, setAcc] = useState('');
  const [acc2, setAcc2] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [accFocused, setAccFocused] = useState(false);
  const [acc2Touched, setAcc2Touched] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false); // a double tap must not send two paid checks
  const [note, setNote] = useState(null);
  const [locked, setLocked] = useState(isStepLocked('bank'));
  const acc2Ref = useRef(null);
  const ifscRef = useRef(null);

  const accValid = ACC_RE.test(acc);
  const accShort = acc.length > 0 && acc.length < 6 && !accFocused;
  const mismatch = acc2.length > 0 && (acc2Touched || acc2.length >= acc.length) && acc2 !== acc;
  const matches = accValid && acc2 === acc;
  const ifscValid = IFSC_RE.test(ifsc);
  const ready = matches && ifscValid && !locked;

  const submit = async () => {
    if (!ready || inFlight.current) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setNote(null);
    try {
      const data = await verifyBank(acc, ifsc);
      const st = data.check?.status;
      if (st === 'passed' || st === 'needs_review') {
        setAcc('');
        setAcc2('');
        setIfsc('');
        setKyc(data.kyc);
        onDone?.(data.kyc, st);
      } else {
        setKyc(data.kyc);
        setNote(data.check?.message || 'We couldn’t verify this account. Please check the details and try again.');
      }
    } catch (e) {
      const r = checkError(e, 'bank');
      setNote(r.field || r.note);
      if (r.locked) {
        setLocked(true);
      }
      if (r.off) {
        onOff?.();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  if (busy) {
    // `.pdrop`: the ₹1 coin while the bank answers.
    return (
      <View style={st.drop} accessibilityLiveRegion="polite">
        <View style={st.coin}>
          <Text style={st.coinT}>₹1</Text>
        </View>
        <Text style={st.dropT}>Sending ₹1 to your account…</Text>
        <Text variant="caption">{`••••${acc.slice(-4)} · ${ifsc}`}</Text>
      </View>
    );
  }

  return (
    <View>
      <Why>We need your bank account to send your rental payouts and refunds safely.</Why>
      <View style={st.fields}>
        <Field
          label="Account number"
          value={acc}
          onChangeText={t => {
            setAcc(clean(t).slice(0, 40));
            setNote(null);
          }}
          onFocus={() => setAccFocused(true)}
          onBlur={() => setAccFocused(false)}
          secureTextEntry={!accFocused && acc.length > 0}
          placeholder="Enter account number"
          accessibilityLabel="Account number"
          keyboardType="number-pad"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          textContentType="none"
          returnKeyType="next"
          onSubmitEditing={() => acc2Ref.current?.focus()}
          editable={!locked}
          maxLength={40}
          error={accShort ? 'Account number looks too short' : null}
          hint="Usually 9 to 18 digits"
        />
        <Field
          ref={acc2Ref}
          label="Re-enter account number"
          value={acc2}
          onChangeText={t => {
            setAcc2(clean(t).slice(0, 40));
            setNote(null);
          }}
          onBlur={() => setAcc2Touched(true)}
          placeholder="Enter it again"
          accessibilityLabel="Re-enter account number"
          keyboardType="number-pad"
          contextMenuHidden // type it again rather than paste
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          textContentType="none"
          returnKeyType="next"
          onSubmitEditing={() => ifscRef.current?.focus()}
          editable={!locked}
          maxLength={40}
          error={mismatch ? 'Account numbers don’t match' : null}
          valid={matches}
        />
        <Field
          ref={ifscRef}
          label="IFSC code"
          value={ifsc}
          onChangeText={t => {
            setIfsc(clean(t).slice(0, 11));
            setNote(null);
          }}
          placeholder="e.g. UBIN0123456"
          accessibilityLabel="IFSC code"
          autoCapitalize="characters"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          importantForAutofill="no"
          keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
          maxLength={11}
          returnKeyType="done"
          onSubmitEditing={submit}
          editable={!locked}
          mono
          error={ifsc.length ? ifscIssue(ifsc) : null}
          hint="11 characters, printed on your cheque book or passbook"
          valid={ifscValid}
        />
      </View>
      <Text variant="caption" style={st.rupee}>
        We’ll send ₹1 to this account to confirm it’s yours.
      </Text>
      <KyButton title="Verify with ₹1" onPress={submit} disabled={!ready} />
      {locked ? (
        <Note icon="lock" tone="error" style={st.gap}>
          Too many attempts today. Please try again tomorrow.
        </Note>
      ) : note ? (
        <Note tone="error" style={st.gap}>
          {note}
        </Note>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  fields: {gap: 10},
  rupee: {fontSize: 11, lineHeight: 16, marginTop: 10, marginHorizontal: 2},
  gap: {marginTop: 10},
  drop: {alignItems: 'center', gap: 6, paddingTop: 14, paddingBottom: 6},
  coin: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DEDEDE',
    marginBottom: 10,
  },
  coinT: {fontFamily: fonts.extrabold, fontSize: 12, color: colors.onInk},
  dropT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
});
