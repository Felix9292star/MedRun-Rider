import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Linking, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  subscribeToOrder, updateRiderLocation, markDelivered,
} from '../services/riderService';
import { fetchRoute } from '../utils/directions';
import * as Notifications from 'expo-notifications';
import { RC } from '../theme';

export default function ActiveDeliveryScreen({ navigation, route }) {
  const { orderId } = route.params;
  const mapRef = useRef(null);

  const [order,          setOrder]          = useState(null);
  const [riderCoords,    setRiderCoords]    = useState(null);
  const [customerCoords, setCustomerCoords] = useState(null);
  const [routeCoords,    setRouteCoords]    = useState([]);
  const [delivering,     setDelivering]     = useState(false);
  const locationWatcher = useRef(null);
  const routeTimer      = useRef(null);

  useEffect(() => {
    const unsub = subscribeToOrder(orderId, (data) => {
      setOrder(data);
      if (data.customerLocation) {
        const newCoords = { latitude: data.customerLocation.lat, longitude: data.customerLocation.lng };
        setCustomerCoords(prev => {
          // Notify rider the first time customer location appears
          if (!prev) {
            Notifications.scheduleNotificationAsync({
              content: { title: 'Customer Is Online', body: 'Customer location is now visible on the map.', sound: true },
              trigger: null,
            }).catch(() => {});
          }
          return newCoords;
        });
      }
    });
    return () => unsub();
  }, [orderId]);

  useEffect(() => {
    startTracking();
    return () => {
      locationWatcher.current?.remove();
      clearInterval(routeTimer.current);
    };
  }, []);

  const startTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Enable location to share your position with the customer.');
      return;
    }
    locationWatcher.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 10 },
      async (loc) => {
        const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setRiderCoords(coords);
        await updateRiderLocation(orderId, loc.coords);
      },
    );
  };

  useEffect(() => {
    if (!riderCoords || !customerCoords) return;
    refreshRoute();
    routeTimer.current = setInterval(refreshRoute, 20000);
    return () => clearInterval(routeTimer.current);
  }, [riderCoords?.latitude, customerCoords?.latitude]);

  const refreshRoute = async () => {
    if (!riderCoords || !customerCoords) return;
    try {
      const coords = await fetchRoute(riderCoords, customerCoords);
      if (coords.length) setRouteCoords(coords);
    } catch { /* non-fatal */ }
  };

  useEffect(() => {
    if (riderCoords && customerCoords && mapRef.current) {
      mapRef.current.fitToCoordinates([riderCoords, customerCoords], {
        edgePadding: { top: 100, right: 80, bottom: 80, left: 80 },
        animated: true,
      });
    }
  }, [riderCoords?.latitude, customerCoords?.latitude]);

  const handleDelivered = () => {
    Alert.alert('Mark as Delivered', 'Confirm the customer has received their order?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          setDelivering(true);
          await markDelivered(orderId);
          locationWatcher.current?.remove();
          clearInterval(routeTimer.current);
          navigation.goBack();
        },
      },
    ]);
  };

  if (!order) {
    return (
      <View style={s.loading}>
        <ActivityIndicator color={RC.accent} size="large" />
      </View>
    );
  }

  const initialRegion = riderCoords
    ? { ...riderCoords, latitudeDelta: 0.02, longitudeDelta: 0.02 }
    : { latitude: 5.6037, longitude: -0.1870, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  const isDelivered = order.status === 'delivered';

  return (
    <View style={s.container}>
      {/* Full-screen map */}
      <MapView
        ref={mapRef}
        style={s.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        showsTraffic={true}
        showsBuildings={true}
      >
        {riderCoords && (
          <Marker coordinate={riderCoords} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={s.riderPin}>
              <Ionicons name="bicycle" size={16} color="#fff" />
            </View>
          </Marker>
        )}
        {customerCoords && (
          <Marker coordinate={customerCoords} anchor={{ x: 0.5, y: 1 }}>
            <View style={s.customerPin}>
              <Ionicons name="home" size={13} color="#fff" />
            </View>
          </Marker>
        )}
        {routeCoords.length > 0 && (
          <Polyline
            coordinates={routeCoords}
            strokeColor={RC.accent}
            strokeWidth={4}
            lineCap="round"
            lineJoin="round"
          />
        )}
      </MapView>

      {/* Back button */}
      <SafeAreaView style={s.topOverlay} edges={['top']} pointerEvents="box-none">
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.85}>
          <Ionicons name="arrow-back" size={20} color={RC.text} />
        </TouchableOpacity>
      </SafeAreaView>

      {/* Bottom panel */}
      <View style={s.panel}>
        {/* Order ID + pharmacy */}
        <View style={s.panelTop}>
          <View style={s.panelMeta}>
            <Text style={s.panelLabel}>ACTIVE DELIVERY</Text>
            <Text style={s.panelOrderId}>#{order.id.slice(-6).toUpperCase()}</Text>
            <Text style={s.panelPharmacy}>{order.pharmacy?.name}</Text>
          </View>
          {order.estimatedDelivery && (
            <View style={s.etaChip}>
              <Ionicons name="time-outline" size={13} color={RC.warning} />
              <Text style={s.etaChipText}>{order.estimatedDelivery}</Text>
            </View>
          )}
        </View>

        {/* Live status indicators */}
        <View style={s.indicators}>
          <View style={s.indicator}>
            <View style={[s.indDot, { backgroundColor: riderCoords ? RC.success : RC.textMuted }]} />
            <Text style={s.indText}>{riderCoords ? 'Your location shared' : 'Getting GPS…'}</Text>
          </View>
          <View style={s.indicator}>
            <View style={[s.indDot, { backgroundColor: customerCoords ? RC.blue : RC.textMuted }]} />
            <Text style={s.indText}>{customerCoords ? 'Customer location visible' : 'Waiting for customer…'}</Text>
          </View>
          <View style={s.indicator}>
            <View style={[s.indDot, { backgroundColor: routeCoords.length ? RC.warning : RC.textMuted }]} />
            <Text style={s.indText}>{routeCoords.length ? 'Route active' : 'Fetching route…'}</Text>
          </View>
        </View>

        {/* Action buttons */}
        <View style={s.actions}>
          {/* Navigate to customer */}
          <TouchableOpacity
            style={s.navBtn}
            onPress={() => {
              if (!customerCoords) return;
              const { latitude: lat, longitude: lng } = customerCoords;
              const url = Platform.OS === 'ios'
                ? `maps://?daddr=${lat},${lng}&dirflg=d`
                : `google.navigation:q=${lat},${lng}`;
              Linking.openURL(url).catch(() =>
                Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`)
              );
            }}
            activeOpacity={0.85}
            disabled={!customerCoords}
          >
            <Ionicons name="navigate" size={18} color={RC.success} />
            <Text style={s.navText}>Navigate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.callBtn}
            onPress={() => order.customerPhone && Linking.openURL(`tel:${order.customerPhone}`)}
            activeOpacity={0.85}
          >
            <Ionicons name="call" size={18} color={RC.accent} />
            <Text style={s.callText}>Call</Text>
          </TouchableOpacity>

          {!isDelivered ? (
            <TouchableOpacity
              style={[s.deliverBtn, delivering && { opacity: 0.6 }]}
              onPress={handleDelivered}
              disabled={delivering}
              activeOpacity={0.88}
            >
              <LinearGradient colors={[RC.success, '#00A87E']} style={s.deliverGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                {delivering
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <>
                      <Ionicons name="checkmark-circle" size={18} color="#fff" />
                      <Text style={s.deliverText}>Mark Delivered</Text>
                    </>
                }
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={s.completedChip}>
              <Ionicons name="checkmark-circle" size={16} color={RC.success} />
              <Text style={s.completedText}>Order Delivered</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: RC.bg },
  loading:   { flex: 1, backgroundColor: RC.bg, alignItems: 'center', justifyContent: 'center' },
  map:       { flex: 1 },

  riderPin:    { width: 36, height: 36, borderRadius: 18, backgroundColor: RC.accent,    alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff' },
  customerPin: { width: 32, height: 32, borderRadius: 16, backgroundColor: RC.blue,      alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff' },

  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0 },
  backBtn: { margin: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: RC.bgCard, borderWidth: 1, borderColor: RC.border, alignItems: 'center', justifyContent: 'center' },

  panel: { backgroundColor: RC.bgCard, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, borderTopWidth: 1, borderTopColor: RC.border, gap: 14 },

  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  panelMeta: {},
  panelLabel: { fontSize: 10, fontWeight: '700', color: RC.textMuted, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 3 },
  panelOrderId: { fontSize: 20, fontWeight: '800', color: RC.text, letterSpacing: -0.3, marginBottom: 2 },
  panelPharmacy: { fontSize: 13, color: RC.textSub },
  etaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,179,71,0.12)', paddingVertical: 6, paddingHorizontal: 11, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,179,71,0.25)' },
  etaChipText: { fontSize: 12, fontWeight: '700', color: RC.warning },

  indicators: { backgroundColor: RC.bgMuted, borderRadius: 12, padding: 12, gap: 7 },
  indicator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  indDot: { width: 8, height: 8, borderRadius: 4 },
  indText: { fontSize: 12, color: RC.textSub },

  actions: { flexDirection: 'row', gap: 10 },
  navBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 52, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, borderColor: RC.successLight, backgroundColor: RC.successLight },
  navText: { fontSize: 14, fontWeight: '700', color: RC.success },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 52, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, borderColor: RC.accentBorder, backgroundColor: RC.accentLight },
  callText: { fontSize: 14, fontWeight: '700', color: RC.accent },
  deliverBtn: { flex: 1, borderRadius: 14, overflow: 'hidden' },
  deliverGrad: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  deliverText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  completedChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 14, backgroundColor: RC.successLight, borderWidth: 1, borderColor: 'rgba(0,212,160,0.3)' },
  completedText: { fontSize: 14, fontWeight: '700', color: RC.success },
});
