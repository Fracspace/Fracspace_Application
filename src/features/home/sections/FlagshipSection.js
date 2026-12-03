// `flagship`: the big banner for one property (HomeV3B `.alt2`, Altaira today).
// Props: propertySlug (required); optional kicker / title / subtitle / image
// overrides (proposed in the spec's missing fields; bundled default sends the
// board's copy).
import React, {useMemo} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Icon, PressScale, Reveal, Text, colors, fonts, ls, spacing} from '@ui';
import {ComingSoon} from '../components/ComingSoon';
import {useHomeNav, useProperties} from '../hooks';
import {findProperty, titleCase} from '../logic';

const countryOf = p => {
  const parts = String(p?.city || p?.Location || '').split(',');
  return parts.length > 1 ? parts[parts.length - 1].trim() : p?.country || '';
};

export function FlagshipSection({props, state, onTap}) {
  const {all, forSale} = useProperties();
  const {go} = useHomeNav();
  const slug = props.propertySlug;
  const p = useMemo(() => findProperty(all.length ? all : forSale, slug), [all, forSale, slug]);

  const image = props.image || p?.image?.Image1;
  const title = props.title || titleCase(String(p?.name || '').replace(/\s+by\s+fracspace$/i, ''));
  if (state === 'coming_soon') {
    return <ComingSoon title={title || 'Flagship'} />;
  }
  if (!slug || !image || !title) {
    return null;
  }
  const country = countryOf(p);
  const kicker = props.kicker || (country ? `Flagship · ${country}` : 'Flagship');

  const open = () => {
    onTap?.(`property:${slug}`);
    go(`fracspace://property/${slug}`);
  };

  return (
    <Reveal style={styles.pad}>
      <PressScale to={0.98} onPress={open} accessibilityRole="button" accessibilityLabel={`Explore ${title}`} style={styles.card}>
        <Image source={{uri: image}} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={[colors.bgA(0.3), colors.bgA(0), colors.bgA(0.85)]}
          locations={[0, 0.35, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.kicker}>
          <View style={styles.dot} />
          <Text style={styles.kickerText} numberOfLines={1}>
            {kicker}
          </Text>
        </View>
        <View style={styles.bottom}>
          <View style={styles.flex}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {props.subtitle ? (
              <Text style={styles.sub} numberOfLines={2}>
                {props.subtitle}
              </Text>
            ) : null}
          </View>
          <View style={styles.go}>
            <Icon name="arrowRight" size={18} color={colors.onInk} />
          </View>
        </View>
      </PressScale>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  card: {height: 210, borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(222,222,222,0.22)', backgroundColor: colors.glassMid},
  kicker: {
    position: 'absolute',
    left: 18,
    top: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(17,17,19,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(222,222,222,0.45)',
  },
  dot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#DEDEDE', shadowColor: '#DEDEDE', shadowOpacity: 1, shadowRadius: 4, shadowOffset: {width: 0, height: 0}},
  kickerText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.14, 10), color: colors.ink, textTransform: 'uppercase', includeFontPadding: false},
  bottom: {position: 'absolute', left: 18, right: 16, bottom: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12},
  flex: {flex: 1, minWidth: 0},
  title: {fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 28, letterSpacing: ls(-0.02, 24), color: colors.white, includeFontPadding: false},
  sub: {fontFamily: fonts.regular, fontSize: 12.5, color: '#D4D4D8', marginTop: 2},
  go: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
});
