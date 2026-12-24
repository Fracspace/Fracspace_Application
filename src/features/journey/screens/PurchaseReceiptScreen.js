// Upload receipt / "Tell us about your transfer" (board screen 4):
// POST /onboarding/me/payments, multipart. Everything the server would refuse
// (amount, reference, date, file type and size) is checked here first, in the
// server's own words; any error it still sends shows its message as is.
// Route `PurchaseReceipt`, params {caseId}.
import React, {useEffect, useRef, useState} from 'react';
import {Alert, Pressable, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import DatePicker from 'react-native-date-picker';
import {launchImageLibrary} from 'react-native-image-picker';
import {pick, types, isErrorWithCode, errorCodes} from '@react-native-documents/picker';
import {Button, Header, Icon, Screen, SegmentedTabs, Text, colors, fonts, spacing} from '@ui';
import {useJourney, refreshJourney} from '../store';
import {submitTransfer} from '../api';
import {caseActions, dayLabel, latestPaidOnDate, money, transferError, transferFields, validateTransfer} from '../logic';
import {Banner, Field, Input, J} from '../components/parts';
import {SignInAgain} from '../components/SignInAgain';

export const MODES = [
  {key: 'bank_transfer', label: 'Bank transfer'},
  {key: 'upi', label: 'UPI'},
  {key: 'cheque', label: 'Cheque'},
];

export const TEXT = {
  title: 'Tell us about your transfer',
  amount: 'AMOUNT PAID',
  amountHint: balance => `Up to ${balance}, the balance on this purchase`,
  ref: {
    bank_transfer: ['UTR NUMBER', 'e.g. AXISN52611904388', 'Shown on your bank’s confirmation as UTR / reference no.'],
    upi: ['UPI REFERENCE NO.', 'e.g. 434512908812', 'The 12-digit number in your UPI app’s payment details'],
    cheque: ['CHEQUE NUMBER', 'e.g. 004512', null],
  },
  paidOn: 'PAID ON',
  payer: 'NAME ON THE PAYING ACCOUNT (OPTIONAL)',
  payerHint: 'Only if someone else paid for you',
  file: 'RECEIPT OR SCREENSHOT',
  choose: 'Choose a file or screenshot',
  chosen: name => `${name} · tap to change`,
  pickTitle: 'Add the receipt',
  pickPhoto: 'Photo or screenshot',
  pickFile: 'PDF or other file',
  submit: 'Submit for verification',
  off: 'This purchase isn’t taking payments right now. Please contact your sales executive.',
};

const PHOTO = {mediaType: 'photo', selectionLimit: 1, assetRepresentationMode: 'compatible', quality: 0.8, maxWidth: 2400, maxHeight: 2400};

export function PurchaseReceiptScreen({route}) {
  const nav = useNavigation();
  const j = useJourney();
  const c = j.cases.find(x => x.id === route?.params?.caseId);
  const open = caseActions(c).open;
  // Prefill: a rejected receipt sent again (route params), else what's left
  // on a bank request. The customer can change it.
  const req = caseActions(c).request;
  const startAmount = route?.params?.amount ?? (req?.method === 'bank' ? req.left : null);
  const startMode = MODES.some(x => x.key === route?.params?.mode) ? route.params.mode : 'bank_transfer';

  const [mode, setMode] = useState(startMode);
  const [amount, setAmount] = useState(() => (startAmount > 0 ? String(startAmount) : ''));
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(() => new Date());
  const [dateOpen, setDateOpen] = useState(false);
  const [payerName, setPayerName] = useState('');
  const [picked, setPicked] = useState(null);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [signIn, setSignIn] = useState(null); // the server's 401 message
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  busyRef.current = busy;

  // No leaving while the receipt uploads: the server may save it after the
  // screen is gone, and a second try would only meet duplicate_reference.
  useEffect(() => nav.addListener?.('beforeRemove', e => busyRef.current && e.preventDefault()), [nav]);

  const clearErr = k => errors[k] && setErrors(e => ({...e, [k]: null}));

  const choosePhoto = async () => {
    const res = await launchImageLibrary(PHOTO).catch(() => null);
    const a = res?.assets?.[0];
    if (a?.uri) {
      setPicked({uri: a.uri, name: a.fileName, type: a.type, size: a.fileSize});
      clearErr('file');
    }
  };
  const chooseFile = async () => {
    try {
      const [f] = await pick({type: [types.pdf, types.images], allowMultiSelection: false});
      if (f?.uri) {
        setPicked({uri: f.uri, name: f.name, type: f.type, size: f.size});
        clearErr('file');
      }
    } catch (e) {
      if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
        setErrors(x => ({...x, file: 'Upload the receipt again'}));
      }
    }
  };
  const chooseReceipt = () =>
    Alert.alert(TEXT.pickTitle, undefined, [
      {text: TEXT.pickPhoto, onPress: choosePhoto},
      {text: TEXT.pickFile, onPress: chooseFile},
      {text: 'Cancel', style: 'cancel'},
    ]);

  const submit = async () => {
    const form = {caseId: c.id, amount, mode, reference, paidOn, payerName, picked};
    const bad = validateTransfer(form, {balance: c.money.balance});
    setErrors(bad);
    setBanner(null);
    if (Object.keys(bad).length) {
      return;
    }
    setBusy(true);
    const send = () => submitTransfer(transferFields(form));
    try {
      let res;
      try {
        res = await send();
      } catch (e) {
        // case_busy: "Retry once after a second".
        if (e?.code !== 'case_busy') {
          throw e;
        }
        await new Promise(r => setTimeout(r, 1000));
        res = await send();
      }
      refreshJourney({fresh: true});
      busyRef.current = false; // replace also fires beforeRemove
      nav.replace('PurchaseResult', {caseId: c.id, amount: res?.amount ?? Number(transferFields(form).fields.amount), reference: res?.reference || reference.trim(), mode});
    } catch (e) {
      const t = transferError(e);
      if (t.field) {
        setErrors(x => ({...x, [t.field]: t.message}));
      } else if (t.signIn) {
        setSignIn(t.message);
      } else {
        setBanner(t.message);
      }
      if (t.reread) {
        refreshJourney();
      }
    } finally {
      setBusy(false);
    }
  };

  const [refLabel, refPh, refHint] = TEXT.ref[mode];
  const fileName = picked ? picked.name || 'receipt' : null;

  return (
    <Screen
      scroll
      withTabBar={false}
      header={<Header title="Upload receipt" back />}
      contentStyle={s.pad}
      scrollProps={{keyboardShouldPersistTaps: 'handled', automaticallyAdjustKeyboardInsets: true}}>
      <Text style={s.ttl}>{TEXT.title}</Text>
      {!c || !open ? (
        <Banner tone="plain" icon="info" text={TEXT.off} />
      ) : (
        <>
          <SegmentedTabs
            options={MODES}
            value={mode}
            onChange={k => {
              setMode(k);
              clearErr('reference');
              clearErr('mode');
            }}
            style={s.seg}
          />
          {errors.mode ? <Text style={s.err}>{errors.mode}</Text> : null}

          <Field label={TEXT.amount} error={errors.amount} hint={c.money.balance != null ? TEXT.amountHint(money(c.money.balance)) : null}>
            <Input
              prefix="₹"
              value={amount}
              onChangeText={t => {
                setAmount(t.replace(/[^\d.,]/g, ''));
                clearErr('amount');
              }}
              keyboardType="decimal-pad"
              placeholder="Enter amount"
              accessibilityLabel="Amount paid"
              error={errors.amount}
            />
          </Field>

          <Field label={refLabel} error={errors.reference} hint={refHint}>
            <Input
              mono
              value={reference}
              onChangeText={t => {
                setReference(t.toUpperCase());
                clearErr('reference');
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder={refPh}
              accessibilityLabel={refLabel}
              error={errors.reference}
            />
          </Field>

          <Field label={TEXT.paidOn} error={errors.paidOn}>
            <Pressable onPress={() => setDateOpen(true)} style={[s.date, errors.paidOn && s.dateErr]} accessibilityRole="button" accessibilityLabel={`Paid on ${dayLabel(paidOn.toISOString(), new Date(0))}`}>
              <Text style={s.dateT}>{dayLabel(paidOn.toISOString(), new Date(0))}</Text>
              <Icon name="calendar" size={18} color={colors.label} />
            </Pressable>
          </Field>

          <Field label={TEXT.payer} hint={TEXT.payerHint}>
            <Input value={payerName} onChangeText={setPayerName} placeholder="As on the bank account" autoCapitalize="words" accessibilityLabel="Name on the paying account" />
          </Field>

          <Field label={TEXT.file} error={errors.file}>
            <Pressable onPress={chooseReceipt} style={[s.up, picked && s.upOn, errors.file && s.upErr]} accessibilityRole="button" accessibilityLabel={picked ? TEXT.chosen(fileName) : TEXT.choose}>
              <Icon name={picked ? 'check' : 'upload'} size={20} color={picked ? J.green : colors.text} />
              <Text style={[s.upT, picked && {color: J.green}]} numberOfLines={1}>
                {picked ? TEXT.chosen(fileName) : TEXT.choose}
              </Text>
            </Pressable>
          </Field>

          {banner ? <Banner tone="plain" icon="info" text={banner} /> : null}
          {signIn ? <SignInAgain message={signIn} /> : null}

          {signIn ? null : <Button title={TEXT.submit} variant="block" loading={busy} disabled={busy} onPress={submit} style={s.cta} />}

          <DatePicker
            modal
            open={dateOpen}
            date={paidOn}
            mode="date"
            maximumDate={latestPaidOnDate()}
            theme="dark"
            title="Paid on"
            onConfirm={d => {
              setDateOpen(false);
              setPaidOn(d);
              clearErr('paidOn');
            }}
            onCancel={() => setDateOpen(false)}
          />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter, paddingTop: 8},
  ttl: {fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 29, letterSpacing: -0.65, color: colors.white},
  seg: {marginTop: 16},
  err: {marginTop: 6, fontFamily: fonts.medium, fontSize: 11.5, color: J.error},
  date: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 50, paddingHorizontal: 14, marginTop: 10, borderRadius: 14, backgroundColor: J.field, borderWidth: 1, borderColor: colors.whiteA(0.12)},
  dateErr: {borderColor: 'rgba(255,154,142,0.6)'},
  dateT: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  up: {alignItems: 'center', justifyContent: 'center', gap: 6, height: 96, marginTop: 10, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.whiteA(0.2), backgroundColor: J.field},
  upOn: {borderStyle: 'solid', borderColor: 'rgba(110,231,160,0.5)'},
  upErr: {borderColor: 'rgba(255,154,142,0.6)'},
  upT: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.text},
  cta: {marginTop: 22},
});
