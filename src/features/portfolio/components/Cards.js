// Portfolio cards: passport teaser, owned-property card, discover card.
import React, {useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {Button, GlassCard, Icon, Pill, PressScale, Text, colors, fonts, kf, radii, useLoop} from '@ui';
import {inr, priceLabel} from '@utils/money';
import {ek, shortCity} from '../logic';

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
  const blocked = !!h.exit && !h.notice;
  return (
    // An exit in its notice period stays openable (the property screen blocks selling); other pending requests don't.
    <PressScale to={0.97} onPress={blocked ? undefined : onPress} accessibilityRole="button" accessibilityLabel={h.name} accessibilityState={{disabled: blocked}}>
      <View style={styles.ppc}>
        <LinearGradient colors={[colors.glassTop, colors.glassMid, colors.glassBottom]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.ppcImg}>
          {h.image ? <Image source={{uri: h.image}} style={StyleSheet.absoluteFill} /> : null}
          {h.notice ? (
            <View style={styles.exitTag}>
              <Pill variant="photo" label={h.notice.dated ? `Exiting · ${h.notice.left} days left` : 'Exiting'} />
            </View>
          ) : h.exit ? (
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

/** A brand card's accent (`--ac` on the board): Dreamscape silver, Fracspace periwinkle. */
export const BRAND_ACCENT = {dreamscape: '#E8E8EC', fracspace: colors.periwinkle};
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** `.bcard`: one portfolio card (Dreamscape / Fracspace) on the Portfolio tab. */
export function BrandCard({card, onPress}) {
  const ac = BRAND_ACCENT[card.key] || colors.periwinkle;
  const count = `${card.properties} ${card.properties === 1 ? 'property' : 'properties'}`;
  return (
    <PressScale to={0.97} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${card.name}, ${count}, view earnings`} style={styles.bwrap}>
      <View style={styles.bcard}>
        <LinearGradient colors={[colors.glassTop, colors.glassMid, colors.glassBottom]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <Svg width={150} height={150} style={styles.bglow} pointerEvents="none">
          <Defs>
            <RadialGradient id={`bg-${card.key}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ac} stopOpacity={0.3} />
              <Stop offset="1" stopColor={ac} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={75} cy={75} r={75} fill={`url(#bg-${card.key})`} />
        </Svg>
        <View style={styles.btop}>
          <View style={[styles.bmono, {backgroundColor: hexA(ac, 0.14), borderColor: hexA(ac, 0.38)}]}>
            <Text style={[styles.bmonoText, {color: ac}]}>{card.code || card.name.slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.bgo}>
            <Icon name="arrowUpRight" size={14} color={colors.text} strokeWidth={2.4} />
          </View>
        </View>
        <View style={styles.bmid}>
          <Text style={styles.bn} numberOfLines={1}>
            {card.name}
          </Text>
          <Text style={styles.bsub}>{count}</Text>
        </View>
        {card.earned != null ? (
          <View style={styles.bstat}>
            <Text style={styles.bup}>↑ {ek(card.earned)}</Text>
            <Text style={styles.bsmall}>earned</Text>
          </View>
        ) : null}
      </View>
    </PressScale>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMonthYear = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** Exit in its 90-business-day notice period: progress when the backend sends dates, else the notice length. */
export function ExitNoticeCard({h}) {
  const n = h.notice;
  const pct = n.dated ? Math.max(0.03, n.done / n.total) : 0;
  return (
    <GlassCard inset radius={22} style={styles.notice}>
      <View style={styles.noticeHead}>
        <View style={styles.noticeIcon}>
          <Icon name="clock" size={16} color={colors.gold} strokeWidth={2.2} />
        </View>
        <View style={styles.flex}>
          <Text variant="label">Exit in progress</Text>
          <Text style={styles.noticeName} numberOfLines={1}>
            {h.name}
          </Text>
        </View>
        {n.dated ? (
          <Text style={styles.noticeDay}>
            Day {n.done}
            <Text style={styles.noticeOf}>/{n.total}</Text>
          </Text>
        ) : null}
      </View>
      {n.dated ? (
        <>
          <View style={styles.bar}>
            <View style={[styles.barFill, {width: `${pct * 100}%`}]} />
          </View>
          <View style={styles.noticeFoot}>
            <Text style={styles.noticeLeft}>{n.left === 0 ? 'Notice period complete' : `${n.left} business days left`}</Text>
            <Text variant="caption">Expected by {dayMonthYear(n.dueAt)}</Text>
          </View>
        </>
      ) : (
        <Text variant="caption" style={styles.noticeText}>
          Your exit request is in its notice period of {n.total} business days. We’ll keep you updated.
        </Text>
      )}
    </GlassCard>
  );
}

/** Empty-portfolio art: a villa cut into four shares, one lit up as "yours", floating over hills. */
function EmptyArt() {
  const p = useLoop(3600, {alternate: true});
  const float = useAnimatedStyle(() => ({transform: [{translateY: kf(p.value, [[0, 0], [1, -6]])}]}));
  const glow = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.55], [1, 1]])}));
  return (
    <View style={styles.art}>
      <Svg width={240} height={190} viewBox="0 0 240 190" style={StyleSheet.absoluteFill}>
        <Circle cx={120} cy={88} r={80} fill={colors.whiteA(0.03)} />
        <Circle cx={120} cy={88} r={80} fill="none" stroke={colors.whiteA(0.1)} strokeWidth={1} strokeDasharray="3 6" />
        <Ellipse cx={120} cy={168} rx={104} ry={16} fill="#1B1B20" />
        <Ellipse cx={120} cy={170} rx={78} ry={10} fill="#202027" />
        <Ellipse cx={120} cy={172} rx={62} ry={6} fill={colors.blackA(0.45)} />
        <Circle cx={36} cy={44} r={2} fill={colors.gold} />
        <Circle cx={206} cy={60} r={1.6} fill={colors.periwinkleSoft} />
        <Circle cx={190} cy={26} r={1.2} fill={colors.whiteA(0.6)} />
        <Path d="M50 92 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z" fill={colors.gold} opacity={0.8} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, float]}>
        <Svg width={240} height={190} viewBox="0 0 240 190">
          {/* roof halves */}
          <Path d="M66 92 L120 52 L120 92 Z" fill="#2E2E36" />
          <Path d="M120 52 L174 92 L120 92 Z" fill="#26262D" />
          <Path d="M60 94 L120 49 L180 94" fill="none" stroke={colors.whiteA(0.35)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {/* four shares of the house */}
          <Rect x={72} y={96} width={46} height={30} rx={3} fill="#24242B" stroke={colors.whiteA(0.14)} />
          <Rect x={122} y={96} width={46} height={30} rx={3} fill="#24242B" stroke={colors.whiteA(0.14)} />
          <Rect x={72} y={130} width={46} height={34} rx={3} fill="#24242B" stroke={colors.whiteA(0.14)} />
          <Rect x={122} y={130} width={46} height={34} rx={3} fill={colors.periwinkle} />
          {/* windows + door */}
          <Rect x={86} y={104} width={18} height={14} rx={2} fill={colors.gold} opacity={0.75} />
          <Rect x={136} y={104} width={18} height={14} rx={2} fill={colors.whiteA(0.12)} />
          <Rect x={86} y={140} width={18} height={24} rx={2} fill={colors.whiteA(0.12)} />
          <Rect x={137} y={140} width={16} height={24} rx={2} fill={colors.onInk} opacity={0.8} />
          <Circle cx={149} cy={153} r={1.4} fill={colors.periwinkle} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.artTag, float, glow]}>
        <Text style={styles.artTagText}>YOUR SHARE</Text>
      </Animated.View>
    </View>
  );
}

