import React, {useCallback, useMemo, useState} from 'react';
import {ActivityIndicator, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown, LinearTransition} from 'react-native-reanimated';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {ConfirmDialog, GlassCard, Header, Icon, PressScale, Screen, Text, colors, fonts, radii, spacing, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {timeAgo} from '@utils/time';
import {deleteNotification, deleteReadNotifications, fetchNotifications, groupLabel, markAllRead, markRead} from '../api';
import {linkFor, withRestored} from '../logic';
import {useReconnect} from '@hooks/useReconnect';

const CAT = {
  payout: {label: 'Payout', icon: 'cash', tint: 'pay'},
  booking: {label: 'Booking', icon: 'calendar', tint: null},
  update: {label: 'Update', icon: 'sun', tint: 'upd'},
  offer: {label: 'Offer', icon: 'tag', tint: null},
};

const FILTERS = [
  ['all', 'All'],
  ['unread', 'Unread'],
  ['read', 'Read'],
  ['updates', 'Updates'],
];

const EMPTY = {
  all: ['You’re all caught up', 'New notifications will show up here.'],
  unread: ['No unread notifications', 'You’ve read everything. Nice!'],
  read: ['Nothing read yet', 'Notifications you open will move here.'],
  updates: ['No updates right now', 'Property and app updates will appear here.'],
};

/** Where tapping a notification goes: same rules as the old screen. */
function useOpenNotification() {
  const nav = useNavigation();
  const {verified, ownedProperties} = useSession();
  return n => {
    const r = n.raw;
    const link = linkFor(r, Platform.OS);
    switch (r.relatedTo) {
      case 'newsletter':
        return link && Linking.openURL(link);
      case 'FRACSPACE ABODE-I':
      case 'FRACSPACE ABODE-II': {
        if (!verified) {
          return;
        }
        const owned = ownedProperties.find(p => p?.propertyDetails?.name === r.relatedTo);
        return nav.navigate('Dashboard', {ownedProDetails: owned});
      }
      case 'Stories':
        return nav.navigate('Blogs', {Blogfor: 'VaranasiBlog'});
      case 'Wallet':
        return openWallet(nav);
      case 'appUpdate':
        return link && Linking.openURL(link);
      case 'inAppNav':
        return r.screen === 'WalletAmount' ? openWallet(nav) : r.screen && nav.navigate(r.screen);
      case 'fractionPurchase':
        // Purchase journey (payment request, received, documents, fractions
        // added): My purchase, not the button's link (guide, Push notifications).
        return nav.navigate('MyPurchase');
      default:
        return link && Linking.openURL(link);
    }
  };
}

/** The Wallet tab, so unverified customers get KYC there, not an empty wallet. */
const openWallet = nav => nav.navigate('BottomNavigations', {screen: 'VerificationOrWallet'});

function Item({n, onOpen, onDelete, first}) {
  const c = CAT[n.category];
  return (
    <Animated.View
      entering={FadeInDown.duration(400)}
      layout={LinearTransition.duration(250)}
      style={[styles.item, !first && styles.divider, n.unread && styles.unread]}>
      {n.unread && <View style={styles.dot} accessibilityLabel="Unread" />}
      <Pressable style={styles.main} onPress={() => onOpen(n)} accessibilityRole="button" accessibilityLabel={n.title}>
        <View style={[styles.ic, c.tint && styles[c.tint]]}>
          <Icon name={c.icon} size={18} color={c.tint === 'pay' ? colors.positiveBright : c.tint === 'upd' ? colors.periwinkle : colors.textMuted} />
        </View>
        <View style={styles.flex}>
          <View style={styles.r1}>
            <Text style={[styles.title, !n.unread && styles.titleRead]} numberOfLines={1}>
              {n.title}
            </Text>
            <Text style={styles.time}>{timeAgo(n.at)}</Text>
          </View>
          {n.body ? <Text style={styles.body}>{n.body}</Text> : null}
          <Text style={styles.cat}>{c.label}</Text>
        </View>
      </Pressable>
      {/* `.nfx`: delete for this user only. */}
      <Pressable onPress={() => onDelete(n)} accessibilityRole="button" accessibilityLabel="Delete notification" hitSlop={4} style={({pressed}) => [styles.del, pressed && styles.delOn]}>
        {({pressed}) => <Icon name="trash" size={16} color={pressed ? '#FF8A7E' : '#7E7E84'} />}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Notifications: filter chips, Today / Earlier groups, read all, delete one
 * and "Delete all read" (board `.nfx` / `.nfclr`; the bulk delete asks
 * first). Deletes hide the
 * notification for this user only (21 Dec 2026). Rows go at once and come
 * back with a toast if the call fails. The Home bell re-checks the unread
 * count when Home is focused again.
 */
export function NotificationsScreen() {
  const toast = useToast();
  const {ownedProperties} = useSession();
  const open = useOpenNotification();
  const [items, setItems] = useState(null); // null = loading
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [askClear, setAskClear] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await fetchNotifications(ownedProperties));
      setError(false);
    } catch (e) {
      setError(true);
      setItems(prev => prev ?? []);
    }
  }, [ownedProperties]);

  // Refetch on focus, like the old screen.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useReconnect(load); // back online: reload what failed offline

  const list = items ?? [];
  const unread = list.filter(n => n.unread);
  const read = list.filter(n => !n.unread);
  const updates = list.filter(n => n.category === 'update');
  const shown = filter === 'unread' ? unread : filter === 'read' ? read : filter === 'updates' ? updates : list;

  const groups = useMemo(() => {
    const g = {Today: [], Earlier: []};
    shown.forEach(n => g[groupLabel(n.at)].push(n));
    return Object.entries(g).filter(([, v]) => v.length);
  }, [shown]);

  const setUnread = (ids, value) => setItems(prev => prev.map(n => (ids.includes(n.id) ? {...n, unread: value} : n)));

  const onOpen = n => {
    if (n.unread) {
      setUnread([n.id], false);
      markRead(n.id).catch(() => setUnread([n.id], true));
    }
    open(n);
  };

  const readAll = () => {
    const ids = unread.map(n => n.id);
    if (!ids.length) {
      return;
    }
    setUnread(ids, false);
    toast('All marked as read');
    markAllRead().catch(() => {
      toast('Couldn’t mark all as read. Try again.');
      load();
    });
  };

  const onDelete = n => {
    setItems(prev => prev.filter(x => x.id !== n.id));
    deleteNotification(n.id)
      .then(() => toast('Notification deleted'))
      .catch(() => {
        setItems(prev => withRestored(prev, [n]));
        toast('Couldn’t delete. Try again.');
      });
  };

  const clearRead = () => {
    setAskClear(false);
    const gone = read;
    if (!gone.length) {
      return;
    }
    setItems(prev => prev.filter(n => n.unread));
    deleteReadNotifications()
      .then(() => {
        toast('Read notifications deleted');
        load();
      })
      .catch(() => {
        setItems(prev => withRestored(prev, gone));
        toast('Couldn’t delete. Try again.');
      });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const readAllBtn = (
    <PressScale to={0.94} onPress={readAll} disabled={!unread.length} accessibilityRole="button" style={[styles.mr, !unread.length && styles.mrOff]}>
      <Text style={styles.mrText}>Read all</Text>
    </PressScale>
  );

  return (
    <Screen withTabBar={false} header={<Header title="Notifications" back right={readAllBtn} />}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map(([k, l]) => {
            const on = filter === k;
            const n = k === 'all' ? list.length : k === 'unread' ? unread.length : k === 'read' ? read.length : updates.length;
            return (
              <PressScale key={k} to={0.94} onPress={() => setFilter(k)} accessibilityRole="tab" accessibilityState={{selected: on}}>
                <View style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{l}</Text>
                  {n > 0 && (
                    <View style={[styles.count, on && styles.countOn]}>
                      <Text style={[styles.countText, on && styles.countTextOn]}>{n}</Text>
                    </View>
                  )}
                </View>
              </PressScale>
            );
          })}
        </ScrollView>
      </View>

      {items === null ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}>
          {groups.map(([label, ns]) => (
            <View key={label} style={styles.group}>
              <Text variant="label" style={styles.groupLabel}>
                {label}
              </Text>
              <GlassCard radius={20} inset>
                {ns.map((n, i) => (
                  <Item key={n.id} n={n} first={i === 0} onOpen={onOpen} onDelete={onDelete} />
                ))}
              </GlassCard>
            </View>
          ))}

          {groups.length === 0 && (
            <GlassCard radius={20} style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Icon name="bell" size={26} color={colors.periwinkle} />
              </View>
              <Text style={styles.emptyTitle}>{error ? 'Couldn’t load notifications' : EMPTY[filter][0]}</Text>
              <Text style={styles.emptyText}>{error ? 'Pull down to try again.' : EMPTY[filter][1]}</Text>
            </GlassCard>
          )}

          {read.length > 0 && (
            <View style={styles.clrWrap}>
              <PressScale to={0.95} onPress={() => setAskClear(true)} accessibilityRole="button">
                {/* `.nfclr` */}
                <View style={styles.clr}>
                  <Icon name="trash" size={16} color="#A2A2A2" />
                  <Text style={styles.clrText}>Delete all read</Text>
                </View>
              </PressScale>
            </View>
          )}
        </ScrollView>
      )}
      <ConfirmDialog
        visible={askClear}
        icon={<Icon name="trash" size={22} color="#FF8A7E" />}
        title="Delete all read notifications?"
        message="This removes them from your list. You can’t undo this."
        cancelLabel="Cancel"
        confirmLabel="Delete"
        onCancel={() => setAskClear(false)}
        onConfirm={clearRead}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  loading: {marginTop: 60},
  scroll: {paddingBottom: 60},
  mr: {height: 32, paddingHorizontal: 12, borderRadius: radii.pill, justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.1)', borderWidth: 1, borderColor: 'rgba(159,180,255,0.22)'},
  mrOff: {opacity: 0.35},
  mrText: {fontFamily: fonts.bold, fontSize: 12, color: colors.periwinkle},
  filters: {gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 8, paddingBottom: 4},
  chip: {
    height: 34,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.glassMid,
    borderWidth: 1,
    borderColor: colors.whiteA(0.1),
  },
  chipOn: {backgroundColor: colors.ink, borderColor: colors.ink},
  chipText: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.textMuted},
  chipTextOn: {color: colors.onInk},
  count: {minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.whiteA(0.1)},
  countOn: {backgroundColor: colors.bg},
  countText: {fontFamily: fonts.bold, fontSize: 10.5, color: colors.textMuted},
  countTextOn: {color: colors.ink},
  group: {paddingHorizontal: spacing.gutter, paddingTop: 18},
  groupLabel: {marginBottom: 8},
  item: {flexDirection: 'row', alignItems: 'stretch'},
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  unread: {backgroundColor: 'rgba(159,180,255,0.05)'},
  dot: {position: 'absolute', left: 6, top: 24, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.periwinkle, zIndex: 1},
  main: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, paddingLeft: 14, paddingRight: 4},
  ic: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.whiteA(0.06),
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  pay: {backgroundColor: 'rgba(110,231,160,0.08)', borderColor: 'rgba(110,231,160,0.18)'},
  upd: {backgroundColor: 'rgba(159,180,255,0.08)', borderColor: 'rgba(159,180,255,0.2)'},
  r1: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  title: {flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  titleRead: {fontFamily: fonts.semibold, color: colors.textSoft},
  time: {fontFamily: fonts.regular, fontSize: 11, color: '#8E8E93'},
  body: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.label, marginTop: 3},
  cat: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1, color: '#7E7E84', marginTop: 6, textTransform: 'uppercase'},
  del: {width: 44, alignItems: 'center', justifyContent: 'center'},
  delOn: {backgroundColor: 'rgba(255,120,110,0.06)'},
  clrWrap: {alignItems: 'center', paddingTop: 18, paddingHorizontal: spacing.gutter},
  clr: {flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 16, borderRadius: radii.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)'},
  clrText: {fontFamily: fonts.bold, fontSize: 12.5, color: '#A2A2A2'},
  empty: {marginHorizontal: spacing.gutter, marginTop: 40, paddingVertical: 34, paddingHorizontal: 20, alignItems: 'center', gap: 6},
  emptyIcon: {width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.1)', marginBottom: 6},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  emptyText: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label, textAlign: 'center'},
});
