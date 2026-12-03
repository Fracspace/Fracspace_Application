// PAN step body (board card 1). One field, one button; the name comes back
// from Income Tax. Logic from the parked KycPan (4d158a3 / 8c41fbb): one paid
// check per tap, the PAN lives only in this component's state, never stored
// or logged.
import React, {useRef, useState} from 'react';
import {Platform, View} from 'react-native';
import {verifyPan} from '../api';
import {checkError, isStepLocked, setKyc} from '../store';
import {PAN_RE, cleanPan, panIssue} from '../logic';
import {Field, KyButton, Note, Why} from './parts';

/** `onDone(kyc, status)` after a passed / needs_review answer; `onOff()` when KYC is switched off (503). */
export function PanStep({onDone, onOff}) {
  const [pan, setPan] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false); // a double tap must not send two paid checks
  const [fieldError, setFieldError] = useState(null);
  const [note, setNote] = useState(null);
  const [locked, setLocked] = useState(isStepLocked('pan'));

  const issue = panIssue(pan);
  const valid = PAN_RE.test(pan);

  const onChange = t => {
    setPan(cleanPan(t));
    setFieldError(null);
    setNote(null);
  };

  const submit = async () => {
    if (!valid || inFlight.current || locked) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setFieldError(null);
    setNote(null);
    try {
      const data = await verifyPan(pan);
      const st = data.check?.status;
      if (st === 'passed' || st === 'needs_review') {
        setPan('');
        setKyc(data.kyc);
        onDone?.(data.kyc, st);
      } else {
        setKyc(data.kyc);
        setFieldError(data.check?.message || 'PAN could not be verified. Please check the number and try again.');
      }
    } catch (e) {
      const r = checkError(e, 'pan');
      r.field ? setFieldError(r.field) : setNote(r.note);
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

  return (
    <View>
      <Why>We collect your PAN to verify your identity and for tax reporting, as required by law.</Why>
      <Field
        value={pan}
        onChangeText={onChange}
        placeholder="Enter PAN number"
        accessibilityLabel="PAN number"
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!busy && !locked}
        mono
        error={fieldError || (pan.length > 0 ? issue : null)}
        hint="10 characters, as printed on your PAN card"
        valid={valid}
      />
      <KyButton title="Verify PAN" onPress={submit} disabled={!valid || locked} loading={busy} loadingText="Verifying…" />
      {locked ? (
        <Note icon="lock" tone="error" style={gap}>
          Too many attempts today. Please try again tomorrow.
        </Note>
      ) : note ? (
        <Note icon="info" tone="error" style={gap}>
          {note}
        </Note>
      ) : fieldError ? (
        <Note style={gap}>You can try 5 times a day.</Note>
      ) : null}
    </View>
  );
}

const gap = {marginTop: 10};
