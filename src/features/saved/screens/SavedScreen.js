import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown, FadeOut, LinearTransition, ZoomIn} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Defs, Ellipse, RadialGradient, Stop} from 'react-native-svg';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {BackIcon, Button, GlassCard, Icon, IconButton, Pill, PressScale, Screen, Text, colors, fonts, radii, spacing, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {fetchSaved, unsave} from '../api';
import {useReconnect} from '@hooks/useReconnect';

const ROSE = '#FF5A6E';
const UNDO_MS = 3500;
const CHIPS = [
  ['all', 'All'],
  ['resort', 'Resorts'],
  ['home', 'Homes'],
];
const TILT = [-10, -3, 4, 11];
const LIFT = [0, 10, 16, 6];

/** `.glow`: soft rose light behind the title (CSS blur → radial gradient). */
function Glow() {
  return (
    <Svg width={380} height={320} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="g" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={ROSE} stopOpacity={0.16} />
          <Stop offset="1" stopColor={ROSE} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={190} cy={160} rx={190} ry={160} fill="url(#g)" />
    </Svg>
  );
}

function Thumbs({items}) {
  return (
    <View style={styles.col} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.slice(0, 4).map((p, i) => (
        <Animated.View
          key={p.id}
          entering={ZoomIn.delay(i * 80).springify()}
          style={[styles.ct, {left: i * 22, bottom: LIFT[i], zIndex: i + 1, transform: [{rotate: `${TILT[i]}deg`}]}]}>
          {p.image ? <Image source={{uri: p.image}} style={StyleSheet.absoluteFill} /> : null}
        </Animated.View>
      ))}
    </View>
  );
}

