import React from 'react';
import {Image, Linking, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import DeviceInfo from 'react-native-device-info';
import {BackIcon, GlassCard, Icon, IconButton, PressScale, SectionHeader, Text, colors, fonts, radii, spacing} from '@ui';
import {CONTACT} from '../policies';

const HERO = require('@assets/images/about-hero.jpg');
const WORDMARK = require('@assets/images/fracspace-wordmark.png');

const STATS = [
  ['200+', 'Fractions sold'],
  ['15+', 'Locations'],
  ['100+', 'Investors'],
];

const MISSION = [
  ['◇', 'Transparency', 'Clear documents and honest reporting at every step.'],
  ['⚖', 'Security', 'Compliant structures and professionally run assets.'],
  ['◎', 'Accessibility', 'Lower entry points, without lowering quality.'],
  ['↗', 'Long-term value', 'Steady income and sustainable appreciation.'],
];

const FOUNDER = {
  initials: 'UR',
  name: 'Unnath Reddy',
  role: 'FOUNDER · VISIONARY IN CHIEF',
  bio: 'After years in corporate real estate and entrepreneurship, Unnath founded Fracspace to make property ownership accessible and transparent — and leads its mission to democratise real estate investing.',
  linkedin: 'https://www.linkedin.com/in/unnath-reddy-7b4614188/',
};

function version() {
  try {
    return DeviceInfo.getVersion();
  } catch (e) {
    return '';
  }
}

/** About Fracspace: hero, stats, vision, mission grid, founder, contact. */
export function AboutScreen() {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const open = url => Linking.openURL(url).catch(() => {});

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 40}} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={HERO} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Fracspace property among palms by the backwaters" />
          <LinearGradient
            colors={['rgba(17,17,19,0.55)', 'rgba(17,17,19,0.05)', 'rgba(17,17,19,0.92)']}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <IconButton overPhoto accessibilityLabel="Back" onPress={() => nav.goBack()} style={[styles.back, {top: insets.top + 8}]}>
            <BackIcon />
          </IconButton>
          <View style={styles.heroText}>
            <Image source={WORDMARK} style={styles.wordmark} resizeMode="contain" accessibilityLabel="Fracspace" />
            <Text style={styles.heroTitle} accessibilityRole="header">
              Redefining how India invests in real estate
            </Text>
          </View>
        </View>

        <View style={styles.pad}>
          <Text style={styles.lead}>
            Fracspace makes premium property ownership accessible, transparent and simple. Investors co-own high-quality real estate through structured legal
            frameworks, professional management and technology that tracks every frac.
          </Text>
          <View style={styles.stats}>
            {STATS.map(([v, l], i) => (
              <View key={l} style={[styles.stat, i > 0 && styles.statDivider]}>
                <Text style={styles.statValue}>{v}</Text>
                <Text variant="caption" style={styles.statLabel}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.pad, styles.section]}>
          <View style={styles.tag}>
            <View style={styles.dot} />
            <Text style={styles.tagText}>OUR VISION</Text>
          </View>
          <Text style={styles.vision}>Ownership defined by trust, not by capital</Text>
          <Text variant="small" color="muted" style={styles.visionSub}>
            A future where owning premium property isn’t limited by how much you have — but enabled by technology and trust.
          </Text>
        </View>

        <View style={styles.sectionTight}>
          <SectionHeader title="Our mission" kicker={null} />
          <Text variant="small" color="muted" style={styles.missionSub}>
            Four principles behind every frac
          </Text>
          <View style={styles.grid}>
            {MISSION.map(([g, t, d]) => (
              <View key={t} style={styles.mi}>
                <View style={styles.glyph}>
                  <Text style={styles.glyphText}>{g}</Text>
                </View>
                <Text variant="bodyStrong" style={styles.miTitle}>
                  {t}
                </Text>
                <Text variant="caption" style={styles.miText}>
                  {d}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.pad, styles.sectionTight]}>
          <LinearGradient colors={['#161B32', '#141217']} locations={[0, 0.7]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={styles.quote}>
            <View style={styles.founderRow}>
              <View style={styles.fav}>
                <Text style={styles.favText}>{FOUNDER.initials}</Text>
              </View>
              <View>
                <Text style={styles.founderName}>{FOUNDER.name}</Text>
                <Text style={styles.founderRole}>{FOUNDER.role}</Text>
              </View>
            </View>
            <Text style={styles.bio}>{FOUNDER.bio}</Text>
            <PressScale to={0.94} onPress={() => open(FOUNDER.linkedin)} accessibilityRole="link" style={styles.linkedin}>
              <Text style={styles.linkText}>View LinkedIn ↗</Text>
            </PressScale>
          </LinearGradient>
        </View>

        <View style={styles.sectionTight}>
          <SectionHeader title="Get in touch" />
          <View style={styles.pad}>
            <GlassCard style={styles.contact}>
              <ContactRow icon="pin" text={CONTACT.address} />
              <ContactRow icon="mail" text={CONTACT.email} onPress={() => open(`mailto:${CONTACT.email}`)} />
              <ContactRow icon="phone" text={CONTACT.phones.join(' · ')} onPress={() => open(`tel:${CONTACT.phones[0].replace(/\s/g, '')}`)} />
            </GlassCard>
            <View style={styles.socials}>
              {CONTACT.social.map(s => (
                <PressScale key={s.label} to={0.88} onPress={() => open(s.url)} accessibilityRole="link" accessibilityLabel={s.label} style={styles.soc}>
                  <Icon name={s.icon} size={18} color={colors.textSoft} />
                </PressScale>
              ))}
            </View>
            <Text variant="caption" center style={styles.copy}>
              © {new Date().getFullYear()} Fracspace Private Limited{version() ? ` · Version ${version()}` : ''}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function ContactRow({icon, text, onPress}) {
  return (
    <View style={styles.crow}>
      <Icon name={icon} size={16} color={colors.label} />
      <Text style={[styles.crowText, onPress && styles.crowLink]} onPress={onPress} accessibilityRole={onPress ? 'link' : undefined}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  pad: {paddingHorizontal: spacing.gutter},
  hero: {height: 360, overflow: 'hidden', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: colors.bgRaised},
  back: {position: 'absolute', left: 16},
  heroText: {position: 'absolute', left: 20, right: 20, bottom: 24},
  wordmark: {height: 22, width: 131, tintColor: colors.white},
  heroTitle: {fontFamily: fonts.extrabold, fontSize: 27, lineHeight: 31, letterSpacing: -0.54, color: colors.white, marginTop: 14},
  lead: {fontFamily: fonts.regular, fontSize: 14, lineHeight: 23, color: '#D6CFC3', paddingTop: 20},
  stats: {flexDirection: 'row', marginTop: 18, borderRadius: 22, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  stat: {flex: 1, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center'},
  statDivider: {borderLeftWidth: 1, borderLeftColor: colors.hairline},
  statValue: {fontFamily: fonts.extrabold, fontSize: 22, color: colors.ink, letterSpacing: -0.22},
  statLabel: {fontSize: 11, marginTop: 2},
  section: {paddingTop: 34},
  sectionTight: {paddingTop: 30},
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    height: 24,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(245,245,247,0.3)',
    backgroundColor: 'rgba(245,245,247,0.08)',
  },
  dot: {width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink},
  tagText: {fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.ink},
  vision: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 25, color: colors.textStrong, marginTop: 12},
  visionSub: {fontSize: 13, lineHeight: 21, marginTop: 8},
  missionSub: {paddingHorizontal: spacing.gutter, marginTop: -10, marginBottom: 14},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: spacing.gutter},
  mi: {width: '48.5%', flexGrow: 1, flexBasis: '45%', padding: 14, borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  glyph: {width: 36, height: 36, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.1)'},
  glyphText: {fontSize: 16, color: colors.ink},
  miTitle: {marginTop: 10},
  miText: {lineHeight: 17, marginTop: 2},
  quote: {padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(222,222,222,0.25)'},
  founderRow: {flexDirection: 'row', alignItems: 'center', gap: 14},
  fav: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0E0D10',
    borderWidth: 2,
    borderColor: 'rgba(222,222,222,0.6)',
  },
  favText: {fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink},
  founderName: {fontFamily: fonts.bold, fontSize: 16, color: colors.white},
  founderRole: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 1.54, color: colors.textSoft, marginTop: 3},
  bio: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: '#D6CFC3', marginTop: 14},
  linkedin: {alignSelf: 'flex-start', marginTop: 12},
  linkText: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.periwinkle},
  contact: {paddingHorizontal: 16, paddingVertical: 4},
  crow: {flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 12},
  crowText: {flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.navText},
  crowLink: {color: colors.text},
  socials: {flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 16},
  soc: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.whiteA(0.1)},
  copy: {fontSize: 11, marginTop: 20},
});
