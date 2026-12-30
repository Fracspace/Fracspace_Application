// The "Sign your agreement" card on My purchase (guide "One purchase", 4.4),
// built like the payment request card. `card` comes from signCard(); the
// texts are the backend's. While the page has just closed, `confirming`
// replaces the button with "We're confirming your signature".
import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, GlassCard, Icon, Text, colors, fonts} from '@ui';
import {SIGN_TEXT} from '../logic';
import {Eyebrow, J} from './parts';

const TONES = {
  blue: {bg: 'rgba(159,180,255,0.12)', fg: J.blue},
  green: {bg: 'rgba(110,231,160,0.12)', fg: J.green},
  amber: {bg: 'rgba(242,184,92,0.12)', fg: J.amber},
};

/** `card` {label, title, text, button, tone}; `onSign()` opens the page; `opening` while it is being read. */
export function SignCard({card, confirming, opening, onSign, style}) {
  if (!card) {
    return null;
  }
  const tone = TONES[card.tone] || TONES.blue;
  return (
    <GlassCard radius={20} style={[s.card, style]}>
      <View style={s.head}>
        <Eyebrow>{SIGN_TEXT.eyebrow}</Eyebrow>
        {card.label ? (
          <View style={[s.pill, {backgroundColor: tone.bg}]}>
            <Text style={[s.pillT, {color: tone.fg}]}>{card.label}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.title}>{card.title}</Text>
      {card.text ? <Text style={s.text}>{card.text}</Text> : null}
      {confirming ? (
        <View style={s.wait} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={J.amber} />
          <Text style={s.waitT}>{SIGN_TEXT.confirming}</Text>
        </View>
      ) : card.button ? (
        <Button
          title={card.button}
          variant="block"
          onPress={onSign}
          loading={opening}
          disabled={opening}
          style={s.cta}
          icon={<Icon name="arrowRight" size={16} color={colors.onInk} />}
        />
      ) : null}
    </GlassCard>
  );
}

const s = StyleSheet.create({
  card: {padding: 16, marginTop: 16},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  pill: {height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center'},
  pillT: {fontFamily: fonts.bold, fontSize: 11},
  title: {marginTop: 10, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.white},
  text: {marginTop: 4, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textMuted},
  cta: {marginTop: 14},
  wait: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.whiteA(0.1)},
  waitT: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: J.amber},
});
