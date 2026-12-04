import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeInUp} from 'react-native-reanimated';
import {GlassCard, Icon, Text, colors, fonts, radii} from '@ui';
import {inr} from '@utils/money';

const FILTERS = [
  ['withdrawal', 'Withdrawal history'],
  ['deposit', 'Payout history'],
];

const TONES = {
  ok: {bg: 'rgba(110,231,160,0.1)', fg: colors.positiveBright},
  wait: {bg: 'rgba(167,167,167,0.12)', fg: '#A7A7A7'},
  bad: {bg: 'rgba(255,154,142,0.12)', fg: colors.negative},
};

function Chip({c}) {
  if (!c) {
    return null;
  }
  const t = TONES[c.tone];
  return (
    <View style={[styles.chip, {backgroundColor: t.bg}]}>
      <Text style={[styles.chipText, {color: t.fg}]}>{c.label}</Text>
    </View>
  );
}

function Row({item, onPress}) {
  const body = (
    <View style={styles.row}>
      <View style={styles.between}>
        <Text style={styles.type}>{item.type}</Text>
        <Text style={[styles.amount, item.type === 'Withdrawal' && styles.amountOut]}>{inr(item.amount)}</Text>
      </View>
      <View style={[styles.between, styles.mt8]}>
        <View style={styles.meta}>
          <Text variant="caption">Status</Text>
          <Chip c={item.status} />
        </View>
        {item.stage && (
          <View style={styles.meta}>
            <Text variant="caption">Stage</Text>
            <Chip c={item.stage} />
          </View>
        )}
      </View>
      <View style={[styles.between, styles.mt10]}>
        <Text style={styles.when}>{item.date}</Text>
        <Text style={styles.when}>{item.time}</Text>
      </View>
      {item.account || item.note ? (
        <View style={styles.noteBox}>
          {item.account ? <Text style={styles.account}>To {item.account}</Text> : null}
          {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}
        </View>
      ) : null}
    </View>
  );
  // Withdrawal rows open the legacy detail screen (timeline), like the old wallet.
  if (!onPress || item.concert || item.type !== 'Withdrawal') {
    return body;
  }
  return (
    <Pressable onPress={() => onPress(item)} accessibilityRole="button" accessibilityLabel={`${item.type} ${inr(item.amount)} on ${item.date}`} style={({pressed}) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

/** History tab: Withdrawal / Payout filter, rows grouped by day. */
export function HistoryList({groupsFor, onOpen}) {
  const [filter, setFilter] = useState('withdrawal');
  const [open, setOpen] = useState(false);
  const groups = groupsFor(filter);
  const label = FILTERS.find(f => f[0] === filter)[1];

  return (
    <View>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{expanded: open}}>
        <GlassCard radius={16} style={styles.dd}>
          <Text style={styles.ddText}>{label}</Text>
          <View style={open && styles.flip}>
            <Icon name="chevronDown" size={16} color={colors.white} strokeWidth={2.4} />
          </View>
        </GlassCard>
      </Pressable>
      {open && (
        <Animated.View entering={FadeInUp.duration(300)} style={styles.ddl}>
          {FILTERS.map(([k, l], i) => (
            <Pressable
              key={k}
              style={[styles.ddItem, i > 0 && styles.divider]}
              onPress={() => {
                setFilter(k);
                setOpen(false);
              }}
              accessibilityRole="menuitem"
              accessibilityState={{selected: filter === k}}>
              <Text style={styles.ddItemText}>{l}</Text>
              {filter === k && <Icon name="check" size={14} color={colors.white} />}
            </Pressable>
          ))}
        </Animated.View>
      )}

      {groups.length === 0 ? (
        <GlassCard radius={20} style={styles.empty}>
          <Text style={styles.emptyTitle}>{filter === 'withdrawal' ? 'No withdrawals yet' : 'No payouts yet'}</Text>
          <Text variant="caption" center>
            {filter === 'withdrawal' ? 'Money you withdraw to your bank will show up here.' : 'Rental payouts and credits to your wallet will show up here.'}
          </Text>
        </GlassCard>
      ) : (
        <View style={styles.groups}>
          {groups.map(g => (
            <View key={g.key}>
              <Text variant="label" style={styles.groupLabel}>
                {filter === 'withdrawal' ? 'Withdrawals' : 'Payouts'} · {g.label}
              </Text>
              <GlassCard radius={24} inset>
                {g.items.map((it, i) => (
                  <View key={it.id} style={i > 0 && styles.divider}>
                    <Row item={it} onPress={onOpen} />
                  </View>
                ))}
              </GlassCard>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dd: {height: 50, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  ddText: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  flip: {transform: [{rotate: '180deg'}]},
  ddl: {marginTop: 8, borderRadius: 16, backgroundColor: '#1A191E', borderWidth: 1, borderColor: colors.whiteA(0.1), overflow: 'hidden'},
  ddItem: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16},
  ddItemText: {fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textSoft},
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  groups: {gap: 18, marginTop: 18},
  groupLabel: {marginBottom: 8},
  row: {paddingVertical: 14, paddingHorizontal: 16},
  pressed: {backgroundColor: colors.whiteA(0.03)},
  between: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  mt8: {marginTop: 8},
  mt10: {marginTop: 10},
  type: {fontFamily: fonts.bold, fontSize: 14, color: colors.text},
  amount: {fontFamily: fonts.bold, fontSize: 16, color: colors.positive},
  amountOut: {color: colors.text},
  meta: {flexDirection: 'row', alignItems: 'center', gap: 6},
  chip: {height: 20, paddingHorizontal: 8, borderRadius: radii.pill, justifyContent: 'center'},
  chipText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 0.4},
  when: {fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted},
  noteBox: {marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.borderSoft, gap: 2},
  account: {fontFamily: fonts.semibold, fontSize: 12, lineHeight: 17, color: colors.textSoft},
  noteText: {fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17, color: colors.muted},
  empty: {marginTop: 18, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 6},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
});