function SavedCard({p, onUnsave, onView}) {
  return (
    <Animated.View entering={FadeInDown.duration(550)} exiting={FadeOut.duration(380)} layout={LinearTransition.duration(300)}>
      <GlassCard inset>
        <View style={styles.photo}>
          {p.image ? <Image source={{uri: p.image}} style={[StyleSheet.absoluteFill, p.soldOut && styles.dim]} resizeMode="cover" /> : null}
          <LinearGradient
            colors={['rgba(17,17,19,0.35)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0.55)']}
            locations={[0, 0.4, 1]}
            style={StyleSheet.absoluteFill}
          />
          {p.city ? <Pill variant="photo" label={p.city} left={<Icon name="pin" size={11} color={colors.white} strokeWidth={2.2} />} style={styles.city} /> : null}
          <PressScale to={0.8} duration={350} onPress={() => onUnsave(p)} accessibilityRole="button" accessibilityLabel={`Remove ${p.name} from saved`} style={styles.heart}>
            <Icon name="heartFilled" size={18} color={ROSE} />
          </PressScale>
          {p.status ? (
            <View style={styles.status}>
              <Text style={styles.statusText}>{p.status}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.cardBody}>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {p.name}
            </Text>
            {p.price ? (
              <Text style={styles.meta}>
                <Text style={styles.metaStrong}>{p.price}</Text> / frac
              </Text>
            ) : null}
          </View>
          <Button title="View" size="sm" onPress={() => onView(p)} icon={<Icon name="arrowRight" size={14} color={colors.onInk} strokeWidth={2.4} />} />
        </View>
      </GlassCard>
    </Animated.View>
  );
}

/** Saved: properties the user hearted, filter chips, remove with undo. */
export function SavedScreen() {
  const nav = useNavigation();
  const toast = useToast();
  const {setGlobalState} = useSession();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  // Removal waits UNDO_MS before calling the backend, so Undo needs no re-add call.
  const pending = useRef(new Map()); // id → timer

  const load = useCallback(async () => {
    try {
      const res = await fetchSaved();
      setItems(res.items.filter(p => !pending.current.has(p.id)));
      setGlobalState?.(s => ({...s, LikeData: res.likedIds}));
      setError(false);
    } catch (e) {
      setError(true);
      setItems(prev => prev ?? []);
    }
  }, [setGlobalState]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useReconnect(load); // back online: reload what failed offline

  const commit = useCallback(
    id => {
      pending.current.delete(id);
      unsave(id)
        .then(() => setGlobalState?.(s => ({...s, LikeData: (s.LikeData || []).filter(x => x !== id)})))
        .catch(() => {
          toast('Couldn’t remove. Try again.');
          load();
        });
    },
    [load, setGlobalState, toast],
  );

  // Leaving the screen: send any removals still waiting on Undo (unmount only).
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => {
    const map = pending.current;
    return () => {
      map.forEach((t, id) => {
        clearTimeout(t);
        commitRef.current(id);
      });
    };
  }, []);

  const onUnsave = p => {
    setItems(prev => prev.filter(x => x.id !== p.id));
    const t = setTimeout(() => commit(p.id), UNDO_MS);
    pending.current.set(p.id, t);
    toast('Removed from saved', {
      duration: UNDO_MS,
      action: {
        label: 'Undo',
        onPress: () => {
          clearTimeout(pending.current.get(p.id));
          pending.current.delete(p.id);
          setItems(prev => [...prev, p]);
        },
      },
    });
  };

  const onView = p => nav.navigate('Property', {details: p.raw, Id: p.id});

  const all = useMemo(() => items ?? [], [items]);
  const shown = useMemo(() => all.filter(p => filter === 'all' || p.kind === filter), [all, filter]);
  const kinds = new Set(all.map(p => p.kind));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen withTabBar={false}>
      <Glow />
      <View style={styles.hd}>
        <IconButton accessibilityLabel="Back" onPress={() => nav.goBack()}>
          <BackIcon />
        </IconButton>
      </View>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}>
        <View style={styles.ttl}>
          <View style={styles.flex}>
            <Text style={styles.h1} accessibilityRole="header">
              Saved
            </Text>
            {items && all.length > 0 ? (
              <Text style={styles.sub}>
                <Text style={styles.subStrong}>{all.length}</Text> {all.length === 1 ? 'property' : 'properties'} you’re keeping an eye on
              </Text>
            ) : null}
          </View>
          {all.length > 0 && <Thumbs items={all} />}
        </View>

        {items === null ? (
          <ActivityIndicator color={colors.text} style={styles.loading} />
        ) : all.length > 0 ? (
          <>
            {kinds.size > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {CHIPS.map(([k, l]) => (
                  <Pill key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />
                ))}
              </ScrollView>
            )}
            <View style={styles.list}>
              {shown.map(p => (
                <SavedCard key={p.id} p={p} onUnsave={onUnsave} onView={onView} />
              ))}
            </View>
          </>
        ) : (
          <View style={styles.empty}>
            <View style={styles.eh}>
              <View style={styles.ehRing} />
              <View style={styles.ehHeart}>
                <Icon name="heart" size={34} color={ROSE} />
              </View>
            </View>
            <Text style={styles.emptyTitle}>{error ? 'Couldn’t load saved' : 'Nothing saved yet'}</Text>
            <Text style={styles.emptyText}>
              {error ? 'Pull down to try again.' : 'Tap the heart on any property to keep it here and come back to it anytime.'}
            </Text>
            {!error && (
              <Button
                title="Explore properties"
                onPress={() => nav.navigate('BottomNavigations', {screen: 'HomeStack'})} // also from the root-stack `Like` route
                icon={<Icon name="arrowRight" size={14} color={colors.onInk} strokeWidth={2.4} />}
                style={styles.ecta}
              />
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  glow: {position: 'absolute', left: -60, top: -80},
  hd: {paddingHorizontal: spacing.gutter, paddingTop: 18},
  scroll: {paddingBottom: 140},
  loading: {marginTop: 60},
  ttl: {flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: spacing.gutter, paddingTop: 22},
  h1: {fontFamily: fonts.serif, fontSize: 40, lineHeight: 44, color: colors.white},
  sub: {fontFamily: fonts.regular, fontSize: 13, color: colors.label, marginTop: 8},
  subStrong: {fontFamily: fonts.bold, color: colors.white},
  col: {width: 118, height: 74},
  ct: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 2.5,
    borderColor: colors.bg,
    backgroundColor: colors.bgRaised,
  },
  chips: {gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 18},
  list: {gap: 14, paddingHorizontal: spacing.gutter, paddingTop: 18},
  photo: {height: 170, overflow: 'hidden', backgroundColor: colors.bgRaised},
  dim: {opacity: 0.5},
  city: {position: 'absolute', left: 12, top: 12},
  heart: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17,17,19,0.5)',
    borderWidth: 1,
    borderColor: colors.whiteA(0.18),
  },
  status: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    justifyContent: 'center',
    backgroundColor: 'rgba(159,180,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(159,180,255,0.4)',
  },
  statusText: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: 0.63, color: '#DDE3FF'},
  cardBody: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 16, paddingRight: 14},
  name: {fontFamily: fonts.extrabold, fontSize: 17, letterSpacing: -0.17, color: colors.white},
  meta: {fontFamily: fonts.regular, fontSize: 12, color: colors.label, marginTop: 4},
  metaStrong: {fontFamily: fonts.bold, color: colors.white},
  empty: {alignItems: 'center', paddingTop: 70, paddingHorizontal: 32},
  eh: {width: 120, height: 120, alignItems: 'center', justifyContent: 'center'},
  ehRing: {...StyleSheet.absoluteFillObject, borderRadius: 60, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.whiteA(0.18)},
  ehHeart: {width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,90,110,0.12)'},
  emptyTitle: {fontFamily: fonts.serif, fontSize: 28, color: colors.white, marginTop: 22},
  emptyText: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.label, textAlign: 'center', marginTop: 8},
  ecta: {marginTop: 20, alignSelf: 'center'},
});