export function EmptyPortfolio({onExplore}) {
  return (
    <View style={styles.empty}>
      <EmptyArt />
      <Text style={styles.emptyTitle}>{'Your property portfolio\nis empty'}</Text>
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
  bwrap: {flex: 1},
  bcard: {height: 124, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, justifyContent: 'space-between'},
  bglow: {position: 'absolute', right: -46, top: -54},
  btop: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  bmono: {width: 30, height: 30, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center'},
  bmonoText: {fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 0.96},
  bgo: {width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: colors.whiteA(0.14), alignItems: 'center', justifyContent: 'center'},
  bmid: {marginTop: 'auto'},
  bn: {fontFamily: fonts.extrabold, fontSize: 16, letterSpacing: -0.32, color: colors.white},
  bsub: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label, marginTop: 1},
  bstat: {flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4},
  bup: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.positiveBright},
  bsmall: {fontFamily: fonts.semibold, fontSize: 10.5, color: '#8A8A92'},
  exitTag: {position: 'absolute', left: 12, top: 12},
  flex: {flex: 1, minWidth: 0},
  notice: {padding: 16, gap: 12},
  noticeHead: {flexDirection: 'row', alignItems: 'center', gap: 12},
  noticeIcon: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(241,221,186,0.12)', borderWidth: 1, borderColor: 'rgba(241,221,186,0.3)'},
  noticeName: {fontFamily: fonts.bold, fontSize: 15, color: colors.white, marginTop: 3},
  noticeDay: {fontFamily: fonts.extrabold, fontSize: 18, color: colors.gold},
  noticeOf: {fontFamily: fonts.medium, fontSize: 12, color: colors.muted},
  bar: {height: 6, borderRadius: 3, backgroundColor: colors.whiteA(0.08), overflow: 'hidden'},
  barFill: {height: 6, borderRadius: 3, backgroundColor: colors.gold},
  noticeFoot: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  noticeLeft: {fontFamily: fonts.bold, fontSize: 13, color: colors.text},
  noticeText: {lineHeight: 18},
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
  empty: {alignItems: 'center', paddingHorizontal: 32},
  art: {width: 240, height: 190, marginBottom: 18},
  artTag: {position: 'absolute', left: 146, top: 118, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.periwinkle},
  artTagText: {fontFamily: fonts.extrabold, fontSize: 8, letterSpacing: 1.4, color: colors.onInk},
  // Fixed two-line title + stretch: a one-line fit sat at the edge and Android dropped “empty”.
  emptyTitle: {alignSelf: 'stretch', fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.white, textAlign: 'center'},
  emptyText: {alignSelf: 'stretch', marginTop: 10, lineHeight: 20},
  emptyCta: {marginTop: 20, alignSelf: 'center'},
});
