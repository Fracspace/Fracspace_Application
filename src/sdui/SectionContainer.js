import React from 'react';
import {StyleSheet, View} from 'react-native';
import {spacing} from '@ui';

/**
 * The spacing between sections lives here, not inside sections, so any
 * order the backend picks still looks evenly spaced. `flush` sections
 * (e.g. the announcements header) sit tight against the top.
 */
export function SectionContainer({flush = false, children}) {
  return <View style={flush ? null : styles.gap}>{children}</View>;
}

const styles = StyleSheet.create({gap: {paddingTop: spacing.section}});
