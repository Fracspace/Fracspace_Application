import React, {useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {Header, GlassCard, Screen, Text, colors, fonts, radii} from '@ui';
import {POSTCARDS, postcardById} from '../data';

const BODY = '#CFC8BD';
const CREAM = '#ECE5D8';

/** Text runs: strings, or {b: 'bold'} (rendered white + bold, like `.pst p b`). */
function Runs({runs, style}) {
  const list = typeof runs === 'string' ? [runs] : runs;
  return (
    <Text style={style}>
      {list.map((r, i) =>
        typeof r === 'string' ? (
          r
        ) : (
          <Text key={i} style={styles.bold}>
            {r.b}
          </Text>
        ),
      )}
    </Text>
  );
}

/** Photo that keeps its aspect, with a placeholder tint while loading. */
function Photo({uri, alt, aspect = 1.5, style}) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.photo, {aspectRatio: aspect}, style]}>
      {!failed && (
        <Image source={{uri}} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={alt} onError={() => setFailed(true)} />
      )}
    </View>
  );
}

function Block({block}) {
  switch (block.type) {
    case 'p':
      return <Runs runs={block.text} style={styles.p} />;
    case 'h':
      return (
        <Text style={block.level === 2 ? styles.h2 : styles.h} accessibilityRole="header">
          {block.text}
        </Text>
      );
    case 'img':
      return <Photo uri={block.uri} alt={block.alt} aspect={block.aspect} style={styles.img} />;
    case 'side':
      // `.pimg.side` floats right at 40%; RN has no float, so text and image sit side by side.
      return (
        <View style={styles.side}>
          <Runs runs={block.text} style={[styles.p, styles.sideText]} />
          <Photo uri={block.uri} alt={block.alt} aspect={block.aspect} style={styles.sideImg} />
        </View>
      );
    case 'list':
      return (
        <View style={styles.list}>
          {block.items.map((it, i) => {
            const runs = Array.isArray(it) || typeof it === 'string' ? it : it.text;
            return (
              <View key={i} style={styles.li}>
                <Text style={styles.bullet}>•</Text>
                <Runs runs={runs} style={[styles.p, styles.liText]} />
                {it.img ? <Photo uri={it.img.uri} alt={it.img.alt} aspect={it.img.aspect} style={styles.liImg} /> : null}
              </View>
            );
          })}
        </View>
      );
    case 'quote':
      return (
        <View style={styles.quote}>
          <Runs runs={block.text} style={[styles.p, styles.quoteText]} />
        </View>
      );
    default:
      return null; // unknown block from newer content: skip
  }
}

/**
 * A postcard (travel story). `route.params.id` is the postcard id; the old
 * `Blogfor` param ('VaranasiBlog' …) also works so legacy links keep opening.
 */
export function PostcardScreen({route}) {
  const key = route?.params?.id ?? route?.params?.Blogfor;
  const pc = postcardById(key) ?? POSTCARDS[0];

  return (
    <Screen scroll withTabBar={false} header={<Header title="Postcards" back />}>
      <GlassCard inset style={styles.card}>
        <View style={styles.dashed} pointerEvents="none" />
        <View style={styles.meta}>
          <Text style={styles.brand}>FRACSPACE</Text>
          {pc.date ? <Text style={styles.date}>{pc.date}</Text> : <View style={styles.flex} />}
          {pc.readMins ? (
            <View style={styles.read}>
              <Text style={styles.readText}>{pc.readMins} min read</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {pc.title}
          {pc.titleAccent ? (
            <Text style={styles.titleAccent}>
              {': '}
              {pc.titleAccent}
            </Text>
          ) : null}
        </Text>
        {pc.cover ? <Photo uri={pc.cover.uri} alt={pc.cover.alt} style={styles.img} /> : null}
        {pc.blocks.map((b, i) => (
          <Block key={i} block={b} />
        ))}
        {pc.author ? (
          <View style={styles.sign}>
            <View style={styles.dash} />
            <Text style={styles.signName}>{pc.author.name}</Text>
            <Text style={styles.signRole}>{pc.author.role}</Text>
          </View>
        ) : null}
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {marginHorizontal: 16, marginTop: 4, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 26},
  dashed: {position: 'absolute', top: 8, left: 8, right: 8, bottom: 8, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(236,229,216,0.12)'},
  meta: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSoft},
  brand: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 2.86, color: CREAM},
  date: {flex: 1, textAlign: 'right', fontFamily: fonts.regular, fontSize: 11.5, color: '#8E887F'},
  read: {height: 24, paddingHorizontal: 10, borderRadius: radii.pill, borderWidth: 1, borderColor: 'rgba(236,229,216,0.22)', justifyContent: 'center'},
  readText: {fontFamily: fonts.bold, fontSize: 11, color: CREAM},
  title: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, color: colors.white, marginVertical: 14},
  titleAccent: {fontFamily: fonts.medium, color: '#E6E0D6'},
  p: {fontFamily: fonts.regular, fontSize: 14, lineHeight: 24.5, color: BODY, marginBottom: 14},
  bold: {fontFamily: fonts.bold, color: colors.white},
  h: {fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 23, color: colors.white, marginTop: 6, marginBottom: 10},
  h2: {fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: CREAM, marginTop: 4, marginBottom: 8},
  photo: {width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: colors.bgRaised},
  img: {marginBottom: 14},
  side: {flexDirection: 'row', gap: 12, alignItems: 'flex-start'},
  sideText: {flex: 1},
  sideImg: {width: '40%', marginTop: 4, marginBottom: 8},
  list: {marginBottom: 4},
  li: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  bullet: {fontFamily: fonts.bold, fontSize: 14, lineHeight: 24.5, color: CREAM},
  liText: {flex: 1, marginBottom: 10},
  liImg: {width: 88, borderRadius: 10, marginBottom: 10},
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.periwinkle,
    backgroundColor: 'rgba(159,180,255,0.07)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  quoteText: {marginBottom: 0, color: colors.textSoft},
  sign: {marginTop: 6, gap: 2},
  dash: {width: 16, height: 2, backgroundColor: CREAM, marginBottom: 8},
  signName: {fontFamily: fonts.serifItalic, fontSize: 18, color: '#F4EFE6'},
  signRole: {fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 0.48, color: colors.muted},
});
