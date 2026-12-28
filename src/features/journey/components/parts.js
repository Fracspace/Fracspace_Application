// Building blocks of the journey board ("B · Customer journey · purchase to
// passport (new version)"): the paid / verifying / balance card (.stats), the
// banners (.ban), the step list (.jr / .js), payment rows (.pay), the bank
// detail rows with Copy (.kv / .cp) and the form fields (.lbl / .inp).
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, TextInput, View} from 'react-native';
import {GlassCard, Icon, Text, colors, fonts, ls, radii} from '@ui';
import {money, paymentSub} from '../logic';

// Loaded on the first Copy, not at import: its native module is checked with
// getEnforcing when the file loads, and this file loads at app start (via
// src/app/screens.js). A build made before the library was added then only
// loses Copy instead of failing to start.
function copyText(value) {
  const mod = require('@react-native-clipboard/clipboard');
  (mod.default || mod).setString(value);
}

export const J = {
  green: colors.positiveBright, // .g
  amber: colors.goldDeep, // .a
  blue: colors.periwinkle,
  hint: '#8E8E93',
  error: colors.negative,
  field: '#141416',
};

/** `.eb` / `.sec`: small spaced capitals. */
export function Eyebrow({children, style, mono}) {
  return (
    <Text style={[p.eb, mono && p.mono, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}

/** `.stats`: PAID · VERIFYING · BALANCE, then the paid bar. */
export function MoneyCard({m, paidTitle}) {
  // Paid in full with nothing left to check: one quiet card (a small green
  // tick, what was paid) instead of the columns with two ₹0s and a separate banner.
  if (paidTitle && m.fullyPaid && !(m.beingVerified > 0)) {
    return (
      <GlassCard radius={22} style={p.stats} accessible accessibilityLabel={`${paidTitle}, ${money(m.paid)}`}>
        <View style={p.doneRow}>
          <View style={p.doneBadge}>
            <Icon name="check" size={20} color={J.green} />
          </View>
          <View style={p.doneText}>
            <Text style={p.doneK}>{paidTitle.toUpperCase()}</Text>
            <Text style={p.doneV} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {money(m.paid)}
            </Text>
          </View>
        </View>
      </GlassCard>
    );
  }
  const cols = [
    ['PAID', money(m.paid), J.green],
    ['VERIFYING', money(m.beingVerified), J.amber],
    ['BALANCE', m.balance != null ? money(m.balance) : '—', colors.white],
  ];
  return (
    <GlassCard radius={22} style={p.stats}>
      <View style={p.statsRow}>
        {cols.map(([k, v, c], i) => (
          <View key={k} style={[p.stat, i > 0 && p.statLine]} accessible accessibilityLabel={`${k.toLowerCase()} ${v}`}>
            <Text style={p.statK}>{k}</Text>
            <Text style={[p.statV, {color: c}]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {v}
            </Text>
          </View>
        ))}
      </View>
      <View style={p.bar} accessibilityLabel={`${m.paidPercent}% paid`}>
        <View style={[p.barFill, {width: `${Math.max(1.5, m.paidPercent)}%`}]} />
      </View>
    </GlassCard>
  );
}

/**
 * `.ban`: amber for waiting, green for done, plain for notes. `spin` for a
 * wait of minutes; `wait` (a still clock badge) for one that can take a day,
 * like the accounts team's check, where a spinner looks stuck.
 */
export function Banner({tone = 'amber', spin, wait, icon, title, text, children}) {
  const green = tone === 'green';
  const plain = tone === 'plain';
  return (
    <View style={[p.ban, green ? p.banOk : plain ? p.banPlain : p.banV]} accessibilityRole="summary">
      {spin ? <ActivityIndicator size="small" color={J.amber} style={p.banSpin} /> : null}
      {wait ? (
        <View style={p.banWait}>
          <Icon name="clock" size={16} color={J.amber} />
        </View>
      ) : null}
      {icon ? <Icon name={icon} size={18} color={green ? J.green : plain ? J.blue : J.amber} /> : null}
      <View style={p.flex}>
        {title ? <Text style={p.banTitle}>{title}</Text> : null}
        {text ? <Text style={[p.banText, green && p.banTextOk, plain && p.banTextPlain]}>{text}</Text> : null}
        {children}
      </View>
    </View>
  );
}

const DOT = {
  done: {wrap: 'dotDone', line: 'lineDone'},
  in_progress: {wrap: 'dotNow'},
  locked: {wrap: 'dotLocked'},
};

/** `.jr`: the five steps exactly as sent (label + detail + state). */
export function JourneySteps({steps}) {
  return (
    <GlassCard radius={22} style={p.jr}>
      {steps.map((s, i) => {
        const d = DOT[s.state] || {};
        const last = i === steps.length - 1;
        return (
          <View key={s.key || i} style={[p.js, s.state === 'locked' && p.jsLocked]} accessible accessibilityLabel={`${s.label}. ${s.detail || ''}`}>
            {!last ? <View style={[p.line, d.line && p[d.line]]} /> : null}
            <View style={[p.dot, d.wrap && p[d.wrap]]}>
              {s.state === 'done' ? <Icon name="check" size={11} color={colors.onInk} /> : null}
              {s.state === 'locked' ? <Icon name="lock" size={13} color={colors.label} /> : null}
              {s.state === 'in_progress' ? <View style={p.dotCore} /> : null}
            </View>
            <View style={p.flex}>
              <Text style={p.jsT}>{s.label}</Text>
              {s.detail ? <Text style={p.jsS}>{s.detail}</Text> : null}
            </View>
          </View>
        );
      })}
    </GlassCard>
  );
}

/** `.pay`: one payment. Refunds are money out; verifying ones are amber. */
export const PAY_TEXT = {
  rejected: 'NOT ACCEPTED',
  rejectedWhy: 'Our accounts team couldn’t match this payment.',
  resend: 'Send it again',
};

/**
 * `.pay`: one payment. A rejected receipt (money in that accounts didn't
 * accept) says why, with "Send it again" (onResend) under it.
 */
export function PaymentRow({pay, onResend}) {
  const refund = pay.direction === 'refund';
  const ok = pay.status === 'verified';
  const rejected = pay.status === 'rejected';
  const pill = refund ? 'REFUNDED' : ok ? 'RECEIVED' : rejected ? PAY_TEXT.rejected : 'VERIFYING';
  const tone = ok ? J.green : rejected ? J.error : J.amber;
  return (
    <GlassCard radius={18} style={p.payCard}>
      <View style={p.pay}>
        <View style={p.ric}>
          <Icon name={refund ? 'arrowUpRight' : pay.modeLabel === 'Online payment' || /^payu/.test(pay.mode || '') ? 'cash' : 'bank'} size={18} color={J.blue} />
        </View>
        <View style={p.flex}>
          <Text style={p.payT} numberOfLines={1}>
            {refund ? 'Refund' : pay.modeLabel || 'Payment'}
          </Text>
          <Text style={p.paySub} numberOfLines={1}>
            {paymentSub(pay)}
          </Text>
        </View>
        <View style={p.payRight}>
          <Text style={[p.payAmt, rejected && p.struck]}>{`${refund ? '−' : ''}${money(pay.amount)}`}</Text>
          <View style={[p.pill, ok ? p.pillG : rejected ? p.pillR : p.pillA]}>
            <Text style={[p.pillT, {color: tone}]}>{pill}</Text>
          </View>
        </View>
      </View>
      {rejected ? (
        <View style={p.rej}>
          <Text style={p.rejT}>{pay.rejectedReason || PAY_TEXT.rejectedWhy}</Text>
          {onResend ? (
            <Pressable onPress={onResend} accessibilityRole="button" accessibilityLabel={PAY_TEXT.resend} hitSlop={8} style={p.resend}>
              <Text style={p.resendT}>{PAY_TEXT.resend}</Text>
              <Icon name="arrowRight" size={14} color={J.blue} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

/** `.kv` with `.cp`: a bank detail and its Copy button ("Copied" for 1.4 s). */
export function CopyRow({label, value, mono, first}) {
  const [copied, setCopied] = useState(false);
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  const copy = () => {
    try {
      copyText(value);
    } catch (e) {
      return; // no clipboard in this build: the value is still selectable
    }
    setCopied(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setCopied(false), 1400);
  };
  return (
    <View style={[p.kv, !first && p.kvLine]}>
      <View style={p.flex}>
        <Text style={p.kvK}>{label}</Text>
        <Text style={[p.kvV, mono && p.mono]} numberOfLines={1} selectable>
          {value}
        </Text>
      </View>
      <Pressable onPress={copy} style={[p.cp, copied && p.cpOn]} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Copy ${label.toLowerCase()}`}>
        <Icon name={copied ? 'check' : 'document'} size={13} color={copied ? J.green : colors.text} />
        <Text style={[p.cpT, copied && {color: J.green}]}>{copied ? 'Copied' : 'Copy'}</Text>
      </Pressable>
    </View>
  );
}

/** `.lbl` + child + error / hint under it. */
export function Field({label, error, hint, children}) {
  return (
    <View>
      <Text style={p.lbl}>{label}</Text>
      {children}
      {error ? <Text style={p.err}>{error}</Text> : hint ? <Text style={p.hint}>{hint}</Text> : null}
    </View>
  );
}

/** `.inp`: dark field, optional ₹ prefix. */
export function Input({prefix, error, mono, style, ...rest}) {
  return (
    <View style={[p.inp, error && p.inpErr, style]}>
      {prefix ? <Text style={p.prefix}>{prefix}</Text> : null}
      <TextInput placeholderTextColor="#6B6B70" style={[p.input, mono && p.inputMono]} selectionColor={J.blue} {...rest} />
    </View>
  );
}

const p = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  mono: {fontFamily: fonts.semibold, letterSpacing: 0.4},
  eb: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: J.hint},

  stats: {marginTop: 18},
  statsRow: {flexDirection: 'row'},
  stat: {flex: 1, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center'},
  statLine: {borderLeftWidth: 1, borderLeftColor: colors.whiteA(0.07)},
  statK: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.12, 9.5), color: J.hint},
  statV: {marginTop: 6, fontFamily: fonts.extrabold, fontSize: 16},
  bar: {height: 5, marginHorizontal: 14, marginBottom: 14, borderRadius: 3, backgroundColor: colors.whiteA(0.08), overflow: 'hidden'},
  barFill: {height: '100%', borderRadius: 3, backgroundColor: J.blue},
  doneRow: {flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18},
  doneBadge: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.12)'},
  doneText: {flex: 1},
  doneK: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.12, 10.5), color: colors.label},
  doneV: {marginTop: 4, fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: colors.white},

  ban: {flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 14, padding: 14, borderRadius: 18, borderWidth: 1},
  banV: {backgroundColor: 'rgba(242,184,92,0.08)', borderColor: 'rgba(242,184,92,0.3)'},
  banOk: {backgroundColor: 'rgba(110,231,160,0.07)', borderColor: 'rgba(110,231,160,0.28)'},
  banPlain: {backgroundColor: colors.whiteA(0.03), borderColor: colors.borderSoft},
  banSpin: {marginTop: 1},
  banWait: {width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.14)'},
  banTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white, marginBottom: 2},
  banText: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: '#F4D9A8'},
  banTextOk: {color: colors.textMuted},
  banTextPlain: {color: colors.textMuted},

  jr: {paddingVertical: 6, paddingHorizontal: 16},
  js: {flexDirection: 'row', gap: 12, paddingVertical: 12},
  jsLocked: {opacity: 0.45},
  line: {position: 'absolute', left: 9, top: 34, bottom: -4, width: 2, backgroundColor: colors.whiteA(0.08)},
  lineDone: {backgroundColor: 'rgba(110,231,160,0.35)'},
  dot: {width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.whiteA(0.3), alignItems: 'center', justifyContent: 'center', marginTop: 1},
  dotDone: {backgroundColor: J.green, borderColor: J.green},
  dotNow: {borderColor: J.amber},
  dotCore: {width: 6, height: 6, borderRadius: 3, backgroundColor: J.amber},
  dotLocked: {borderWidth: 0},
  jsT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  jsS: {marginTop: 2, fontFamily: fonts.regular, fontSize: 11.5, color: colors.label},

  payCard: {padding: 14},
  pay: {flexDirection: 'row', alignItems: 'center', gap: 12},
  struck: {color: colors.label, textDecorationLine: 'line-through'},
  pillR: {backgroundColor: 'rgba(255,154,142,0.12)'},
  rej: {marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)'},
  rejT: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textMuted},
  resend: {flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 8},
  resendT: {fontFamily: fonts.bold, fontSize: 13, color: J.blue},
  ric: {width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  payT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  paySub: {marginTop: 2, fontFamily: fonts.medium, fontSize: 10.5, color: J.hint},
  payRight: {alignItems: 'flex-end'},
  payAmt: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  pill: {marginTop: 4, height: 22, paddingHorizontal: 8, borderRadius: radii.pill, justifyContent: 'center'},
  pillG: {backgroundColor: 'rgba(110,231,160,0.12)'},
  pillA: {backgroundColor: 'rgba(242,184,92,0.12)'},
  pillT: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.06, 9.5)},

  kv: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 16},
  kvLine: {borderTopWidth: 1, borderTopColor: colors.hairline},
  kvK: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.12, 9.5), color: J.hint},
  kvV: {marginTop: 4, fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  cp: {flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 11, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.whiteA(0.14)},
  cpOn: {borderColor: 'rgba(110,231,160,0.45)'},
  cpT: {fontFamily: fonts.bold, fontSize: 11.5, color: colors.text},

  lbl: {marginTop: 16, fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: J.hint},
  hint: {marginTop: 6, fontFamily: fonts.regular, fontSize: 11, color: J.hint},
  err: {marginTop: 6, fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: J.error},
  inp: {flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 14, marginTop: 10, borderRadius: 14, backgroundColor: J.field, borderWidth: 1, borderColor: colors.whiteA(0.12)},
  inpErr: {borderColor: 'rgba(255,154,142,0.6)'},
  prefix: {fontFamily: fonts.bold, fontSize: 15, color: colors.label},
  input: {flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, color: colors.white, fontFamily: fonts.bold, fontSize: 15},
  inputMono: {fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0.4},
});
