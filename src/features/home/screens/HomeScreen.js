import React, {useCallback, useState} from 'react';
import {RefreshControl} from 'react-native';
import {Screen, Text, colors, spacing} from '@ui';
import {SectionRenderer, refreshLayout} from '@sdui';
import '../sections'; // registers the Home sections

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
      scrollProps={{
        refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />,
      }}>
      <Text variant="h1" style={{paddingHorizontal: spacing.gutter, paddingTop: spacing.md}}>
        Home
      </Text>
      <SectionRenderer screen="home" />
    </Screen>
  );
}
