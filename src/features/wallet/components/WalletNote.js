import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Icon, Text, colors, fonts} from '@ui';

/**
 * Admin notice (GetCarousel noteForWallet → globalState.walletNote / noteMessage).
 * `**text**` is bold, like the old wallet. Not in the board; kept because the
 * team uses it for payout delays and bank holidays.
 */
export function WalletNote({message}) {
  if (!message) {
    return null;
  }
  const parts = String(message).split(/(\*\*[^*]+\*\*)/g);
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Icon name="sparkle" size={16} color={colors.periwinkle} />
      <Text style={styles.text}>
        {parts.map((p, i) =>
          p.startsWith('**') && p.endsWith('**') ? (
            <Text key={i} style={styles.bold}>
              {p.slice(2, -2)}
            </Text>
          ) : (
            p
          ),
        )}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(159,180,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(159,180,255,0.22)',
  },
  text: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textSoft},
  bold: {fontFamily: fonts.bold, color: colors.white},
});
