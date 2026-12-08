import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Bone, GlassCard, Skeleton, colors, spacing} from '@ui';

/**
 * The Wallet's shape while it first loads: the balance pocket (with its
 * label, amount and Withdraw button), the Payouts / History tabs and two
 * quarter cards.
 */
export function WalletSkeleton() {
  return (
    <Skeleton accessibilityLabel="Loading your wallet">
      <View style={styles.hero}>
        <Bone style={styles.heroLabel} />
        <Bone style={styles.heroAmount} />
        <View style={styles.heroRow}>
          <View style={styles.heroLast}>
            <Bone style={styles.dot} />
            <View style={styles.lines}>
              <Bone style={styles.lastLabel} />
              <Bone style={styles.lastValue} />
            </View>
          </View>
          <Bone style={styles.withdraw} />
        </View>
      </View>

      <View style={styles.tabs}>
        <Bone style={styles.tabBar} />
      </View>

      <View style={styles.section}>
        {[0, 1].map(i => (
          <GlassCard key={i} radius={22} inset>
            <View style={styles.qHead}>
              <View style={styles.lines}>
                <Bone style={styles.qLabel} />
                <Bone style={styles.qName} />
              </View>
              <View style={[styles.lines, styles.right]}>
                <Bone style={styles.qLabel} />
                <Bone style={styles.qTotal} />
              </View>
            </View>
            <View style={styles.qRow}>
              <Bone style={styles.img} />
              <View style={[styles.lines, styles.flex]}>
                <Bone style={styles.pName} />
                <Bone style={styles.pMeta} />
              </View>
              <Bone style={styles.state} />
            </View>
          </GlassCard>
        ))}
      </View>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  lines: {gap: 8},
  right: {alignItems: 'flex-end'},
  // Same size and place as BalanceHero's pocket (262 tall, its front 178).
  hero: {
    height: 262,
    marginTop: 14,
    marginHorizontal: 20,
    paddingHorizontal: 20,
    paddingBottom: 22,
    justifyContent: 'flex-end',
    borderRadius: 28,
    backgroundColor: colors.bgRaised,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  heroLabel: {width: 120, height: 11},
  heroAmount: {width: 190, height: 34, marginTop: 12, borderRadius: 10},
  heroRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18},
  heroLast: {flexDirection: 'row', alignItems: 'center', gap: 10},
  dot: {width: 32, height: 32, borderRadius: 16},
  lastLabel: {width: 78, height: 9},
  lastValue: {width: 64, height: 14},
  withdraw: {width: 126, height: 44, borderRadius: 22},
  tabs: {paddingHorizontal: spacing.gutter, paddingTop: 22},
  tabBar: {height: 54, borderRadius: 18},
  section: {paddingHorizontal: spacing.gutter, paddingTop: 16, gap: 14},
  qHead: {flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline},
  qLabel: {width: 64, height: 9},
  qName: {width: 120, height: 16},
  qTotal: {width: 88, height: 18},
  qRow: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16},
  img: {width: 48, height: 48, borderRadius: 14},
  pName: {width: '70%', height: 13},
  pMeta: {width: '45%', height: 10},
  state: {width: 84, height: 22, borderRadius: 11},
});
