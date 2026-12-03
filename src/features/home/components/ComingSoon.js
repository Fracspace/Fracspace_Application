import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Pill, Reveal, Text, spacing} from '@ui';
import {SectionHead} from './SectionHead';

/** Teaser a section draws when the layout marks it `coming_soon`. */
export function ComingSoon({title, line = 'Something new is on its way.'}) {
  return (
    <View>
      <SectionHead title={title} />
      <Reveal style={styles.pad}>
        <GlassCard padding={18} style={styles.card}>
          <Pill variant="tag" label="Coming soon" />
          <Text variant="small" style={styles.line}>
            {line}
          </Text>
        </GlassCard>
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  card: {alignItems: 'flex-start'},
  line: {marginTop: 10},
});
