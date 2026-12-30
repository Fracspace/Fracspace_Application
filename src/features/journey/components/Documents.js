// The last two steps on My purchase (guide, Stage 6, live 28 Dec 2026):
// ownership documents (list, open, "I have received my documents") and the
// fractions added to the portfolio. Drawn from documents.state and
// ownership.state; the texts are shown as sent.
import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Button, GlassCard, Icon, Text, colors, fonts, radii, ls} from '@ui';
import {dayLabel, fileLine} from '../logic';
import {Eyebrow, J} from './parts';

export const DOC_TEXT = {
  title: 'OWNERSHIP DOCUMENTS',
  confirm: 'I have received my documents',
  newDot: 'New',
  owned: 'IN YOUR PORTFOLIO',
  fractions: n => `${n} ${n === 1 ? 'fraction' : 'fractions'} added`,
  addedOn: d => `Added ${d}`,
  view: 'View in portfolio',
};

/**
 * documents: preparing / ready / acknowledged get a card; locked (and a
 * state the app doesn't know, cleaned to locked) is left to the step list.
 * `onOpen(item)` opens one document, `onConfirm()` returns a promise and
 * `error` is the last confirm error's message.
 */
export function DocumentsCard({docs, label, onOpen, onConfirm, busy, error}) {
  if (!docs || docs.state === 'locked') {
    return null;
  }
  const done = docs.state === 'acknowledged';
  return (
    <GlassCard radius={22} style={d.card}>
      <View style={d.head}>
        <Eyebrow>{label ? label.toUpperCase() : DOC_TEXT.title}</Eyebrow>
        {docs.stateLabel ? (
          <View style={[d.pill, done && d.pillG]}>
            <Text style={[d.pillT, done && {color: J.green}]}>{docs.stateLabel}</Text>
          </View>
        ) : null}
      </View>
      {docs.state === 'preparing' ? (
        // A still clock, as on the payment check: preparing takes days, and a spinner looks stuck.
        <View style={d.wait}>
          <View style={d.waitIc}>
            <Icon name="clock" size={16} color={J.amber} />
          </View>
          {docs.message ? <Text style={[d.msg, d.flex]}>{docs.message}</Text> : null}
        </View>
      ) : docs.message ? (
        <Text style={d.msg}>{docs.message}</Text>
      ) : null}

      {docs.items.length ? (
        <View style={d.list}>
          {docs.items.map((it, i) => (
            <DocRow key={it.id} item={it} first={i === 0} onPress={() => onOpen(it)} />
          ))}
        </View>
      ) : null}
      {docs.items.length && docs.signingLabel ? <Text style={d.sign}>{docs.signingLabel}</Text> : null}

      {docs.canAcknowledge ? (
        <View style={d.cta}>
          <Button title={DOC_TEXT.confirm} variant="block" onPress={onConfirm} loading={busy} disabled={busy} icon={<Icon name="check" size={16} color={colors.onInk} />} />
          {error ? <Text style={d.err}>{error}</Text> : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

function DocRow({item, first, onPress}) {
  const image = item.fileType === 'jpg' || item.fileType === 'png';
  const sub = fileLine(item);
  return (
    <Pressable
      onPress={onPress}
      style={({pressed}) => [d.row, !first && d.rowLine, pressed && d.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[item.title, item.statusLabel, sub, !item.opened ? DOC_TEXT.newDot : null].filter(Boolean).join('. ')}>
      <View style={d.ic}>
        <Icon name={image ? 'image' : 'document'} size={18} color={J.blue} />
        {!item.opened ? <View style={d.dot} /> : null}
      </View>
      <View style={d.flex}>
        <Text style={d.t} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={d.subRow}>
          {sub ? <Text style={d.s}>{sub}</Text> : null}
          {item.statusLabel ? (
            <View style={[d.tag, item.signed && d.tagG]}>
              <Text style={[d.tagT, item.signed && {color: J.green}]}>{item.statusLabel}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Icon name="chevronRight" size={16} color={colors.label} />
    </Pressable>
  );
}

/**
 * ownership.state `added`: the fractions are in the portfolio, with a button
 * to the holding when there is one (test accounts have none). `detail` is the
 * ownership step's own line ("1 fraction added") when sent.
 */
export function OwnershipCard({own, detail, onView, opening}) {
  if (!own || own.state !== 'added') {
    return null;
  }
  const line = detail || (own.fractions != null ? DOC_TEXT.fractions(own.fractions) : null);
  const on = own.addedAt ? DOC_TEXT.addedOn(dayLabel(own.addedAt)) : null;
  return (
    <GlassCard radius={22} style={d.card}>
      <Eyebrow>{DOC_TEXT.owned}</Eyebrow>
      <View style={d.own}>
        <View style={[d.ic, d.icG]}>
          <Icon name="check" size={18} color={J.green} />
        </View>
        <View style={d.flex}>
          {line ? <Text style={d.t}>{line}</Text> : null}
          {on ? <Text style={d.s}>{on}</Text> : null}
        </View>
      </View>
      {own.holdingId ? (
        <Button title={DOC_TEXT.view} variant="ghost" onPress={onView} loading={opening} disabled={opening} style={d.cta} icon={<Icon name="arrowRight" size={16} color={colors.white} />} />
      ) : null}
    </GlassCard>
  );
}

const d = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  card: {padding: 16, marginTop: 16},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  pill: {height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  pillG: {backgroundColor: 'rgba(110,231,160,0.12)'},
  pillT: {fontFamily: fonts.bold, fontSize: 11, color: J.blue},
  msg: {marginTop: 10, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textMuted},
  wait: {flexDirection: 'row', alignItems: 'flex-start', gap: 12},
  waitIc: {width: 32, height: 32, borderRadius: 16, marginTop: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.14)'},
  list: {marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12},
  rowLine: {borderTopWidth: 1, borderTopColor: colors.hairline},
  pressed: {backgroundColor: colors.whiteA(0.04)},
  ic: {width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  icG: {backgroundColor: 'rgba(110,231,160,0.12)'},
  dot: {position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: J.amber},
  t: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  subRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 3},
  s: {fontFamily: fonts.medium, fontSize: 11, color: J.hint},
  tag: {height: 20, paddingHorizontal: 7, borderRadius: radii.pill, justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.12)'},
  tagG: {backgroundColor: 'rgba(110,231,160,0.12)'},
  tagT: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.04, 9.5), color: J.amber},
  sign: {marginTop: 10, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: J.hint},
  cta: {marginTop: 14},
  err: {marginTop: 8, fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: J.error, textAlign: 'center'},
  own: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12},
});
