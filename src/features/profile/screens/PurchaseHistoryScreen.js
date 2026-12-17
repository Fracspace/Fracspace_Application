import React, {useCallback, useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, Image, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown, useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useFocusEffect} from '@react-navigation/native';
import {useSelector} from 'react-redux';
import {Button, ConfirmDialog, GlassCard, Header, Icon, Pill, Screen, Text, colors, fonts, radii, spacing, useLoop, useToast} from '@ui';
import {inr} from '@utils/money';
import {getUnpaidFracBookings} from '@features/book';
import {cancelBooking, fetchBookings} from '../purchases';
import {UnpaidFracs} from '../components/UnpaidFracs';
import {useReconnect} from '@hooks/useReconnect';

const FILTERS = [
  ['all', 'All'],
  ['action', 'Needs action'],
  ['progress', 'In progress'],
  ['done', 'Allotted'],
];
const TONE = {
  ok: ['rgba(110,231,160,0.12)', colors.positiveBright],
  bad: ['rgba(255,120,110,0.12)', colors.negative],
  warn: ['rgba(242,184,92,0.12)', colors.goldDeep],
  neutral: ['rgba(245,245,247,0.12)', colors.ink],
};
const PILL = {
  ok: ['rgba(110,231,160,0.1)', colors.positiveBright],
  fail: ['rgba(255,120,110,0.12)', colors.negative],
  proc: ['rgba(242,184,92,0.12)', colors.goldDeep],
  due: ['rgba(242,184,92,0.12)', colors.goldDeep],
  wait: [colors.whiteA(0.06), colors.label],
};

