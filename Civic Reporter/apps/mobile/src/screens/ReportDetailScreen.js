import React from 'react';
import { View, Text, StyleSheet, Image, ScrollView, Platform } from 'react-native';

const BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export default function ReportDetailScreen({ route }) {
  const { report } = route.params;

  const getStatusColor = (status) => {
    switch (status) {
      case 'SUBMITTED': return '#f59e0b';
      case 'ACKNOWLEDGED': return '#8b5cf6';
      case 'IN_PROGRESS': return '#3b82f6';
      case 'RESOLVED': return '#10b981';
      default: return '#6b7280';
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.category}>{report.category}</Text>
        <View style={[styles.badge, { backgroundColor: getStatusColor(report.status) + '20', borderColor: getStatusColor(report.status) }]}>
          <Text style={[styles.badgeText, { color: getStatusColor(report.status) }]}>{report.status}</Text>
        </View>
      </View>
      
      <Text style={styles.date}>Reported on {new Date(report.createdAt).toLocaleString()}</Text>

      <Text style={styles.label}>Description</Text>
      <Text style={styles.body}>{report.title || report.description || 'No description provided.'}</Text>

      {report.latitude && report.longitude && (
        <>
          <Text style={styles.label}>Location</Text>
          <Text style={styles.body}>{report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}</Text>
        </>
      )}

      {report.mediaUrl && (
        <View style={styles.mediaContainer}>
          <Text style={styles.label}>Attached Photo</Text>
          <Image 
            source={{ uri: `${BASE_URL}${report.mediaUrl}` }} 
            style={styles.image} 
            resizeMode="cover"
          />
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  category: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827'
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700'
  },
  date: {
    color: '#6b7280',
    fontSize: 14,
    marginBottom: 20
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
    marginTop: 16
  },
  body: {
    fontSize: 16,
    color: '#4b5563',
    lineHeight: 24
  },
  mediaContainer: {
    marginTop: 20
  },
  image: {
    width: '100%',
    height: 250,
    borderRadius: 12,
    marginTop: 8,
    backgroundColor: '#f3f4f6'
  }
});
