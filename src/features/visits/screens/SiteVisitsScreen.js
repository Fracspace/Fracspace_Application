// Site visits (board "B · 12 · Site visits"). Takes over the legacy
// `SiteHistory` route. Reads GET /users/me/site-visits (token), with the old
// getSiteVisitDetails list as the fallback. Product decision (4 Dec 2026):
// only Cancel is added (POST /users/me/site-visits/:id/cancel, after a
// confirm); Reschedule and Rate are not shown although the backend has them.
// Directions, View property and Book visit again stay. Book visit again opens
// the property's existing site-visit sheet.
import React, {useCallback, useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, Image, Linking, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import {Button, ConfirmDialog, GlassCard, Header, Icon, Pill, PressScale, Screen, Text, colors, fonts, ls, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {cancelSiteVisit, fetchSiteVisits} from '../api';
import {countsOf, directionsUrl, visitsOf} from '../logic';

const TABS = [
  ['all', 'All'],
  ['sch', 'Upcoming'],
  ['past', 'Past'],
  ['cx', 'Cancelled'],
];
const ST = {
  sch: ['rgba(245,245,247,0.12)', colors.ink],
  done: ['rgba(110,231,160,0.12)', colors.positiveBright],
  past: [colors.whiteA(0.06), colors.label],
  cx: ['rgba(255,120,110,0.12)', colors.negative],
};

const Gap = () => <View style={styles.gap} />;

function VisitButton({title, primary, onPress}) {
  return (
    <PressScale to={0.95} onPress={onPress} accessibilityRole="button" style={[styles.vbtn, primary && styles.vbtnPri]}>
      <Text style={[styles.vbt, primary && styles.vbtPri]}>{title}</Text>
    </PressScale>
  );
}

function VisitCard({v, index, onOpen, onRebook, onCancel}) {
  const [bg, fg] = ST[v.state];
  const dir = v.state === 'sch' ? directionsUrl(v) : null;
  return (
    <Animated.View entering={FadeInDown.duration(500).delay(Math.min(index, 6) * 60)}>
      <GlassCard radius={22} inset style={v.state === 'cx' && styles.cx}>
        <View style={styles.vtop}>
          <View style={styles.vimg}>
            {v.image ? <Image source={{uri: v.image}} style={[StyleSheet.absoluteFill, v.state === 'cx' && styles.dim]} /> : null}
          </View>
          <View style={styles.flex}>
            <View style={[styles.vst, {backgroundColor: bg}]}>
              {v.state === 'sch' ? <View style={[styles.dot, {backgroundColor: fg}]} /> : null}
              <Text style={[styles.vstT, {color: fg}]}>{v.label.toUpperCase()}</Text>
            </View>
            <Text style={styles.name} numberOfLines={2}>
              {v.name}
            </Text>
            <View style={styles.meta}>
              <Icon name="calendar" size={13} color={colors.navText} />
              <Text style={styles.metaT}>{v.date}</Text>
              {v.time ? (
                <>
                  <Text style={styles.metaT}>·</Text>
                  <Icon name="clock" size={13} color={colors.navText} />
                  <Text style={styles.metaT}>{v.time}</Text>
                </>
              ) : null}
            </View>
          </View>
        </View>
        {v.inDays ? (
          <View style={styles.cdn}>
            <Icon name="clock" size={14} color={colors.textSoft} />
            <Text style={styles.cdnT}>
              Your visit is <Text style={styles.cdnB}>{v.inDays === 'today' || v.inDays === 'tomorrow' ? v.inDays : `in ${v.inDays}`}</Text>
            </Text>
          </View>
        ) : null}
        {v.propertyId || dir || v.canCancel ? (
          <View style={styles.vfoot}>
            {v.canCancel ? <VisitButton title="Cancel" onPress={onCancel} /> : null}
            {v.state === 'cx' ? (
              v.propertyId ? (
                <VisitButton title="Book visit again" primary onPress={onRebook} />
              ) : null
            ) : (
              <>
                {v.propertyId ? <VisitButton title="View property →" primary={!dir} onPress={onOpen} /> : null}
                {dir ? <VisitButton title="Directions" primary onPress={() => Linking.openURL(dir).catch(() => {})} /> : null}
              </>
            )}
          </View>
        ) : null}
      </GlassCard>
    </Animated.View>
  );
}

export function SiteVisitsScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const {email} = useSession();
  // The old Profile passed the list it had already loaded; show it while refreshing.
  const toast = useToast();
  const [raw, setRaw] = useState(route.params?.site || null);
  const [exact, setExact] = useState(false);
  const [asking, setAsking] = useState(null); // the visit waiting for the cancel confirm
  const [cancelling, setCancelling] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');

  const load = useCallback(async () => {
    if (!email) {
      return;
    }
    try {
      const res = await fetchSiteVisits(email);
      setRaw(res.rows);
      setExact(res.exact);
      setFailed(false);
    } catch (e) {
      setFailed(true);
    }
  }, [email]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visits = useMemo(() => visitsOf(raw || [], new Date(), exact), [raw, exact]);
  const counts = useMemo(() => countsOf(visits), [visits]);
  const list = useMemo(() => (tab === 'all' ? visits : visits.filter(v => v.tab === tab)), [visits, tab]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const confirmCancel = async () => {
    if (!asking?.id || cancelling) {
      return;
    }
    setCancelling(true);
    try {
      await cancelSiteVisit(asking.id);
      setAsking(null);
      toast('Visit cancelled');
      await load();
    } catch (e) {
      toast(e?.message || 'Couldn’t cancel the visit. Try again.');
    } finally {
      setCancelling(false);
    }
  };

  // Only the id: the visit's propertyDetails is a partial copy, so detail loads the full record.
  const openProperty = (v, extra) => nav.navigate('Property', {Id: v.propertyId, ...extra});

  const head = (
    <View>
      <View style={styles.sumWrap}>
        <GlassCard radius={20} inset style={styles.sumc}>
          {[
            [counts.sch, 'Upcoming'],
            [counts.past, 'Past'],
            [counts.cx, 'Cancelled'],
          ].map(([n, l], i) => (
            <View key={l} style={[styles.sum, i > 0 && styles.sumDiv]}>
              <Text style={styles.tval}>{raw ? n : '–'}</Text>
              <Text variant="caption">{l}</Text>
            </View>
          ))}
        </GlassCard>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {TABS.map(([k, l]) => (
          <Pill key={k} label={l} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </ScrollView>
    </View>
  );

  let empty = null;
  if (!raw) {
    empty = failed ? (
      <View style={styles.center}>
        <Text variant="small" center>
          Couldn’t load your site visits.
        </Text>
        <Button title="Try again" variant="ghost" size="sm" onPress={load} style={styles.retry} />
      </View>
    ) : (
      <ActivityIndicator color={colors.text} style={styles.loader} />
    );
  } else if (!visits.length) {
    // The old screen's empty message.
    empty = (
      <GlassCard padding={18} inset>
        <Text style={styles.emptyT}>No site visits yet</Text>
        <Text variant="caption" style={styles.emptyS}>
          No site visit is scheduled; kindly arrange your preferred time for the visit.
        </Text>
      </GlassCard>
    );
  } else {
    empty = (
      <GlassCard padding={18} inset>
        <Text style={styles.emptyT}>No visits here</Text>
        <Text variant="caption" style={styles.emptyS}>
          Visits in this state will show up here.
        </Text>
      </GlassCard>
    );
  }

  return (
    <Screen withTabBar={false} header={<Header title="Site visits" back />}>
      <FlatList
        data={list}
        keyExtractor={v => v.key}
        ListHeaderComponent={head}
        ListEmptyComponent={<View style={styles.pad}>{empty}</View>}
        renderItem={({item, index}) => (
          <View style={styles.pad}>
            <VisitCard
              v={item}
              index={index}
              onOpen={() => openProperty(item)}
              onRebook={() => openProperty(item, {openVisit: true})}
              onCancel={() => setAsking(item)}
            />
          </View>
        )}
        ItemSeparatorComponent={Gap}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.text} />}
        showsVerticalScrollIndicator={false}
      />
      <ConfirmDialog
        visible={!!asking}
        icon={<Icon name="calendar" size={22} color="#FF8A7E" />}
        title="Cancel this visit?"
        message={asking ? `${asking.name}${asking.date ? ` · ${asking.date}` : ''}${asking.time ? ` · ${asking.time}` : ''}` : ''}
        cancelLabel="Keep visit"
        confirmLabel="Cancel visit"
        busy={cancelling}
        onCancel={() => !cancelling && setAsking(null)}
        onConfirm={confirmCancel}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {paddingBottom: 60},
  flex: {flex: 1, minWidth: 0},
  pad: {paddingHorizontal: 20},
  gap: {height: 12},
  sumWrap: {paddingHorizontal: 20, paddingTop: 8},
  sumc: {flexDirection: 'row'},
  sum: {flex: 1, alignItems: 'center', paddingVertical: 14, gap: 2},
  sumDiv: {borderLeftWidth: 1, borderLeftColor: colors.hairline},
  tval: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, color: colors.white, includeFontPadding: false},
  rail: {gap: 8, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14},
  cx: {opacity: 0.82},
  vtop: {flexDirection: 'row', gap: 12, padding: 12},
  vimg: {width: 88, height: 88, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1A1E27'},
  dim: {opacity: 0.55},
  vst: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingHorizontal: 9, borderRadius: 999},
  dot: {width: 6, height: 6, borderRadius: 3},
  vstT: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.04, 10.5)},
  name: {marginTop: 8, fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.white},
  meta: {flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap'},
  metaT: {fontFamily: fonts.regular, fontSize: 12, color: colors.navText},
  cdn: {flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, marginBottom: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(245,245,247,0.06)', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.25)'},
  cdnT: {flex: 1, fontFamily: fonts.regular, fontSize: 11.5, color: colors.textSoft},
  cdnB: {fontFamily: fonts.bold, color: colors.white},
  vfoot: {flexDirection: 'row', gap: 8, paddingTop: 10, paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.hairline},
  vbtn: {flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: colors.bgRaised},
  vbtnPri: {backgroundColor: colors.ink, borderColor: colors.ink},
  vbt: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.textSoft},
  vbtPri: {color: colors.onInk},
  center: {alignItems: 'center', paddingTop: 40},
  retry: {marginTop: 12},
  loader: {marginTop: 40},
  emptyT: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  emptyS: {marginTop: 6, lineHeight: 17},
});
