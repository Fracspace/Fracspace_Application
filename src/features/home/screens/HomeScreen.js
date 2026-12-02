import React, {useCallback, useState} from 'react';
import {RefreshControl, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Row, RowGroup, Screen, Text, colors, spacing} from '@ui';
import {SectionRenderer, refreshLayout} from '@sdui';
import {HomeHeader} from '../components/HomeHeader';
import '../sections'; // registers the Home sections

// Dev only, until Profile (Phase 4) links to these: quick way to open the
// Phase 1 screens on a device with NEW_UI on.
const PREVIEW = [
  ['About Fracspace', 'Aboutus', undefined],
  ['Policies', 'Policies', undefined],
  ['Privacy & data', 'PrivacyData', undefined],
  ['Purchase history', 'BookingHistory', undefined],
  ['Postcard · Varanasi', 'Postcard', {id: 'varanasi'}],
  ['Postcard · Sri Lanka', 'Postcard', {id: 'srilanka'}],
  ['Postcard · South India', 'Postcard', {id: 'south-india'}],
];

function DevPreview() {
  const nav = useNavigation();
  return (
    <View style={styles.dev}>
      <Text variant="label">Dev · new screens</Text>
      <RowGroup style={styles.devGroup}>
        {PREVIEW.map(([label, route, params]) => (
          <Row key={label} title={label} chevron onPress={() => nav.navigate(route, params)} />
        ))}
      </RowGroup>
    </View>
  );
}

/** Home (Variant B). Everything below the header comes from the layout API. */
export function HomeScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refreshLayout('home').finally(() => setRefreshing(false));
  }, []);

  return (
    <Screen
      scroll
      header={<HomeHeader />}
      scrollProps={{
        refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />,
      }}>
      {__DEV__ && <DevPreview />}
      <SectionRenderer screen="home" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dev: {paddingHorizontal: spacing.gutter, paddingTop: spacing.md},
  devGroup: {marginTop: 10},
});
