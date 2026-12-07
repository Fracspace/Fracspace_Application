// `outro`: the closing picture and heading (HomeV3B `.outro`): the moonlit
// pool villa (`.outimg` + its fade), then "OWN MORE. EXPERIENCE MORE."
// (`.outh`), the subline (`.outs`) and the faded wordmark (`.outl`).
// Props: scene (ignored; the board has one picture).
import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import LinearGradient from 'react-native-linear-gradient';
import {Text, colors, fonts, ls} from '@ui';

const WORDMARK = require('@assets/images/fracspace-logo.png');
const PICTURE = {uri: 'https://duixj37yn5405.cloudfront.net/appImages/HomeBottomBG.png'}; // 1140×1380
const HEADING = 'OWN MORE.\nEXPERIENCE\nMORE.';

/** `.outh`: text filled with linear-gradient(180deg, #5566D9 0%, #2A3A9E 55%, #16205E 100%). */
function GradientHeading() {
  const heading = <Text style={styles.outh}>{HEADING}</Text>;
  return (
    <MaskedView maskElement={heading} accessible accessibilityRole="header" accessibilityLabel="Own more. Experience more.">
      <LinearGradient colors={['#5566D9', '#2A3A9E', '#16205E']} locations={[0, 0.55, 1]}>
        <Text style={[styles.outh, styles.invisible]}>{HEADING}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

export function OutroSection() {
  return (
    <View style={styles.outro}>
      <View style={styles.outimg}>
        <Image
          source={PICTURE}
          style={styles.img}
          resizeMode="cover"
          resizeMethod="resize"
          accessibilityLabel="Friends relaxing by the pool of a moonlit tropical villa"
        />
        {/* `.outimg span`: dissolve the top and bottom edges into the page */}
        <LinearGradient
          colors={[colors.bg, colors.bgA(0), colors.bgA(0), colors.bgA(0.85), colors.bg]}
          locations={[0, 0.14, 0.72, 0.92, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </View>
      <View style={styles.outx}>
        <GradientHeading />
        <Text style={styles.outs}>A world of spaces, stays and experiences awaits</Text>
        <Image source={WORDMARK} style={styles.logo} resizeMode="contain" accessibilityLabel="Fracspace" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outro: {marginTop: 40, overflow: 'hidden'},
  outimg: {width: '100%', aspectRatio: 1140 / 1380, backgroundColor: colors.bg},
  img: {width: '100%', height: '100%'},
  outx: {paddingHorizontal: 24, marginTop: -40},
  outh: {fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 44, letterSpacing: ls(-0.02, 44), color: '#000', includeFontPadding: false},
  invisible: {opacity: 0},
  outs: {marginTop: 14, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: '#5F6AA8', maxWidth: 260},
  logo: {height: 26, width: 104, marginTop: 24, tintColor: colors.white, opacity: 0.22},
});
