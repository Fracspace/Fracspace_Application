// The form's building blocks from ListPropertyV2B: `.grp` group card,
// `.field` label + `.inp` box (red `.err` border), `.chips` and the `.seg`
// arrangement tiles.
import React, {forwardRef} from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {GlassCard, PressScale, Text, colors, fonts, ls} from '@ui';

export function Group({title, children}) {
  return (
    <GlassCard radius={22} padding={16} inset style={styles.grp}>
      <Text style={styles.gh}>{title}</Text>
      {children}
    </GlassCard>
  );
}

/** `error`: the server's text for this field, shown in place of the hint. */
export function Field({label, optional, hint, error, children}) {
  return (
    <View style={styles.field}>
      <Text style={styles.lbl}>
        {label}
        {optional ? <Text style={styles.opt}>{'  Optional'}</Text> : null}
      </Text>
      {children}
      {error ? (
        <Text style={styles.errT} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** `.inp`: a text box with an optional prefix (₹, +91) or icon on the left. */
export const Input = forwardRef(function Input({error, prefix, icon, multiline, style, ...rest}, ref) {
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={[styles.inp, multiline && styles.ta, focus && styles.focus, error && styles.err, style]}>
      {icon}
      {prefix ? <Text style={styles.pre}>{prefix}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor="#6B6B70"
        selectionColor={colors.periwinkle}
        keyboardAppearance="dark"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[styles.input, multiline && styles.inputTa]}
        {...rest}
      />
    </View>
  );
});

export function Chips({options, value, onChange, error}) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {options.map(o => {
        const on = value === o.key;
        return (
          <PressScale
            key={o.key}
            to={0.95}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            accessibilityState={{selected: on}}
            style={[styles.chip, on && styles.chipOn, error && !value && styles.chipErr]}>
            <Text style={[styles.chipT, on && styles.chipTOn]}>{o.label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

export function Segments({options, value, onChange, error}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map(o => {
        const on = value === o.key;
        const tint = on ? colors.periwinkle : '#8A8A8F';
        return (
          <PressScale
            key={o.key}
            to={0.96}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            accessibilityState={{selected: on}}
            accessibilityLabel={o.summary}
            style={[styles.so, on && styles.soOn, error && !value && styles.chipErr]}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d={o.icon} stroke={tint} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Text style={[styles.soT, on && styles.soTOn]}>{o.label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grp: {gap: 14},
  gh: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: ls(0.12, 11), textTransform: 'uppercase', color: colors.label},
  field: {gap: 7},
  lbl: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.text},
  opt: {fontFamily: fonts.medium, color: '#8A8A8F'},
  hint: {fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: '#8A8A8F'},
  inp: {flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#141416', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)'},
  ta: {height: undefined, minHeight: 92, paddingVertical: 12, alignItems: 'flex-start'},
  focus: {borderColor: colors.periwinkle},
  err: {borderColor: '#FF8A80'},
  errT: {fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: '#FF8A80'},
  pre: {fontFamily: fonts.bold, fontSize: 14, color: colors.label, paddingRight: 10, borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.12)'},
  input: {flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, color: colors.white, fontFamily: fonts.regular, fontSize: 14},
  inputTa: {height: undefined, minHeight: 66, lineHeight: 20},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {height: 38, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(255,255,255,0.03)'},
  chipOn: {backgroundColor: colors.ink, borderColor: colors.ink},
  chipErr: {borderColor: 'rgba(255,138,128,0.6)'},
  chipT: {fontFamily: fonts.semibold, fontSize: 13, color: '#D4D4D8'},
  chipTOn: {color: colors.onInk},
  seg: {flexDirection: 'row', gap: 8},
  so: {flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: '#141416'},
  soOn: {borderColor: colors.periwinkle, backgroundColor: 'rgba(159,180,255,0.12)'},
  soT: {fontFamily: fonts.bold, fontSize: 12.5, color: '#D4D4D8'},
  soTOn: {color: colors.white},
});
