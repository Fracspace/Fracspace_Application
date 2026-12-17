import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Bone, GlassCard, Pill, SectionHeader, Skeleton, Text, colors, fonts, spacing} from '@ui';
import {inr} from '@utils/money';
import {RentalData} from '@legacy/index';
import {bookingsOf} from '../logic';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = d => (d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : '');

/** The tab's shape while the bookings load: filter pills, heading, booking rows. */
function LoadingRows() {
  return (
    <Skeleton accessibilityLabel="Loading guest bookings">
      <View style={styles.filters}>
        {[104, 64, 64].map((w, i) => (
          <Bone key={i} style={[styles.skPill, {width: w}]} />
        ))}
      </View>
      <View style={styles.section}>
        <Bone style={styles.skTitle} />
        <Bone style={styles.skSub} />
        <GlassCard radius={22} inset>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={[styles.row, i > 0 && styles.divider]}>
              <Bone style={styles.init} />
              <View style={[styles.flex, styles.skLines]}>
                <Bone style={styles.skName} />
                <Bone style={styles.skDates} />
              </View>
              <Bone style={styles.skAmt} />
            </View>
          ))}
        </GlassCard>
      </View>
    </Skeleton>
  );
}

/** Guest bookings tab. Bookings exist only once the property is 100% complete. */
export function GuestBookings({propertyId, complete}) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [sort, setSort] = useState('newest');
  const [year, setYear] = useState(null);
  const [month, setMonth] = useState(null);

  useEffect(() => {
    if (!complete || !propertyId) {
      setList([]);
      return;
    }
    let live = true;
    RentalData(JSON.stringify({propertyId}))
      .then(({data}) => live && setList(bookingsOf(data?.data)))
      .catch(() => {
        if (live) {
          setError(true);
          setList([]);
        }
      });
    return () => {
      live = false;
    };
  }, [propertyId, complete]);

  const years = useMemo(() => [...new Set((list || []).map(b => b.checkIn?.getFullYear()).filter(Boolean))].sort((a, b) => b - a), [list]);
  const months = useMemo(() => [...new Set((list || []).filter(b => b.checkIn?.getFullYear() === year).map(b => b.checkIn.getMonth()))].sort((a, b) => a - b), [list, year]);

  const shown = useMemo(() => {
    let l = (list || []).filter(b => (!year || b.checkIn?.getFullYear() === year) && (month == null || b.checkIn?.getMonth() === month));
    l = [...l].sort((a, b) => (sort === 'highest' ? b.amount - a.amount : (b.checkIn?.getTime() || 0) - (a.checkIn?.getTime() || 0)));
    return l;
  }, [list, year, month, sort]);
  const filtered = sort !== 'newest' || year || month != null;
  const sales = shown.reduce((s, b) => s + b.amount, 0);

  if (list === null) {
    return <LoadingRows />;
  }

  return (
    <View>
      {list.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filtered && (
            <Pill
              label="Reset"
              onPress={() => {
                setSort('newest');
                setYear(null);
                setMonth(null);
              }}
              style={styles.reset}
            />
          )}
          <Pill label={sort === 'newest' ? 'Sort: Newest' : 'Sort: Highest'} selected={sort === 'highest'} onPress={() => setSort(s => (s === 'newest' ? 'highest' : 'newest'))} />
          {years.map(y => (
            <Pill
              key={y}
              label={String(y)}
              selected={year === y}
              onPress={() => {
                setYear(v => (v === y ? null : y));
                setMonth(null);
              }}
            />
          ))}
          {year && months.map(m => <Pill key={m} label={MONTHS[m]} selected={month === m} onPress={() => setMonth(v => (v === m ? null : m))} />)}
        </ScrollView>
      )}

      <View style={styles.section}>
        <SectionHeader title="Guest booking details" kicker={null} style={styles.noPad} />
        <Text variant="small" color="muted" style={styles.sub}>
          Stays at this property
        </Text>
        {filtered && shown.length > 0 && (
          <Text variant="label" style={styles.sales}>
            {month != null ? `${MONTHS[month]} ${year} sales` : year ? `${year} sales` : 'Total sales'} · <Text style={styles.salesVal}>{inr(sales)}</Text>
          </Text>
        )}
        {shown.length === 0 ? (
          <GlassCard radius={22} style={styles.empty}>
            <Text style={styles.emptyTitle}>{error ? 'Couldn’t load bookings' : 'No guest bookings yet'}</Text>
            <Text variant="caption" center>
              {error ? 'Please try again later.' : 'Bookings will appear here once the property is open for stays.'}
            </Text>
          </GlassCard>
        ) : (
          <GlassCard radius={22} inset>
            {shown.map((b, i) => (
              <View key={b.id} style={[styles.row, i > 0 && styles.divider]}>
                <View style={styles.init}>
                  <Text style={styles.initText}>{b.initials}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {b.name}
                  </Text>
                  <Text variant="caption" style={styles.mt2}>
                    {fmt(b.checkIn)} – {fmt(b.checkOut)} {b.checkOut?.getFullYear() || ''}
                    {b.nights ? ` · ${b.nights} night${b.nights === 1 ? '' : 's'}` : ''}
                  </Text>
                  {b.via ? <Pill variant="tag" label={b.via} style={styles.via} /> : null}
                </View>
                <Text style={[styles.amt, !b.amount && styles.comp]}>{b.amount ? inr(b.amount) : 'Complimentary'}</Text>
              </View>
            ))}
          </GlassCard>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  mt2: {marginTop: 2},
  filters: {flexDirection: 'row', gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 16},
  skPill: {height: 32, borderRadius: 16},
  skTitle: {width: 190, height: 20, marginBottom: 8},
  skSub: {width: 120, height: 12, marginBottom: 16},
  skLines: {gap: 8, paddingTop: 4},
  skName: {width: '58%', height: 13},
  skDates: {width: '82%', height: 10},
  skAmt: {width: 64, height: 14, marginTop: 4},
  reset: {borderColor: 'rgba(255,120,110,0.4)'},
  section: {paddingHorizontal: spacing.gutter, paddingTop: 22},
  noPad: {paddingHorizontal: 0},
  sub: {marginTop: -10, marginBottom: 14},
  sales: {marginBottom: 10},
  salesVal: {fontFamily: fonts.extrabold, color: colors.positive},
  empty: {paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 6},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14},
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  init: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.1)'},
  initText: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.white},
  name: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  via: {marginTop: 6, height: 20},
  amt: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.positive},
  comp: {fontSize: 12, color: colors.periwinkle},
});

