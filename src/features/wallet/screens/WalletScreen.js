import React, {useCallback, useMemo, useRef, useState} from 'react';
import {RefreshControl, StyleSheet, View} from 'react-native';
import Animated, {FadeInRight} from 'react-native-reanimated';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, GlassCard, Header, Screen, SegmentedTabs, Text, colors, fonts, spacing, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {inr} from '@utils/money';
import {fetchWallet, fetchWalletNote} from '../api';
import {accountsOf, groupHistory, lastQuarterLabel, limitMatters, quartersOf, withdrawCap, withdrawalWindow} from '../logic';
import {BalanceHero} from '../components/BalanceHero';
import {HistoryList} from '../components/HistoryList';
import {LimitBanner} from '../components/LimitBanner';
import {QuarterCard} from '../components/QuarterCard';
import {WalletNote} from '../components/WalletNote';
import {WalletSkeleton} from '../components/WalletSkeleton';
import {WithdrawSheet} from '../components/WithdrawSheet';
import {useReconnect} from '@hooks/useReconnect';

const TABS = [
  {key: 'payouts', label: 'Payouts'},
  {key: 'history', label: 'History of payments'},
];

function Empty({title, text, cta, onCta}) {
  return (
    <GlassCard radius={22} style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text variant="caption" center style={styles.emptyText}>
        {text}
      </Text>
      {cta ? <Button title={cta} size="sm" onPress={onCta} style={styles.emptyCta} /> : null}
    </GlassCard>
  );
}

/** Wallet (Variant B): balance, 48-hr limit, quarterly payouts, history, withdraw. */
export function WalletScreen() {
  const nav = useNavigation();
  const toast = useToast();
  const sheet = useRef(null);
  const {email, globalState} = useSession();
  const [note, setNote] = useState(null); // admin note; kept as-is if a refresh fails
  const phone = globalState?.userPhone || '';
  const [data, setData] = useState(null); // {info, transactions}
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('payouts');
  const [now, setNow] = useState(Date.now()); // bumped when the 48-hr window ends

  const load = useCallback(async () => {
    if (!email) {
      return;
    }
    // Hidden on failure: a stale note (e.g. a past bank holiday) shouldn't linger.
    fetchWalletNote().then(setNote, () => setNote(null));
    try {
      setData(await fetchWallet());
      setError(false);
    } catch (e) {
      setError(true);
    }
  }, [email]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useReconnect(load); // back online: reload what failed offline

  const info = data?.info;
  const tx = useMemo(() => data?.transactions ?? [], [data]);
  const win = useMemo(() => withdrawalWindow(tx, Math.max(now, Date.now())), [tx, now]);
  // Listed in the API's own order (owner, 7 Dec 2026).
  const quarters = useMemo(() => quartersOf(info), [info]);
  const accounts = useMemo(() => accountsOf(info), [info]);
  const balance = Number(info?.balance) || 0;
  const groupsFor = useCallback(kind => groupHistory(tx, kind), [tx]);

  const openWithdraw = () => {
    if (withdrawCap(balance, win) <= 0) {
      toast(balance > 0 ? 'You’ve reached your 48-hr limit' : 'No balance to withdraw yet');
      return;
    }
    sheet.current?.present();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const onWindowEnd = useCallback(() => {
    setNow(Date.now());
    load();
  }, [load]);

  return (
    <Screen
      scroll
      header={<Header title="Your Wallet" />}
      scrollProps={{refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}}>
      {!data && !error ? (
        <WalletSkeleton />
      ) : !data ? (
        // Never loaded: no ₹0 balance or "No payouts yet", which would look like the money is gone.
        <Empty title="Couldn’t load your wallet" text="Check your connection and try again." cta="Try again" onCta={onRefresh} />
      ) : (
        <>
          <BalanceHero balance={inr(balance)} lastQuarter={lastQuarterLabel(quarters)} onWithdraw={openWithdraw} withdrawDisabled={!info} />

          {note ? <WalletNote message={note} /> : null}

          {limitMatters(balance, win) && <LimitBanner win={win} onEnd={onWindowEnd} />}

          <View style={styles.tabs}>
            <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
          </View>

          <Animated.View key={tab} entering={FadeInRight.duration(400)} style={styles.section}>
            {tab === 'payouts' ? (
              quarters.length ? (
                <View style={styles.quarters}>
                  {quarters.map(q => (
                    <QuarterCard key={q.key} q={q} />
                  ))}
                </View>
              ) : (
                <Empty
                  title="No payouts yet"
                  text="Rental payouts from the properties you co-own will show up here each quarter."
                  cta="Explore properties"
                  onCta={() => nav.navigate('HomeStack')}
                />
              )
            ) : (
              <HistoryList groupsFor={groupsFor} onOpen={item => nav.navigate('PaidSuccessfully', {tranDetail: item.raw, email})} />
            )}
          </Animated.View>
        </>
      )}

      <WithdrawSheet
        ref={sheet}
        phone={phone}
        balance={balance}
        win={win}
        accounts={accounts}
        onAccountAdded={load}
        onDone={() => {
          setTab('history');
          load();
        }}
        onUnsure={() => {
          setTab('history');
          load();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {paddingHorizontal: spacing.gutter, paddingTop: 22},
  section: {paddingHorizontal: spacing.gutter, paddingTop: 16},
  quarters: {gap: 14},
  empty: {marginTop: 4, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 6},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  emptyText: {lineHeight: 17},
  emptyCta: {marginTop: 10, alignSelf: 'center'},
});
