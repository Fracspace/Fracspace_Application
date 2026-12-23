// Portfolio cards: passport teaser, owned-property card, discover card.
import React, {useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Ellipse, Path, Rect} from 'react-native-svg';
import {Button, Icon, Pill, PressScale, Text, colors, fonts, kf, radii, useLoop} from '@ui';
import {inr, priceLabel} from '@utils/money';
import {shortCity} from '../logic';

const AVATAR_TONES = [
  ['#E6E6E6', '#10163F'],
  ['#E3F0EC', '#0B5A48'],
  ['#F6E3E0', '#8A2A1E'],
];

/** Stamp initials: "HILLTOP BY FRACSPACE" → "HI", "FRACSPACE ABODE-I" → "AB", "Altaira" → "AL". */
const initials = name => {
  const words = String(name || '')
    .replace(/fracspace|\bby\b/gi, ' ')
    .split(/[\s–-]+/)
    .filter(w => /[a-z]/i.test(w) && !/^(i|ii|iii|iv)$/i.test(w));
  return (words[0] || '•').slice(0, 2).toUpperCase();
};

function PassportBook() {
  const p = useLoop(4000, {alternate: true});
  const a = useAnimatedStyle(() => ({transform: [{translateY: kf(p.value, [[0, 0], [1, -4]])}, {rotate: `${kf(p.value, [[0, 10], [1, 7]])}deg`}]}));
  return (
    <Animated.View style={[styles.book, a]}>
      <Svg width={30} height={30} viewBox="0 0 40 40">
        <Circle cx={20} cy={20} r={16} stroke="#fff" strokeWidth={1.3} fill="none" />
        <Ellipse cx={20} cy={20} rx={7} ry={16} stroke="#fff" strokeWidth={1.3} fill="none" />
        <Path d="M4 20h32M7 12h26M7 28h26" stroke="#fff" strokeWidth={1.3} />
      </Svg>
      <Text style={styles.bookText}>PASSPORT</Text>
    </Animated.View>
  );
}

/**
 * One mini stamp on the passport card. With a backend recipe
 * (GET /app/stamps) it takes the recipe's ink on the passport's navy, and its
 * logo when that loads; otherwise the board's light initials disc.
 */
function MiniStamp({h, i, recipe}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const ink = recipe?.ink;
  const logo = recipe?.logoUrl && !logoFailed ? recipe.logoUrl : null;
  const disc = ink ? {backgroundColor: '#10163F', borderColor: ink} : {backgroundColor: AVATAR_TONES[i][0]};
  return (
    <View style={[styles.av, i > 0 && styles.overlap, disc]}>
      {logo ? (
        <Image source={{uri: logo}} onError={() => setLogoFailed(true)} resizeMode="contain" style={[styles.avLogo, recipe?.logoTint !== false && {tintColor: ink || AVATAR_TONES[i][1]}]} />
      ) : (
        <Text style={[styles.avText, {color: ink || AVATAR_TONES[i][1]}]}>{initials(h.name)}</Text>
      )}
    </View>
  );
}