function Spinner() {
  const p = useLoop(1600);
  const a = useAnimatedStyle(() => ({transform: [{rotate: `${p.value * 360}deg`}]}));
  return (
    <Animated.View style={a}>
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
        <Path d="M12 3a9 9 0 1 1-9 9" stroke={colors.goldDeep} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

function StepIcon({state}) {
  if (state === 'ok') {
    return (
      <View style={[styles.si, styles.siOk]}>
        <Icon name="check" size={14} color={colors.onInk} strokeWidth={3} />
      </View>
    );
  }
  if (state === 'fail') {
    return (
      <View style={[styles.si, styles.siFail]}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path d="M7 7l10 10M17 7 7 17" stroke="#FF8A7E" strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      </View>
    );
  }
  if (state === 'proc') {
    return (
      <View style={[styles.si, styles.siProc]}>
        <Spinner />
      </View>
    );
  }
  if (state === 'due') {
    return (
      <View style={[styles.si, styles.siProc]}>
        <Text style={styles.siDue}>₹</Text>
      </View>
    );
  }
  return <View style={[styles.si, styles.siWait]} />;
}

const initialsOf = n =>
  String(n)
    .split(/\s+/)
    .slice(0, 3)
    .map(w => w[0] || '')
    .join('')
    .toUpperCase();

function BookingCard({c, listing, i, onCancel}) {
  const [bg, fg] = TONE[c.badge.tone];
  // propertyImage from the booking; the listing's photo for older records.
  const image = c.image || listing?.image?.Image1 || null;
  return (
    <Animated.View entering={FadeInDown.delay(i * 60).duration(500)}>
      <GlassCard inset>
        <View style={styles.bkh}>
          <View style={styles.thumb}>
            {image ? (
              <Image source={{uri: image}} style={StyleSheet.absoluteFill} />
            ) : (
              <LinearGradient colors={['#1E3A4A', '#10202A']} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={[StyleSheet.absoluteFill, styles.center]}>
                <Text style={styles.initials}>{initialsOf(c.name)}</Text>
              </LinearGradient>
            )}
          </View>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={2}>
              {c.name}
            </Text>
            <Text variant="caption" numberOfLines={2}>
              {[c.location, c.fracs, c.fracValue && `Frac value ${c.fracValue}`].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View style={[styles.badge, {backgroundColor: bg}]}>
            <Text style={[styles.badgeText, {color: fg}]}>{c.badge.label}</Text>
          </View>
        </View>
        <View style={styles.tl}>
          {c.steps.map((s, k) => {
            const [pb, pf] = PILL[s.state] || PILL.wait;
            return (
              <View key={s.title} style={[styles.step, k > 0 && styles.stepDiv]}>
                {k < c.steps.length - 1 && <View style={styles.connector} />}
                <StepIcon state={s.state} />
                <View style={styles.flex}>
                  <View style={styles.stepTop}>
                    <Text style={[styles.stepTitle, s.state === 'wait' && styles.stepWait]}>{s.title}</Text>
                    {s.amountKey && c.amount ? <Text style={styles.stepAmt}>{inr(c.amount)}</Text> : null}
                  </View>
                  <View style={[styles.spill, {backgroundColor: pb}]}>
                    <Text style={[styles.spillText, {color: pf}]}>{s.pill}</Text>
                  </View>
                  {s.note ? (
                    <Text variant="caption" style={styles.note}>
                      {s.note}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
        {c.canCancel && (
          <View style={styles.cancel}>
            <Button variant="ghost" size="sm" title="Cancel booking" onPress={() => onCancel(c)} />
            <Text variant="caption" style={styles.cancelNote}>
              Free cancellation ends in {c.cancelDays} day{c.cancelDays === 1 ? '' : 's'}. Platform fee is non-refundable.
            </Text>
          </View>
        )}
      </GlassCard>
    </Animated.View>
  );
}

const Gap = () => <View style={styles.gap} />;

/** Purchase history (PurchaseHistoryV2B + legacy cancel). Route: BookingHistory. */
export function PurchaseHistoryScreen() {
  const toast = useToast();
  const allRaw = useSelector(s => s.home?.AllProperties);
  const byId = useMemo(() => new Map((allRaw || []).map(p => [p._id, p])), [allRaw]);
  const [cards, setCards] = useState(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  // In-app frac bookings not paid yet (this list only has confirmed ones).
  const [unpaid, setUnpaid] = useState([]);

  const load = useCallback(async () => {
    getUnpaidFracBookings().then(setUnpaid);
    try {
      setCards(await fetchBookings());
      setError(false);
    } catch (e) {
      setError(true);
      setCards(prev => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useReconnect(load); // back online: reload what failed offline

  const list = cards ?? [];
  const counts = {total: list.length, done: list.filter(c => c.group === 'done').length, action: list.filter(c => c.group === 'action').length};
  const shown = filter === 'all' ? list : list.filter(c => c.group === filter);

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      toast(await cancelBooking(toCancel), {duration: 2500});
      setToCancel(null);
      load();
    } catch (e) {
      toast(e.message);
    } finally {
      setCancelling(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen withTabBar={false} header={<Header title="Purchase history" back />}>
      {cards === null ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : list.length === 0 ? (
        <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}>
          <View style={styles.unpaidOnly}>
            <UnpaidFracs items={unpaid} />
          </View>
          <GlassCard style={styles.emptyAll}>
            <Text style={styles.emptyTitle}>{error ? 'Couldn’t load your bookings' : 'No bookings yet'}</Text>
            <Text variant="caption" center>
              {error ? 'Pull down to try again.' : 'Frac bookings you make will show up here.'}
            </Text>
          </GlassCard>
        </ScrollView>
      ) : (
        // Virtualised: accounts can have hundreds of bookings (436 on a test
        // account), and rendering them all at once kept the spinner up for ages.
        <FlatList
          data={shown}
          keyExtractor={c => String(c.id)}
          renderItem={({item, index}) => <BookingCard c={item} i={Math.min(index, 4)} listing={byId.get(item.propertyId)} onCancel={setToCancel} />}
          ItemSeparatorComponent={Gap}
          initialNumToRender={4}
          windowSize={7}
          maxToRenderPerBatch={6}
          removeClippedSubviews
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}
          ListHeaderComponent={
            <View style={styles.listHead}>
              <Animated.View entering={FadeInDown.duration(800)} style={styles.sum}>
                {[
                  [counts.total, 'Bookings'],
                  [counts.done, 'Allotted'],
                  [counts.action, 'Need action'],
                ].map(([v, l], k) => (
                  <View key={l} style={[styles.sumCell, k > 0 && styles.sumDiv]}>
                    <Text style={[styles.sumVal, k === 2 && v > 0 && styles.sumWarn]}>{v}</Text>
                    <Text variant="caption" style={styles.sumLabel}>
                      {l}
                    </Text>
                  </View>
                ))}
              </Animated.View>
              <View style={styles.unpaid}>
                <UnpaidFracs items={unpaid} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {FILTERS.map(([k, l]) => (
                  <Pill key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />
                ))}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            <GlassCard style={styles.empty}>
              <Text style={styles.emptyTitle}>Nothing here yet</Text>
              <Text variant="caption" center>
                Bookings in this stage will appear here.
              </Text>
            </GlassCard>
          }
        />
      )}
      <ConfirmDialog
        visible={!!toCancel}
        title="Cancel this booking?"
        message={toCancel ? `Cancel your booking for ${toCancel.name}? The platform fee is non-refundable.` : ''}
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        busy={cancelling}
        onCancel={() => setToCancel(null)}
        onConfirm={confirmCancel}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  center: {alignItems: 'center', justifyContent: 'center'},
  scroll: {paddingHorizontal: spacing.gutter, paddingBottom: 60},
  listHead: {marginHorizontal: -spacing.gutter, paddingBottom: 14},
  gap: {height: 14},
  loading: {marginTop: 60},
  sum: {flexDirection: 'row', marginTop: 8, marginHorizontal: spacing.gutter, borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  sumCell: {flex: 1, padding: 14, alignItems: 'center'},
  sumDiv: {borderLeftWidth: 1, borderLeftColor: colors.hairline},
  sumVal: {fontFamily: fonts.extrabold, fontSize: 20, color: colors.white},
  sumWarn: {color: colors.negative},
  sumLabel: {fontSize: 11, marginTop: 2},
  unpaid: {paddingHorizontal: spacing.gutter},
  unpaidOnly: {paddingHorizontal: spacing.gutter},
  chips: {gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 16},
  bkh: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline},
  thumb: {width: 48, height: 48, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.bgRaised},
  initials: {fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 0.72, color: '#9FD3E8'},
  name: {fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 19, color: colors.white},
  badge: {height: 24, paddingHorizontal: 9, borderRadius: 8, justifyContent: 'center', maxWidth: 120},
  badgeText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 0.6},
  tl: {paddingVertical: 6, paddingHorizontal: 16},
  step: {flexDirection: 'row', gap: 14, paddingVertical: 12},
  stepDiv: {borderTopWidth: 1, borderTopColor: colors.whiteA(0.05)},
  connector: {position: 'absolute', left: 13, top: 42, bottom: -12, width: 2, borderLeftWidth: 2, borderStyle: 'dotted', borderLeftColor: colors.whiteA(0.18)},
  si: {width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center'},
  siOk: {backgroundColor: colors.ink},
  siFail: {backgroundColor: 'rgba(255,120,110,0.14)', borderWidth: 1, borderColor: 'rgba(255,120,110,0.6)'},
  siProc: {backgroundColor: 'rgba(242,184,92,0.12)', borderWidth: 1, borderColor: 'rgba(242,184,92,0.6)'},
  siDue: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.goldDeep},
  siWait: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.whiteA(0.22)},
  stepTop: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  stepTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  stepWait: {color: colors.navText},
  stepAmt: {fontFamily: fonts.semibold, fontSize: 12, color: colors.muted},
  spill: {alignSelf: 'flex-start', height: 22, paddingHorizontal: 9, borderRadius: radii.pill, justifyContent: 'center', marginTop: 6},
  spillText: {fontFamily: fonts.bold, fontSize: 10.5},
  note: {lineHeight: 17, marginTop: 6},
  cancel: {gap: 8, paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4},
  cancelNote: {fontSize: 11},
  empty: {padding: 28, alignItems: 'center', gap: 6},
  emptyAll: {margin: spacing.gutter, marginTop: 40, padding: 28, alignItems: 'center', gap: 6},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
});
