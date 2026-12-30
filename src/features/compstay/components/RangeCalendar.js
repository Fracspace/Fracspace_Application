// `.cal`: month grid with check-in → check-out range, plus the `.cio` summary.
import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {GlassCard, PressScale, Text, colors, fonts, ls} from '@ui';
import {canGoBack, monthCells, monthLabel, nightsBetween, nightsLabel, shortDate} from '../logic';

const WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function RangeCalendar({cin, cout, onPick, max = null}) {
  const now = new Date();
  const [ym, setYm] = useState({y: (cin || now).getFullYear(), m: (cin || now).getMonth()});
  const cells = useMemo(() => monthCells(ym.y, ym.m, {cin, cout}, undefined, max), [ym, cin, cout, max]);
  const step = d => {
    const x = new Date(ym.y, ym.m + d, 1);
    if (d < 0 && !canGoBack(ym.y, ym.m)) {
      return;
    }
    setYm({y: x.getFullYear(), m: x.getMonth()});
  };
  const range = !!(cin && cout);

  return (
    <GlassCard radius={20} padding={14} inset>
      <View style={styles.calh}>
        <PressScale to={0.9} onPress={() => step(-1)} accessibilityLabel="Previous month" style={[styles.cnav, !canGoBack(ym.y, ym.m) && styles.off]}>
          <Text style={styles.cnavT}>‹</Text>
        </PressScale>
        <Text style={styles.month}>{monthLabel(ym.y, ym.m)}</Text>
        <PressScale to={0.9} onPress={() => step(1)} accessibilityLabel="Next month" style={styles.cnav}>
          <Text style={styles.cnavT}>›</Text>
        </PressScale>
      </View>
      <View style={styles.grid}>
        {WD.map((w, i) => (
          <Text key={`w${i}`} style={styles.wd}>
            {w}
          </Text>
        ))}
        {cells.map(c => {
          if (!c.day) {
            return <View key={c.key} style={styles.cell} />;
          }
          const edge = c.start || c.end;
          return (
            <Pressable
              key={c.key}
              disabled={c.past || c.blocked}
              onPress={() => onPick(c.date)}
              accessibilityRole="button"
              accessibilityLabel={`${c.day} ${monthLabel(ym.y, ym.m)}`}
              accessibilityState={{selected: edge, disabled: c.past || c.blocked}}
              style={styles.cell}>
              {c.inRange ? <View style={styles.band} /> : null}
              {c.start && range ? <View style={[styles.band, styles.half, styles.right]} /> : null}
              {c.end && range ? <View style={[styles.band, styles.half]} /> : null}
              {edge ? <View style={styles.pick} /> : null}
              <Text style={[styles.dy, (c.past || c.blocked) && styles.past, edge && styles.dyOn]}>{c.day}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.cio}>
        <View style={styles.flex}>
          <Text style={styles.cioK}>CHECK-IN</Text>
          <Text style={styles.cioV}>{shortDate(cin)}</Text>
        </View>
        <Text style={styles.ar}>→</Text>
        <View style={styles.flex}>
          <Text style={styles.cioK}>CHECK-OUT</Text>
          <Text style={styles.cioV}>{shortDate(cout)}</Text>
        </View>
        <View style={styles.ncnt}>
          <Text style={styles.ncntT}>{nightsLabel(nightsBetween(cin, cout))}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  calh: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6},
  cnav: {width: 34, height: 34, borderRadius: 10, backgroundColor: '#232327', alignItems: 'center', justifyContent: 'center'},
  off: {opacity: 0.35},
  cnavT: {fontFamily: fonts.bold, fontSize: 18, lineHeight: 22, color: colors.textSoft, includeFontPadding: false},
  month: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  wd: {width: `${100 / 7}%`, textAlign: 'center', fontFamily: fonts.bold, fontSize: 10.5, color: '#6B6B70', paddingVertical: 6},
  cell: {width: `${100 / 7}%`, height: 38, marginBottom: 2, alignItems: 'center', justifyContent: 'center'},
  band: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(245,245,247,0.1)'},
  half: {right: '50%'},
  right: {left: '50%', right: 0},
  pick: {position: 'absolute', top: 2, bottom: 2, left: 4, right: 4, borderRadius: 12, backgroundColor: colors.ink},
  dy: {fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textSoft},
  past: {color: '#3F3C38'},
  dyOn: {fontFamily: fonts.extrabold, color: colors.onInk},
  cio: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline},
  cioK: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.12, 9.5), color: '#8E8E93'},
  cioV: {marginTop: 3, fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  ar: {fontFamily: fonts.bold, fontSize: 14, color: colors.ink},
  ncnt: {height: 24, paddingHorizontal: 9, borderRadius: 999, justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.1)'},
  ncntT: {fontFamily: fonts.extrabold, fontSize: 10.5, color: colors.ink},
});
