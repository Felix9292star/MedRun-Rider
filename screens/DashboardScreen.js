import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRider } from '../context/AuthContext';
import { subscribeToMyDeliveries, riderSignOut } from '../services/riderService';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { RC } from '../theme';

const STATUS = {
  paid:             { label: 'Ready for Pickup', color: RC.success,  bg: RC.successLight },
  out_for_delivery: { label: 'Out for Delivery',  color: RC.accent,   bg: RC.accentLight  },
  delivered:        { label: 'Delivered',          color: RC.textSub,  bg: 'rgba(125,133,144,0.12)' },
};

function DeliveryCard({ item, onPress }) {
  const meta   = STATUS[item.status] ?? STATUS.paid;
  const active = item.status !== 'delivered';

  return (
    <TouchableOpacity style={[s.card, !active && s.cardDone]} onPress={onPress} activeOpacity={0.88}>
      {/* Top row */}
      <View style={s.cardTop}>
        <View style={s.idRow}>
          <View style={s.orderIconBox}>
            <Ionicons name="bicycle" size={16} color={RC.accent} />
          </View>
          <View>
            <Text style={s.orderId}>#{item.id.slice(-6).toUpperCase()}</Text>
            <Text style={s.pharmacyName}>{item.pharmacy?.name}</Text>
          </View>
          {active && <View style={s.activeDot} />}
        </View>
        <View style={[s.badge, { backgroundColor: meta.bg }]}>
          <Text style={[s.badgeText, { color: meta.color }]}>{meta.label}</Text>
        </View>
      </View>

      {/* Address */}
      {item.pharmacy?.address && (
        <View style={s.addrRow}>
          <Ionicons name="location-outline" size={13} color={RC.textSub} />
          <Text style={s.addrText} numberOfLines={1}>{item.pharmacy.address}</Text>
        </View>
      )}

      {/* ETA */}
      {item.estimatedDelivery && (
        <View style={s.etaRow}>
          <Ionicons name="time-outline" size={13} color={RC.warning} />
          <Text style={s.etaText}>ETA: {item.estimatedDelivery}</Text>
        </View>
      )}

      {/* CTA */}
      {active && (
        <View style={s.ctaRow}>
          <Text style={s.ctaText}>Tap to open map</Text>
          <Ionicons name="arrow-forward" size={14} color={RC.accent} />
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function DashboardScreen({ navigation }) {
  const { rider, setRider } = useRider();
  const [deliveries, setDeliveries] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [toggling,   setToggling]   = useState(false);

  const toggleAvailability = async () => {
    if (!rider?.phone) return;
    setToggling(true);
    const newStatus = !rider.isActive;
    await updateDoc(doc(db, 'riders', rider.phone.replace(/\s/g, '')), { isActive: newStatus });
    setRider(prev => ({ ...prev, isActive: newStatus }));
    setToggling(false);
  };

  useEffect(() => {
    if (!rider?.phone) return;
    const unsub = subscribeToMyDeliveries(rider.phone, (data) => {
      setDeliveries(data.filter(d => ['paid', 'out_for_delivery', 'delivered'].includes(d.status)));
      setLoading(false);
    });
    return () => unsub();
  }, [rider?.phone]);

  const active    = deliveries.filter(d => d.status !== 'delivered').length;
  const initials  = rider?.firstName?.[0] ?? '?';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Header */}
      <LinearGradient colors={['#161B22', '#0D1117']} style={s.header}>
        <View style={s.headerLeft}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>
          <View>
            <Text style={s.greeting}>Hello, {rider?.firstName || 'Rider'}</Text>
            <View style={s.statusRow}>
              <View style={[s.onlineDot, { backgroundColor: active > 0 ? RC.success : RC.textMuted }]} />
              <Text style={s.statusText}>{active > 0 ? `${active} active deliver${active > 1 ? 'ies' : 'y'}` : 'No active deliveries'}</Text>
            </View>
          </View>
        </View>
        {/* Availability toggle */}
        <TouchableOpacity
          style={[s.availBtn, { backgroundColor: rider?.isActive ? RC.successLight : 'rgba(125,133,144,0.12)' }]}
          onPress={toggleAvailability}
          disabled={toggling}
          activeOpacity={0.85}
        >
          <View style={[s.availDot, { backgroundColor: rider?.isActive ? RC.success : RC.textMuted }]} />
          <Text style={[s.availText, { color: rider?.isActive ? RC.success : RC.textSub }]}>
            {rider?.isActive ? 'On Duty' : 'Off Duty'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.logoutBtn} onPress={riderSignOut} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={18} color={RC.error} />
        </TouchableOpacity>
      </LinearGradient>

      {/* Stats strip */}
      {deliveries.length > 0 && (
        <View style={s.statsStrip}>
          {[
            { label: 'Total',     value: deliveries.length,                                   color: RC.text    },
            { label: 'Active',    value: active,                                               color: RC.accent  },
            { label: 'Delivered', value: deliveries.filter(d => d.status === 'delivered').length, color: RC.success },
          ].map(stat => (
            <View key={stat.label} style={s.statItem}>
              <Text style={[s.statNum, { color: stat.color }]}>{stat.value}</Text>
              <Text style={s.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      )}

      {/* List */}
      {loading ? (
        <ActivityIndicator color={RC.accent} style={{ marginTop: 80 }} />
      ) : (
        <FlatList
          data={deliveries}
          keyExtractor={d => d.id}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={s.sectionTitle}>
              {deliveries.length > 0 ? 'Your Deliveries' : ''}
            </Text>
          }
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIcon}>
                <Ionicons name="bicycle-outline" size={40} color={RC.textMuted} />
              </View>
              <Text style={s.emptyTitle}>No deliveries yet</Text>
              <Text style={s.emptySub}>
                You'll see assigned deliveries here once the pharmacy dispatches an order to your phone number.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <DeliveryCard
              item={item}
              onPress={() => navigation.navigate('ActiveDelivery', { orderId: item.id })}
            />
          )}
          ListFooterComponent={<View style={{ height: 40 }} />}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: RC.bg },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: RC.border },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: RC.accentLight, borderWidth: 1.5, borderColor: RC.accentBorder, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontWeight: '800', color: RC.accent },
  greeting: { fontSize: 17, fontWeight: '800', color: RC.text, marginBottom: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  onlineDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, color: RC.textSub },
  availBtn: { flexDirection:'row', alignItems:'center', gap:6, paddingVertical:7, paddingHorizontal:13, borderRadius:99 },
  availDot: { width:8, height:8, borderRadius:4 },
  availText: { fontSize:12, fontWeight:'700' },
  logoutBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(248,81,73,0.1)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(248,81,73,0.2)' },

  statsStrip: { flexDirection: 'row', backgroundColor: RC.bgCard, borderBottomWidth: 1, borderBottomColor: RC.border },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  statNum: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5, marginBottom: 1 },
  statLabel: { fontSize: 11, color: RC.textSub, fontWeight: '500' },

  list: { paddingHorizontal: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: RC.textSub, textTransform: 'uppercase', letterSpacing: 0.8, paddingTop: 16, paddingBottom: 8 },

  card: { backgroundColor: RC.bgCard, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: RC.border },
  cardDone: { opacity: 0.55 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  orderIconBox: { width: 38, height: 38, borderRadius: 10, backgroundColor: RC.accentLight, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC.accentBorder },
  orderId: { fontSize: 14, fontWeight: '800', color: RC.text, fontFamily: 'monospace' },
  pharmacyName: { fontSize: 12, color: RC.textSub, marginTop: 1 },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: RC.accent, marginLeft: 'auto' },
  badge: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: 99, flexShrink: 0 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  addrText: { fontSize: 12, color: RC.textSub, flex: 1 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  etaText: { fontSize: 12, color: RC.warning, fontWeight: '600' },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: RC.divider, marginTop: 2 },
  ctaText: { fontSize: 12, color: RC.accent, fontWeight: '600' },

  empty: { alignItems: 'center', marginTop: 70, paddingHorizontal: 40, gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: RC.bgCard, borderWidth: 1, borderColor: RC.border, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: RC.text },
  emptySub: { fontSize: 13, color: RC.textSub, textAlign: 'center', lineHeight: 20 },
});
