// Board "B · 13 · Property listing": back / search / filters, Domestic | Global
// tabs, and the property cards. Answers the legacy `Home` route (params
// {details} are ignored: the list comes from Redux, as on the old screen).
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, Keyboard, RefreshControl, StyleSheet, TextInput, View} from 'react-native';
import Animated, {FadeInUp} from 'react-native-reanimated';
import Svg, {Circle, Defs, Ellipse, Path, RadialGradient, Stop} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useSelector} from 'react-redux';
import {BackIcon, Button, IconButton, Pill, PressScale, Screen, SegmentedTabs, Sheet, Text, colors, fonts, radii, spacing} from '@ui';
import {useProperties, useSaved} from '@features/home';
import {ListingCard} from '../components/ListingCard';
import {brandChips, facets, listTitle, listingOf, regionOf} from '../logic';

const REGIONS = [
  {key: 'dom', label: 'Domestic'},
  {key: 'global', label: 'Global'},
];

/** `.app::before`: periwinkle light from the top right. */
function Glow() {
  return (
    <Svg width={460} height={380} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="lg" cx="70%" cy="0%" rx="90%" ry="70%">
          <Stop offset="0" stopColor="#6E8CFF" stopOpacity={0.16} />
          <Stop offset="0.45" stopColor="#6E8CFF" stopOpacity={0.04} />
          <Stop offset="1" stopColor="#6E8CFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={322} cy={0} rx={414} ry={266} fill="url(#lg)" />
    </Svg>
  );
}

function SearchIcon({color = colors.white, size = 18}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={2} />
      <Path d="m16 16 4 4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function FilterIcon({color = colors.white}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={16} cy={7} r={2} stroke={color} strokeWidth={1.8} />
      <Circle cx={10} cy={17} r={2} stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

/** `.gbtn` / `.gbtn.on`: round header button that turns light while active. */
function ToggleButton({on, onPress, label, Glyph, badge}) {
  return (
    <View>
      {on ? (
        <PressScale to={0.88} duration={400} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.onBtn}>
          <Glyph color={colors.onInk} />
        </PressScale>
      ) : (
        <IconButton accessibilityLabel={label} onPress={onPress}>
          <Glyph color={colors.white} />
        </IconButton>
      )}
      {badge ? <View style={styles.badge} pointerEvents="none" /> : null}
    </View>
  );
}

/** `.fc` brand chip with its `.fdot`: periwinkle for Fracspace, white (black when on) for Dreamscape. */
function BrandChips({chips, value, onChange}) {
  if (!chips.length) {
    return null;
  }
  return (
    <View style={styles.bchips}>
      {chips.map(c => {
        const on = (value || 'all') === c.key;
        const dot = c.key === 'all' ? null : <View style={[styles.fdot, c.key === 'dreamscape' && (on ? styles.fdotDsOn : styles.fdotDs)]} />;
        return <Pill key={c.key} label={c.label} left={dot} selected={on} onPress={() => onChange(c.key === 'all' ? null : c.key)} />;
      })}
    </View>
  );
}

function FilterGroup({title, options, selected, onToggle}) {
  if (options.length < 2) {
    return null;
  }
  return (
    <View style={styles.fg}>
      <Text variant="label">{title}</Text>
      <View style={styles.fchips}>
        {options.map(o => (
          <Pill key={o.key} label={`${o.label} · ${o.count}`} selected={selected.includes(o.key)} onPress={() => onToggle(o.key)} />
        ))}
      </View>
    </View>
  );
}

export function ListingScreen() {
  const nav = useNavigation();
  const {forSale, loading, refresh} = useProperties();
  const saved = useSaved();
  const prior = useSelector(s => s.home?.prior);
  const [region, setRegion] = useState(prior && prior !== 'India' ? 'global' : 'dom');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState([]);
  const [cities, setCities] = useState([]);
  const [brand, setBrand] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const input = useRef(null);
  const sheet = useRef(null);
  const openFilters = useCallback(() => {
    // Close the search keyboard so it doesn't sit over the filter sheet.
    Keyboard.dismiss();
    sheet.current?.present();
  }, []);

  const inRegion = useMemo(() => forSale.filter(p => regionOf(p) === region), [forSale, region]);
  const typeOpts = useMemo(() => facets(inRegion, 'P_Type'), [inRegion]);
  const cityOpts = useMemo(() => facets(inRegion, 'city'), [inRegion]);
  const chips = useMemo(() => brandChips(inRegion), [inRegion]);
  const pick = chips.length ? brand : null;
  const cards = useMemo(() => listingOf(forSale, {region, query, types, cities, brand: pick}), [forSale, region, query, types, cities, pick]);
  const filtered = !!query.trim() || types.length > 0 || cities.length > 0;
  const filterCount = types.length + cities.length;

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery('');
      input.current?.blur();
    } else {
      setSearchOpen(true);
      // Focus after the row has mounted (no autoFocus: it fights the layout on Android).
      setTimeout(() => input.current?.focus(), 250);
    }
  };

  const changeRegion = r => {
    setRegion(r);
    setBrand(null);
    setTypes([]);
    setCities([]);
  };

  const toggleIn = setter => key => setter(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));

  const open = useCallback(c => nav.navigate('Property', {details: c.raw, Id: c.id}), [nav]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const renderItem = useCallback(
    ({item, index}) => <ListingCard card={item} index={index} liked={saved.liked.has(item.id)} canSave={saved.canSave} onOpen={open} onLike={saved.toggle} />,
    [saved.liked, saved.canSave, saved.toggle, open],
  );

  const header = (
    <View>
      <View style={styles.hdr}>
        <IconButton accessibilityLabel="Back" onPress={() => nav.goBack()}>
          <BackIcon />
        </IconButton>
        <View style={styles.hdrRight}>
          <ToggleButton on={searchOpen} label={searchOpen ? 'Close search' : 'Search'} onPress={toggleSearch} Glyph={SearchIcon} />
          <ToggleButton badge={filterCount > 0} label={filterCount ? `Filters, ${filterCount} on` : 'Filters'} onPress={openFilters} Glyph={FilterIcon} />
        </View>
      </View>
      {searchOpen ? (
        <Animated.View entering={FadeInUp.duration(350)} style={styles.srchRow}>
          <View style={styles.srch}>
            <SearchIcon color="#8E8E93" />
            <TextInput
              ref={input}
              value={query}
              onChangeText={setQuery}
              placeholder="Search properties or cities"
              placeholderTextColor="#7E7E84"
              style={styles.input}
              returnKeyType="search"
              accessibilityLabel="Search properties"
            />
          </View>
        </Animated.View>
      ) : null}
      <View style={styles.tabs}>
        <SegmentedTabs options={REGIONS} value={region} onChange={changeRegion} />
      </View>
      <BrandChips chips={chips} value={pick} onChange={setBrand} />
      <View style={styles.titleRow}>
        <Text style={styles.h2} accessibilityRole="header">
          {listTitle(region, filtered, pick)}
        </Text>
        <Text style={styles.count}>
          {cards.length} {cards.length === 1 ? 'property' : 'properties'}
        </Text>
      </View>
    </View>
  );

  const empty =
    loading && !forSale.length ? (
      <ActivityIndicator color={colors.text} style={styles.loading} />
    ) : (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No properties found</Text>
        <Text style={styles.emptyText}>Try another city or switch region.</Text>
      </View>
    );

  return (
    <Screen withTabBar={false}>
      <Glow />
      <FlatList
        data={cards}
        keyExtractor={c => c.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Gap}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}
      />
      <Sheet ref={sheet}>
        <Text variant="h3">Filters</Text>
        <FilterGroup title="Property type" options={typeOpts} selected={types} onToggle={toggleIn(setTypes)} />
        <FilterGroup title="City" options={cityOpts} selected={cities} onToggle={toggleIn(setCities)} />
        {typeOpts.length < 2 && cityOpts.length < 2 ? <Text style={styles.emptyText}>Nothing to filter in this region yet.</Text> : null}
        <View style={styles.sheetBtns}>
          <Button
            title="Reset"
            variant="ghost"
            style={styles.flex}
            onPress={() => {
              setTypes([]);
              setCities([]);
            }}
          />
          <Button title={`Show ${cards.length}`} style={styles.flex} onPress={() => sheet.current?.dismiss()} />
        </View>
      </Sheet>
    </Screen>
  );
}

