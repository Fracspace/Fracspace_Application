import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Pill, SectionHeader, Text, spacing} from '@ui';

/**
 * Stand-in for a Home section that isn't built yet. Shows the section's id,
 * type and props so the layout (order, on/off, coming_soon) can be checked
 * against the backend before the real sections land in Phase 3.
 */
export function PlaceholderSection({props, state, section}) {
  return (
    <View>
      <SectionHeader kicker={section.type} title={props.title || section.id} />
      <View style={styles.pad}>
        <GlassCard padding={18} style={styles.card}>
          <View style={styles.row}>
            <Text variant="label">#{section.position} · order {section.order}</Text>
            <Pill variant="tag" label={state === 'coming_soon' ? 'Coming soon' : 'Live'} />
          </View>
          <Text variant="caption" style={styles.props} numberOfLines={3}>
            props {JSON.stringify(props)}
          </Text>
        </GlassCard>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  card: {minHeight: 96, justifyContent: 'space-between'},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  props: {marginTop: 12},
});
