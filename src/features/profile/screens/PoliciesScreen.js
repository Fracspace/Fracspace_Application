import React, {useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {Accordion, Header, Pill, Screen, SegmentedTabs, Text, colors, spacing} from '@ui';
import {POLICIES, POLICIES_EFFECTIVE} from '../policies';

const TABS = [
  {key: 'terms', label: 'Terms & conditions'},
  {key: 'privacy', label: 'Privacy policy'},
];

/**
 * Policies: Terms and Privacy summaries in tabs, one numbered section open
 * at a time. Opens on `route.params.tab` ('terms' | 'privacy').
 */
export function PoliciesScreen({route}) {
  const [tab, setTab] = useState(route?.params?.tab === 'privacy' ? 'privacy' : 'terms');
  const [open, setOpen] = useState(0);
  const doc = POLICIES[tab];

  const switchTab = k => {
    setTab(k);
    setOpen(0);
  };

  return (
    <Screen scroll withTabBar={false} header={<Header title="Policies" back />}>
      <View style={styles.tabs}>
        <SegmentedTabs options={TABS} value={tab} onChange={switchTab} />
      </View>
      <Animated.View key={tab} entering={FadeInDown.duration(400)} style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant="h2" style={styles.h2}>
            {doc.title}
          </Text>
          <Pill variant="tag" label={`EFFECTIVE ${POLICIES_EFFECTIVE}`} />
        </View>
        <Text variant="small" color="muted" style={styles.intro}>
          {doc.intro}
        </Text>
        <Accordion items={doc.sections.map(([title, body]) => ({title, body}))} open={open} onToggle={setOpen} />
        <Text variant="caption" center style={styles.foot}>
          This is a summary. The{' '}
          <Text variant="caption" style={styles.link} onPress={() => Linking.openURL(doc.link)} accessibilityRole="link">
            full document on fracspace.com
          </Text>{' '}
          prevails.
        </Text>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {paddingHorizontal: spacing.gutter, paddingTop: 4},
  body: {paddingHorizontal: spacing.gutter, paddingTop: 18},
  titleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8},
  h2: {fontSize: 18, flexShrink: 1},
  intro: {lineHeight: 19, marginBottom: 14},
  foot: {fontSize: 11, marginTop: 12},
  link: {fontSize: 11, color: colors.periwinkle, textDecorationLine: 'underline'},
});
