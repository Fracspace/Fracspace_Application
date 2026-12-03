// Building blocks of the KYC board ("B · 20 · Digital KYC"): the step card
// (.ky / .kyh / .kyb), its input (.kyf), button (.kybtn), the "why we ask"
// line (.kwhy), the green done box (.kyok) and notes.
import React, {forwardRef} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, TextInput, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {Icon, Text, colors, fonts, ls} from '@ui';

export const K = {
  card: '#1E1E22',
  field: '#18181B',
  line: 'rgba(255,255,255,0.07)',
  open: 'rgba(245,245,247,0.28)',
  ok: '#6EE7A0',
  okLine: 'rgba(110,231,160,0.3)',
  blue: '#7AA7FF',
  violet: '#B48CFF',
  hint: '#8E8E93',
  error: '#FF9A8E',
  warn: '#F2B85C',
};

// Icon tile colours per step (.kyi.c1 … c4).
const TILE = {
  pan: {bg: 'rgba(122,167,255,0.12)', fg: K.blue, icon: 'idCard'},
  aadhaar: {bg: 'rgba(180,140,255,0.14)', fg: K.violet, icon: 'fingerprint'},
  bank: {bg: 'rgba(122,167,255,0.12)', fg: K.blue, icon: 'bank'},
  photo: {bg: 'rgba(110,231,160,0.12)', fg: K.ok, icon: 'camera'},
};

const BADGE_FG = {ok: K.ok, lk: K.hint, rv: K.warn, er: K.error};

/** `.kbg`: ✓ Verified / 🔒 Locked / In review / Retry. */
function Badge({kind, label}) {
  if (!kind) {
    return null;
  }
  const fg = BADGE_FG[kind];
  return (
    <View style={[b.base, b[kind]]}>
      {kind === 'lk' ? <Icon name="lock" size={10} color={K.hint} /> : null}
      {kind === 'ok' ? <Icon name="check" size={9} color={K.ok} /> : null}
      <Text style={[b.t, {color: fg}]}>{label}</Text>
    </View>
  );
}

/**
 * `.ky`: one step. Tapping the head toggles it (or explains why it's locked).
 * `tone`: 'open' | 'done' | 'locked' | null.
 */