/** `.pcard`: Co-own Passport teaser. Stamps = owned properties' initials (or their recipe's look). */
export function PassportCard({holdings, onPress, recipeOf = () => null}) {
  // Drawn at the card's real width: a fixed 350-wide viewBox was cropped and cut
  // off the frame's left edge on narrower phones.
  const [w, setW] = useState(0);
  return (
    <PressScale to={0.96} onPress={onPress} accessibilityRole="button" accessibilityLabel="Co-own Passport">
      <View style={styles.pcard} onLayout={e => setW(e.nativeEvent.layout.width)}>
        <LinearGradient colors={['#1A2152', '#10163F', '#090C24']} locations={[0, 0.45, 1]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
        {w > 0 && (
          <Svg width={w} height={150} style={StyleSheet.absoluteFill}>
            {[44, 68, 92, 116].map(r => (
              <Circle key={r} cx={w - 52} cy={75} r={r} stroke="#fff" strokeOpacity={0.07} fill="none" />
            ))}
            <Rect x={8.5} y={8.5} width={w - 17} height={133} rx={18} stroke="#fff" strokeOpacity={0.3} fill="none" />
          </Svg>
        )}
        <View style={styles.pLeft}>
          <View>
            <Text style={styles.brand}>FRACSPACE</Text>
            <Text style={styles.ptitle}>Co-own Passport</Text>
          </View>
          <View style={styles.stamps}>
            {holdings.slice(0, 3).map((h, i) => (
              <MiniStamp key={h.id} h={h} i={i} recipe={recipeOf(h)} />
            ))}
            <View style={styles.plus}>
              <Text style={styles.plusText}>+</Text>
            </View>
            <Text style={styles.open}>Open →</Text>
          </View>
        </View>
        <View style={styles.pRight}>
          <PassportBook />
        </View>
      </View>
    </PressScale>
  );
}

/** `.ppc`: a property you own (210 wide). */
export function HoldingCard({h, onPress}) {
  return (
    <PressScale to={0.97} onPress={h.exit ? undefined : onPress} accessibilityRole="button" accessibilityLabel={h.name} accessibilityState={{disabled: !!h.exit}}>
      <View style={styles.ppc}>
        <LinearGradient colors={[colors.glassTop, colors.glassMid, colors.glassBottom]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.ppcImg}>
          {h.image ? <Image source={{uri: h.image}} style={StyleSheet.absoluteFill} /> : null}
          {h.exit ? (
            <View style={styles.exitShade}>
              <Pill variant="photo" label={h.exit} />
            </View>
          ) : null}
        </View>
        <View style={styles.ppcBody}>
          <View style={styles.nameRow}>
            <Text style={styles.ppcName} numberOfLines={2}>
              {h.name}
            </Text>
            <View style={styles.arrowTile}>
              <Icon name="arrowUpRight" size={16} color={colors.white} strokeWidth={2.2} />
            </View>
          </View>
          <View style={styles.meta}>
            {h.city ? (
              <Text style={[styles.metaText, styles.shrink]} numberOfLines={1}>
                {shortCity(h.city)}
              </Text>
            ) : null}
            {h.city && h.fracs ? <View style={styles.sep} /> : null}
            {h.fracs ? <Text style={styles.metaText}>{`${h.fracs} frac${h.fracs === 1 ? '' : 's'}`}</Text> : null}
          </View>
          {h.invested ? <Text style={styles.invested}>{inr(h.invested)} invested</Text> : null}
        </View>
      </View>
    </PressScale>
  );
}

/** `.rcard`: a property you don't own yet (+1 stamp). */
export function DiscoverCard({p, onPress}) {
  const left = Number(p.AvailableFractions);
  return (
    <PressScale to={0.97} onPress={onPress} accessibilityRole="button" accessibilityLabel={p.name}>
      <View style={styles.rcard}>
        <View style={styles.rimg}>
          {p.image?.Image1 ? <Image source={{uri: p.image.Image1}} style={StyleSheet.absoluteFill} /> : null}
          <Pill variant="photo" label="★ +1 stamp" style={styles.stampPill} />
        </View>
        <Text style={styles.rtitle} numberOfLines={1}>
          {p.name}
        </Text>
        <Text style={styles.rmeta} numberOfLines={1}>
          {[p.Location || p.location, Number.isFinite(left) && (left === 0 ? 'Sold out' : `${left} fracs left`)].filter(Boolean).join(' · ')}
        </Text>
        {p.FC_Price ? (
          <Text style={styles.rprice}>
            {priceLabel(p.FC_Price)}
            <Text style={styles.rper}> /frac</Text>
          </Text>
        ) : null}
      </View>
    </PressScale>
  );
}

export function EmptyPortfolio({onExplore}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>Your property portfolio is empty</Text>
      <Text variant="small" color="muted" center style={styles.emptyText}>
        Start exploring exclusive properties and grow your real estate assets with shared ownership.
      </Text>
      <Button title="Explore" onPress={onExplore} icon={<Icon name="arrowRight" size={14} color={colors.onInk} strokeWidth={2.4} />} style={styles.emptyCta} />
    </View>
  );
}

const styles = StyleSheet.create({
  pcard: {height: 150, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.whiteA(0.22), flexDirection: 'row'},
  pLeft: {flex: 1, paddingTop: 18, paddingBottom: 16, paddingLeft: 20, justifyContent: 'space-between'},
  brand: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 2.6, color: colors.white},
  ptitle: {fontFamily: fonts.serif, fontSize: 26, lineHeight: 28, color: '#E4E4E4', marginTop: 6},
  stamps: {flexDirection: 'row', alignItems: 'center'},
  av: {width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#10163F'},
  overlap: {marginLeft: -8},
  avText: {fontFamily: fonts.extrabold, fontSize: 9},
  avLogo: {width: 18, height: 18},
  plus: {width: 30, height: 30, borderRadius: 15, marginLeft: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.whiteA(0.55)},
  plusText: {fontSize: 13, color: colors.white},
  open: {fontFamily: fonts.bold, fontSize: 12, color: colors.white, marginLeft: 12},
  pRight: {width: 104, alignItems: 'center', justifyContent: 'center'},
  book: {
    width: 64,
    height: 86,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: '#141A44',
    borderWidth: 1,
    borderColor: colors.whiteA(0.5),
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: {width: -6, height: 10},
  },
  bookText: {fontFamily: fonts.extrabold, fontSize: 6, letterSpacing: 1.08, color: colors.white},
  ppc: {width: 210, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.border},
  ppcImg: {height: 230, backgroundColor: colors.bgRaised},
  exitShade: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center'},
  ppcBody: {paddingTop: 14, paddingHorizontal: 14, paddingBottom: 16, gap: 6},
  nameRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  ppcName: {flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 20, color: colors.white},
  arrowTile: {width: 38, height: 38, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2E2E33', borderWidth: 1, borderColor: colors.borderSoft},
  meta: {flexDirection: 'row', alignItems: 'center', gap: 8},
  shrink: {flexShrink: 1},
  metaText: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  sep: {width: 1, height: 12, backgroundColor: colors.whiteA(0.25)},
  invested: {fontFamily: fonts.bold, fontSize: 13.5, color: colors.periwinkle},
  rcard: {width: 224},
  rimg: {height: 150, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.bgRaised},
  stampPill: {position: 'absolute', left: 12, top: 12},
  rtitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.white, marginTop: 10},
  rmeta: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label, marginTop: 3},
  rprice: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white, marginTop: 6},
  rper: {fontFamily: fonts.medium, fontSize: 12, color: colors.muted},
  empty: {alignItems: 'center', paddingHorizontal: 32, paddingTop: 60},
  emptyTitle: {fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.white, textAlign: 'center'},
  emptyText: {marginTop: 10, lineHeight: 20},
  emptyCta: {marginTop: 20, alignSelf: 'center'},
});
