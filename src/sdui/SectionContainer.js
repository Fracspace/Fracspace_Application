import React from 'react';
import {StyleSheet, View} from 'react-native';
import {spacing} from '@ui';

/**
 * The spacing between sections lives here, not inside sections, so any
 * order the backend picks still looks evenly spaced. `flush` sections
 * (e.g. the announcements header) sit tight against the top. The section
 * right under that header is `tight`: the header already ends in its own
 * padding, so a full gap there looked too wide (owner, 8 Dec 2026).
 */
export function SectionContainer({flush = false, tight = false, children}) {
  return <View style={flush ? null : tight ? styles.tight : styles.gap}>{children}</View>;
}

const styles = StyleSheet.create({gap: {paddingTop: spacing.section}, tight: {paddingTop: 16}});