export function StepCard({type, title, sub, subTone, badge, open, done, locked, onToggle, children}) {
  const tile = TILE[type] || TILE.pan;
  return (
    <View style={[s.card, open && s.cardOpen, done && s.cardDone, locked && s.cardLocked]}>
      <Pressable
        onPress={onToggle}
        style={s.head}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${sub}`}
        accessibilityState={{expanded: !!open, disabled: !!locked}}>
        <View style={[s.tile, {backgroundColor: tile.bg}]}>
          <Icon name={tile.icon} size={22} color={tile.fg} />
        </View>
        <View style={s.headText}>
          <Text style={s.title}>{title}</Text>
          <Text style={[s.sub, subTone && {color: subTone}]} numberOfLines={2}>
            {sub}
          </Text>
        </View>
        <Badge {...badge} />
        <View style={open && s.chevOpen}>
          <Icon name="chevronRight" size={16} color={K.blue} />
        </View>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeInDown.duration(350)} style={s.body}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

/** `.kwhy`: why we ask for this. */
export function Why({children}) {
  return (
    <View style={s.why}>
      <Icon name="info" size={14} color={colors.periwinkle} />
      <Text style={s.whyT}>{children}</Text>
    </View>
  );
}

/** `.kyf`: label, input, hint or error under it. */
export const Field = forwardRef(function Field({label, hint, error, valid, mono, style, ...input}, ref) {
  return (
    <View style={s.field}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View>
        <TextInput
          ref={ref}
          placeholderTextColor="#6B6B70"
          style={[s.input, mono && s.mono, error && s.inputErr, valid && s.inputOk, style]}
          selectionColor={colors.ink}
          {...input}
        />
        {valid ? (
          <View style={s.tick} pointerEvents="none">
            <Icon name="check" size={14} color={K.ok} />
          </View>
        ) : null}
      </View>
      {error ? <Text style={s.err}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
});

/** `.kybtn`: the light full-width button inside a card. */
export function KyButton({title, onPress, disabled, loading, loadingText, icon, style}) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={loading && loadingText ? loadingText : title}
      accessibilityState={{disabled: !!off, busy: !!loading}}
      style={({pressed}) => [s.btn, disabled && !loading && s.btnOff, pressed && s.btnPressed, style]}>
      {loading ? <ActivityIndicator size="small" color={colors.onInk} /> : null}
      <Text style={s.btnT}>{loading && loadingText ? loadingText : title}</Text>
      {!loading && icon ? icon : null}
    </Pressable>
  );
}

/** `.kyok`: what a passed (or received) step shows. */
export function DoneBox({title, value, detail, review}) {
  return (
    <View style={[s.ok, review && s.review]}>
      <Icon name={review ? 'clock' : 'check'} size={16} color={review ? K.warn : K.ok} />
      <View style={s.flex}>
        <Text style={s.okT}>
          <Text style={s.okB}>{title}</Text>
          {value ? ` · ${value}` : ''}
        </Text>
        {detail ? <Text style={s.okD}>{detail}</Text> : null}
      </View>
    </View>
  );
}

/** A one-line notice inside a card. tone: info | warn | error. */
export function Note({icon = 'info', tone = 'info', children, style}) {
  const fg = tone === 'error' ? K.error : tone === 'warn' ? K.warn : colors.muted;
  return (
    <View style={[s.note, tone === 'error' && s.noteErr, tone === 'warn' && s.noteWarn, style]}>
      <Icon name={icon} size={14} color={fg} />
      <Text style={[s.noteT, tone !== 'info' && {color: fg}]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  flex: {flex: 1},
  card: {borderRadius: 22, backgroundColor: K.card, borderWidth: 1, borderColor: K.line, overflow: 'hidden'},
  cardOpen: {borderColor: K.open},
  cardDone: {borderColor: K.okLine},
  cardLocked: {opacity: 0.55},
  head: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14},
  tile: {width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center'},
  headText: {flex: 1, minWidth: 0},
  title: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  sub: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.label, marginTop: 2},
  chevOpen: {transform: [{rotate: '90deg'}]},
  body: {paddingHorizontal: 14, paddingBottom: 14},
  why: {flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 12},
  whyT: {flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17, color: colors.muted},
  field: {gap: 6},
  label: {fontFamily: fonts.semibold, fontSize: 11, color: colors.label},
  input: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: K.field,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  mono: {fontFamily: fonts.semibold, letterSpacing: ls(0.12, 14.5)},
  inputErr: {borderColor: 'rgba(255,154,142,0.6)'},
  inputOk: {borderColor: K.okLine, paddingRight: 40},
  tick: {position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center'},
  hint: {fontFamily: fonts.regular, fontSize: 11, color: K.hint, paddingLeft: 2},
  err: {fontFamily: fonts.medium, fontSize: 11.5, color: K.error, paddingLeft: 2},
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    marginTop: 10,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  btnOff: {opacity: 0.4},
  btnPressed: {transform: [{scale: 0.97}]},
  btnT: {fontFamily: fonts.extrabold, fontSize: 14, color: colors.onInk},
  ok: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(110,231,160,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,160,0.25)',
  },
  review: {backgroundColor: 'rgba(242,184,92,0.08)', borderColor: 'rgba(242,184,92,0.25)'},
  okT: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textSoft},
  okB: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.white},
  okD: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.label},
  note: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    backgroundColor: K.field,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  noteErr: {backgroundColor: 'rgba(255,154,142,0.07)', borderColor: 'rgba(255,154,142,0.25)'},
  noteWarn: {backgroundColor: 'rgba(242,184,92,0.07)', borderColor: 'rgba(242,184,92,0.22)'},
  noteT: {flex: 1, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textMuted},
});

const b = StyleSheet.create({
  base: {height: 22, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999},
  ok: {backgroundColor: 'rgba(110,231,160,0.12)'},
  lk: {backgroundColor: 'rgba(255,255,255,0.06)'},
  rv: {backgroundColor: 'rgba(242,184,92,0.12)'},
  er: {backgroundColor: 'rgba(255,154,142,0.12)'},
  t: {fontFamily: fonts.extrabold, fontSize: 10, includeFontPadding: false},
});
