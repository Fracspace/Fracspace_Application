// Withdraw sheet: amount → account (select, or add with OTP) → done.
// Same server sequence as WalletAmount.js: SetPrimaryAccount if the chosen
// account isn't primary, then RequestForWithdrawal. Adding an account sends an
// OTP (SMS for +91 numbers, else email), verifies it, then saves the account
// (POST /users/me/wallet/bank-accounts). Like the old app, a new account goes
// straight on to the withdrawal, but first a confirm step names the account
// that will be paid and made primary (owner, 7 Dec 2026; the old app never
// made it primary, so the money could go to the old one). If that withdrawal
// fails the account is already saved, so the user lands on the account list
// with it selected and just submits again (no second OTP, no duplicate).
// Edit on a saved account (guide, 29 Dec 2026) opens the same form filled in;
// the code is sent the same way and goes inside the PUT (no verify call).
import React, {forwardRef, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, Vibration, View} from 'react-native';
import Animated, {FadeInRight, ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming} from 'react-native-reanimated';
import {BottomSheetTextInput} from '@gorhom/bottom-sheet';
import {ScrollView} from 'react-native-gesture-handler';
import {Button, GlassCard, Icon, Pill, PressScale, Sheet, Text, colors, fonts, radii, useToast} from '@ui';
import {inr} from '@utils/money';
import {errorText, requestWithdrawal, sendAccountOtp, updateAccount, verifyAndAddAccount} from '../api';
import {accountChanges, accountErrors, accountForm, amountError, editErrorRoute, editResultLines, withdrawCap} from '../logic';

const QUICK = [5000, 10000, 15000];

function Round({icon, label, onPress}) {
  return (
    <PressScale to={0.88} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <GlassCard radius={18} inset style={styles.round}>
        <Icon name={icon} size={icon === 'close' ? 15 : 20} color={colors.white} />
      </GlassCard>
    </PressScale>
  );
}

function useShake() {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({transform: [{translateX: x.value}]}));
  const shake = () => {
    const seq = [-2, 4, -8, 8, -8, 8, -8, 4, -2, 0].map(v => withTiming(v, {duration: 45}));
    x.value = withSequence(...seq);
    Vibration.vibrate(60);
  };
  return [style, shake];
}

function Field({label, error, ...input}) {
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <BottomSheetTextInput style={[styles.input, error && styles.inputBad]} placeholderTextColor="#5A5A60" {...input} />
      {error ? <Text style={styles.fieldErr}>{error}</Text> : null}
    </View>
  );
}