const Gap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  flex: {flex: 1},
  glow: {position: 'absolute', top: 0, right: -70},
  list: {paddingHorizontal: spacing.gutter, paddingBottom: 60},
  hdr: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 18},
  hdrRight: {flexDirection: 'row', gap: 10},
  onBtn: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
  badge: {position: 'absolute', top: 4, right: 4, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.periwinkle, borderWidth: 1.5, borderColor: colors.bg},
  srchRow: {paddingTop: 12},
  srch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.glassMid,
    borderWidth: 1,
    borderColor: colors.whiteA(0.1),
  },
  input: {flex: 1, minWidth: 0, padding: 0, fontFamily: fonts.regular, fontSize: 14, color: colors.white},
  tabs: {paddingTop: 12},
  titleRow: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: 22, paddingBottom: 12},
  h2: {fontFamily: fonts.bold, fontSize: 18, color: colors.textStrong},
  count: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  gap: {height: 14},
  loading: {marginTop: 60},
  empty: {padding: 28, alignItems: 'center', borderRadius: radii.lg, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.border},
  emptyTitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.text},
  emptyText: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label, marginTop: 6, textAlign: 'center'},
  fg: {marginTop: 18, gap: 10},
  fchips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  bchips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 14},
  fdot: {width: 7, height: 7, borderRadius: 4, backgroundColor: colors.periwinkle},
  fdotDs: {backgroundColor: '#F5F5F7'},
  fdotDsOn: {backgroundColor: '#111113'},
  sheetBtns: {flexDirection: 'row', gap: 10, marginTop: 24},
});