function AmountStep({balance, win, amount, setAmount, onNext, onClose, input, sheetOpen}) {
  const [err, setErr] = useState(null);
  // The keyboard rises only once the sheet has settled: on first open the
  // sheet's onOpen focuses `input`; coming back from another step (sheet
  // already open) it focuses after this step's slide-in.
  useEffect(() => {
    if (!sheetOpen) {
      return;
    }
    const t = setTimeout(() => input.current?.focus(), 320);
    return () => clearTimeout(t);
    // Only when the step mounts with the sheet already open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [shakeStyle, shake] = useShake();
  const cap = withdrawCap(balance, win);
  const a = Number(amount) || 0;
  const over = amountError(a, balance, win);
  const valid = a > 0 && !over;

  const set = next => {
    const n = Number(next) || 0;
    if (n > cap) {
      shake();
      setErr(amountError(n, balance, win));
      setTimeout(() => setErr(null), 1800);
      return; // keep the old value, like the board
    }
    setAmount(next);
  };

  return (
    <Animated.View entering={FadeInRight.duration(400)}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Enter the amount to withdraw</Text>
        <Round icon="close" label="Close" onPress={onClose} />
      </View>
      <Animated.View style={[styles.amt, shakeStyle]}>
        <Text style={[styles.rupee, err && styles.bad]}>₹</Text>
        <BottomSheetTextInput
          value={amount}
          onChangeText={t => set(t.replace(/\D/g, '').slice(0, 9))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor="#3F3F46"
          style={[styles.amtInput, err && styles.bad]}
          accessibilityLabel="Amount"
          ref={input}
        />
      </Animated.View>
      <Text variant="caption" center>
        Wallet balance {inr(balance)}
      </Text>
      <View style={styles.quick}>
        {QUICK.map(q => (
          <Pill key={q} label={inr(q)} selected={a === q} onPress={() => set(String(q))} />
        ))}
      </View>
      {err ? (
        <Text style={styles.err} center>
          {err}
        </Text>
      ) : null}
      <Button variant="block" title="Proceed" disabled={!valid} onPress={onNext} style={styles.cta} />
      {cap === 0 && (
        <Text variant="caption" center style={styles.limit}>
          {Number(balance) > 0 ? 'You’ve reached your 48-hr limit.' : 'There’s no balance to withdraw yet.'}
        </Text>
      )}
    </Animated.View>
  );
}

function AccountRow({acc, selected, onPress, onEdit}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{checked: selected}} style={[styles.acc, selected && styles.accOn]}>
      <View style={styles.bank}>
        <Icon name="bank" size={20} color="#B8C0FF" />
      </View>
      <View style={styles.flex}>
        <Text style={styles.accTitle} numberOfLines={1}>
          {acc.bank} · {acc.mask}
        </Text>
        <Text variant="caption" numberOfLines={1} style={styles.mt2}>
          {[acc.name, acc.ifsc && `IFSC ${acc.ifsc}`].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {onEdit ? (
        <Pressable onPress={onEdit} hitSlop={8} style={styles.edit} accessibilityRole="button" accessibilityLabel={`Edit ${acc.bank} ${acc.mask}`}>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      ) : null}
      <View style={[styles.rad, selected && styles.radOn]}>{selected && <Animated.View entering={ZoomIn.springify()} style={styles.radDot} />}</View>
    </Pressable>
  );
}

/** `initial`: a saved account's values (editing); Save stays off until one changes. `serverErr`: {field, message} from the server. */
function AddAccountForm({onCancel, onContinue, busy, initial, serverErr}) {
  const [f, setF] = useState(() => initial || {bank: '', name: '', number: '', ifsc: ''});
  const [tried, setTried] = useState(false);
  const [err, setErr] = useState(serverErr || null);
  const errs = accountErrors(f);
  const show = tried ? {...errs} : {};
  if (err?.field && !show[err.field]) {
    show[err.field] = err.message;
  }
  const same = !!initial && !Object.keys(accountChanges(initial, f)).length;
  const set = k => v => {
    setF(s => ({...s, [k]: v}));
    if (err?.field === k) {
      setErr(null);
    }
  };
  const submit = () => {
    setTried(true);
    if (!Object.keys(errs).length && !same) {
      onContinue({...f, ifsc: f.ifsc.toUpperCase()});
    }
  };
  return (
    <Animated.View entering={FadeInRight.duration(400)} style={styles.addCard}>
      <Field label="Bank name" value={f.bank} onChangeText={set('bank')} placeholder="e.g. HDFC Bank" error={show.bank} />
      <Field label="Account holder name" value={f.name} onChangeText={set('name')} autoCapitalize="words" error={show.name} />
      <Field label="Account number" value={f.number} onChangeText={v => set('number')(v.replace(/\D/g, '').slice(0, 18))} keyboardType="number-pad" error={show.number} />
      <Field label="IFSC code" value={f.ifsc} onChangeText={v => set('ifsc')(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))} autoCapitalize="characters" error={show.ifsc} />
      <Text variant="caption" style={styles.timing}>
        Transfers go out on weekdays (Mon–Fri) between 9 AM and 5 PM.
      </Text>
      <View style={styles.addBtns}>
        <Button variant="ghost" title="Cancel" onPress={onCancel} style={styles.flex1} />
        <Button title="Verify & save" onPress={submit} loading={busy} disabled={same} style={styles.flex13} />
      </View>
    </Animated.View>
  );
}

function OtpStep({channel, onVerify, onResend, onBack, busy, editing, blocked}) {
  const [otp, setOtp] = useState('');
  const input = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(t);
  }, []);
  return (
    <Animated.View entering={FadeInRight.duration(400)}>
      <View style={styles.titleRow}>
        <Round icon="back" label="Back" onPress={onBack} />
        <Text style={[styles.title, styles.flex]}>Verify it’s you</Text>
      </View>
      <Text variant="small" color="muted" style={styles.otpText}>
        Enter the 6-digit code we sent to your registered {channel === 'sms' ? 'mobile number' : 'email'} {editing ? 'to change this bank account.' : 'to add this bank account.'}
      </Text>
      <BottomSheetTextInput
        value={otp}
        onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
        ref={input}
        style={styles.otp}
        placeholder="••••••"
        placeholderTextColor="#3F3F46"
        accessibilityLabel="One-time code"
      />
      <Button variant="block" title={editing ? 'Verify & save' : 'Verify & add bank'} disabled={otp.length !== 6 || blocked} loading={busy} onPress={() => onVerify(otp)} style={styles.cta} />
      <Pressable onPress={onResend} disabled={busy} style={styles.resend} accessibilityRole="button">
        <Text style={styles.resendText}>Resend code</Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Props: phone, balance, win (withdrawalWindow), accounts,
 * onAccountAdded() (refetch), onDone() (refetch + show history),
 * onUnsure() (the withdrawal got no answer: refetch + show history).
 */
export const WithdrawSheet = forwardRef(function WithdrawSheet({phone, balance, win, accounts, onAccountAdded, onDone, onUnsure}, ref) {
  const toast = useToast();
  const [step, setStep] = useState('amount');
  const [amount, setAmount] = useState('');
  const [selected, setSelected] = useState(null);
  const [pendingAcc, setPendingAcc] = useState(null);
  const [channel, setChannel] = useState('sms');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [doneInfo, setDoneInfo] = useState(null);
  const [editing, setEditing] = useState(null); // the saved account being corrected
  const [formErr, setFormErr] = useState(null); // {field, message} from the server
  const [edited, setEdited] = useState(null); // {lines} after a correction
  const [otpBlocked, setOtpBlocked] = useState(false); // too_many_attempts
  const amountInput = useRef(null);
  const [open, setOpen] = useState(false);

  const primary = useMemo(() => accounts.find(a => a.primary) || accounts[0] || null, [accounts]);
  useEffect(() => {
    setSelected(s => (s && accounts.some(a => a.number === s) ? s : primary?.number ?? null));
  }, [accounts, primary]);

  const reset = () => {
    setOpen(false);
    setStep('amount');
    setAmount('');
    setPendingAcc(null);
    setBusy(false);
    setDoneInfo(null);
    setEditing(null);
    setFormErr(null);
    setEdited(null);
    setOtpBlocked(false);
    inFlight.current = false;
  };
  const openEdit = acc => {
    setEditing(acc);
    setFormErr(null);
    setStep('add');
  };
  const leaveForm = () => {
    setEditing(null);
    setFormErr(null);
    setStep(accounts.length ? 'account' : 'amount');
  };
  const close = () => !busy && ref.current?.dismiss();

  const goAccount = () => setStep(accounts.length ? 'account' : 'add');

  const startAdd = async acc => {
    setBusy(true);
    try {
      setChannel(await sendAccountOtp(phone));
      setPendingAcc(acc);
      setOtpBlocked(false);
      setStep('otp');
    } catch (e) {
      toast(errorText(e, 'Couldn’t send the code'));
    } finally {
      setBusy(false);
    }
  };

  // Correcting a saved account: only what changed, with the code inside the PUT.
  const saveEdit = async otp => {
    setBusy(true);
    try {
      const data = await updateAccount({accountNumber: editing.number, bankDetails: accountChanges(accountForm(editing), pendingAcc), otp});
      setSelected(s => (s === editing.number ? pendingAcc.number : s));
      setEdited({lines: editResultLines(data)});
      setStep('edited');
      onAccountAdded?.();
    } catch (e) {
      const r = editErrorRoute(e);
      toast(errorText(e));
      if (r.to === 'form') {
        setFormErr(r.field ? {field: r.field, message: errorText(e)} : null);
        setStep('add');
      } else if (r.to === 'reload') {
        onAccountAdded?.();
        setEditing(null);
        setStep('account');
      } else if (r.blocked) {
        setOtpBlocked(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const verify = async otp => {
    if (editing) {
      return saveEdit(otp);
    }
    setBusy(true);
    try {
      await verifyAndAddAccount({phone, otp, account: pendingAcc});
      toast('Bank account added');
      setSelected(pendingAcc.number);
      // Straight on to the withdrawal, after the user confirms the account.
      setStep('confirm');
      onAccountAdded?.();
    } catch (e) {
      toast(errorText(e, 'Incorrect code'));
    } finally {
      setBusy(false);
    }
  };

  /** Sets `acc` primary when it isn't, withdraws to it, shows the success step. */
  const withdrawTo = async (acc, {onFail} = {}) => {
    if (inFlight.current || !acc) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await requestWithdrawal(Number(amount), acc);
      setDoneInfo({amount: Number(amount), to: `${acc.bank} ${acc.mask}`});
      setStep('done');
    } catch (e) {
      if (e?.unsure) {
        // It may have gone through: close, show the history, don't retry.
        ref.current?.dismiss();
        toast('We couldn’t confirm your withdrawal. Check your history before trying again.');
        onUnsure?.();
        return;
      }
      toast(errorText(e));
      onFail?.();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const submit = () => withdrawTo(accounts.find(a => a.number === selected));

  // The new account isn't primary yet: requestWithdrawal makes it primary first.
  const newAcc = pendingAcc ? {number: pendingAcc.number, mask: `••${pendingAcc.number.slice(-4)}`, bank: pendingAcc.bank.trim(), name: pendingAcc.name.trim(), primary: false} : null;
  const confirmNew = () => withdrawTo(newAcc, {onFail: () => setStep('account')});

  return (
    <Sheet
      ref={ref}
      onDismiss={reset}
      // After the OTP the confirm step has only two ways out: confirm, or choose another account.
      dismissible={!busy && step !== 'confirm'}
      // The account list scrolls; elsewhere the content can drag the sheet.
      contentPanning={step !== 'account'}
      onOpen={() => {
        if (!open && step === 'amount') {
          amountInput.current?.focus();
        }
        setOpen(true);
      }}>
      {step === 'amount' && <AmountStep balance={balance} win={win} amount={amount} setAmount={setAmount} onNext={goAccount} onClose={close} input={amountInput} sheetOpen={open} />}

      {step === 'account' && (
        <Animated.View entering={FadeInRight.duration(400)}>
          <View style={styles.titleRow}>
            <Round icon="back" label="Back" onPress={() => setStep('amount')} />
            <Text style={[styles.title, styles.flex]}>Select account</Text>
            <Pill variant="tag" label={inr(amount)} />
          </View>
          <Text variant="label" style={styles.accLabel}>
            Bank account
          </Text>
          {/* Many accounts scroll inside a capped box, so the sheet never grows past the screen. */}
          <ScrollView style={styles.accScroll} contentContainerStyle={styles.accList} nestedScrollEnabled bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={accounts.length > 3}>
            {accounts.map(a => (
              <AccountRow key={a.number} acc={a} selected={selected === a.number} onPress={() => setSelected(a.number)} onEdit={busy ? undefined : () => openEdit(a)} />
            ))}
          </ScrollView>
          <Pressable onPress={() => setStep('add')} style={styles.addLink} accessibilityRole="button">
            <View style={styles.plus}>
              <Text style={styles.plusText}>+</Text>
            </View>
            <Text style={styles.addLinkText}>Add new bank account</Text>
          </Pressable>
          <Button variant="block" title={busy ? 'Submitting…' : 'Submit withdrawal'} loading={busy} disabled={!selected} onPress={submit} style={styles.cta} />
        </Animated.View>
      )}

      {step === 'add' && (
        <View>
          <View style={styles.titleRow}>
            <Round icon="back" label="Back" onPress={leaveForm} />
            <Text style={[styles.title, styles.flex]}>{editing ? 'Edit bank account' : 'Add bank account'}</Text>
          </View>
          <AddAccountForm
            key={editing ? `edit-${editing.number}-${formErr?.field || ''}` : 'add'}
            busy={busy}
            initial={editing ? (pendingAcc && formErr ? pendingAcc : accountForm(editing)) : undefined}
            serverErr={formErr}
            onCancel={leaveForm}
            onContinue={startAdd}
          />
        </View>
      )}

      {step === 'otp' && <OtpStep channel={channel} busy={busy} editing={!!editing} blocked={otpBlocked} onBack={() => setStep('add')} onVerify={verify} onResend={() => startAdd(pendingAcc)} />}

      {step === 'edited' && edited && (
        <View style={styles.done}>
          <Animated.View entering={ZoomIn.springify()} style={styles.doneCircle}>
            <Icon name="check" size={28} color="#0A2A18" strokeWidth={3} />
          </Animated.View>
          <Text style={styles.doneTitle}>Bank account updated</Text>
          {edited.lines.map(line => (
            <Text key={line} variant="small" color="muted" center style={styles.doneText}>
              {line}
            </Text>
          ))}
          <Button
            variant="block"
            title="Done"
            onPress={() => {
              setEditing(null);
              setPendingAcc(null);
              setEdited(null);
              setStep('account');
            }}
            style={styles.cta}
          />
        </View>
      )}

      {step === 'confirm' && newAcc && (
        <Animated.View entering={FadeInRight.duration(400)}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, styles.flex]}>Confirm withdrawal</Text>
            <Pill variant="tag" label={inr(amount)} />
          </View>
          <Text variant="small" color="muted" style={styles.otpText}>
            You’ll get the money in this account:
          </Text>
          <View style={styles.confirmAcc}>
            <AccountRow acc={newAcc} selected onPress={() => {}} />
          </View>
          <Text variant="caption" style={styles.timing}>
            It also becomes your primary bank account for future withdrawals.
          </Text>
          <Button variant="block" title={busy ? 'Withdrawing…' : `Confirm & withdraw ${inr(amount)}`} loading={busy} onPress={confirmNew} style={styles.cta} />
          <Pressable onPress={() => setStep('account')} disabled={busy} style={styles.resend} accessibilityRole="button">
            <Text style={styles.resendText}>Choose another account</Text>
          </Pressable>
        </Animated.View>
      )}

      {step === 'done' && doneInfo && (
        <View style={styles.done}>
          <Animated.View entering={ZoomIn.springify()} style={styles.doneCircle}>
            <Icon name="check" size={28} color="#0A2A18" strokeWidth={3} />
          </Animated.View>
          <Text style={styles.doneTitle}>Withdrawal requested</Text>
          {/* The old app's wording, plus the account it goes to. */}
          <Text variant="small" color="muted" center style={styles.doneText}>
            Your withdrawal request of <Text style={styles.strong}>{inr(doneInfo.amount)}</Text> is successfully submitted and will be credited to{' '}
            <Text style={styles.strong}>{doneInfo.to}</Text> within <Text style={styles.strong}>2 business days</Text>.
          </Text>
          <Button
            variant="block"
            title="Done"
            onPress={() => {
              ref.current?.dismiss();
              onDone?.();
            }}
            style={styles.cta}
          />
        </View>
      )}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  edit: {paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.06)'},
  editText: {fontFamily: fonts.bold, fontSize: 12, color: colors.periwinkleSoft},
  flex1: {flex: 1},
  flex13: {flex: 1.3},
  mt2: {marginTop: 2},
  titleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  title: {fontFamily: fonts.bold, fontSize: 17, color: colors.white},
  round: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  amt: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18, marginBottom: 6},
  // Both get the same line box (Text's body line height clipped the 30pt ₹), so they centre on one line.
  rupee: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 52, height: 52, color: colors.muted, includeFontPadding: false, textAlignVertical: 'center'},
  amtInput: {minWidth: 60, maxWidth: 220, height: 52, fontFamily: fonts.extrabold, fontSize: 40, letterSpacing: -0.8, color: colors.white, padding: 0, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center'},
  bad: {color: colors.negative},
  quick: {flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10},
  limit: {fontSize: 11, marginTop: 10},
  err: {fontFamily: fonts.regular, fontSize: 12, color: colors.negative, marginTop: 10, textAlign: 'center'},
  cta: {marginTop: 18},
  accLabel: {marginTop: 16, marginBottom: 10},
  accScroll: {maxHeight: 270, flexGrow: 0},
  accList: {gap: 10},
  confirmAcc: {marginTop: 12, marginBottom: 10},
  acc: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radii.md, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.borderSoft},
  accOn: {borderColor: colors.white, backgroundColor: colors.whiteA(0.06)},
  bank: {width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,170,255,0.12)'},
  accTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  rad: {width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.whiteA(0.25), alignItems: 'center', justifyContent: 'center'},
  radOn: {borderColor: colors.white},
  radDot: {width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink},
  addLink: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, minHeight: 40},
  plus: {width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  plusText: {fontFamily: fonts.bold, fontSize: 15, lineHeight: 18, color: colors.white},
  addLinkText: {fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  addCard: {gap: 10, marginTop: 14, padding: 14, borderRadius: radii.md, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.borderSoft},
  field: {gap: 5},
  input: {fontFamily: fonts.semibold, fontSize: 14, color: colors.white, backgroundColor: '#1D1D20', borderWidth: 1, borderColor: colors.whiteA(0.12), borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14},
  inputBad: {borderColor: colors.negative},
  fieldErr: {fontFamily: fonts.regular, fontSize: 11, color: colors.negative},
  timing: {fontSize: 11, lineHeight: 16},
  addBtns: {flexDirection: 'row', gap: 8, marginTop: 4},
  otpText: {marginTop: 10, lineHeight: 19},
  otp: {marginTop: 18, height: 56, borderRadius: 16, backgroundColor: '#1D1D20', borderWidth: 1, borderColor: colors.whiteA(0.12), color: colors.white, fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: 10, textAlign: 'center'},
  resend: {alignSelf: 'center', marginTop: 14, padding: 6},
  resendText: {fontFamily: fonts.bold, fontSize: 13, color: colors.periwinkle},
  done: {alignItems: 'center', paddingTop: 6},
  doneCircle: {width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.positiveBright, borderWidth: 10, borderColor: 'rgba(110,231,160,0.12)'},
  doneTitle: {fontFamily: fonts.bold, fontSize: 19, color: colors.white, marginTop: 16},
  doneText: {lineHeight: 20, marginTop: 6},
  strong: {fontFamily: fonts.bold, color: colors.white},
});
