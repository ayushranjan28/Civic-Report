import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, Image, ActivityIndicator, ScrollView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import client from '../api/client';

export default function CreateReportScreen({ navigation }) {
  const [image, setImage] = useState(null);
  const [location, setLocation] = useState(null);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Pothole');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission to access location was denied');
        return;
      }
      let loc = await Location.getCurrentPositionAsync({});
      setLocation(loc.coords);
    })();
  }, []);

  const pickImage = async () => {
    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
    });
    if (!result.canceled) {
      setImage(result.assets[0]);
    }
  };

  const submitReport = async () => {
    if (!description || !category) {
      Alert.alert('Error', 'Please provide a description and category.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('description', description);
      formData.append('category', category);
      
      if (location) {
        formData.append('latitude', location.latitude.toString());
        formData.append('longitude', location.longitude.toString());
      }
      
      if (image) {
        // Need to create a file object for React Native FormData
        const filename = image.uri.split('/').pop() || 'photo.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        
        formData.append('media', {
          uri: Platform.OS === 'ios' ? image.uri.replace('file://', '') : image.uri,
          name: filename,
          type
        });
      }

      await client.post('/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      Alert.alert('Success', 'Report submitted successfully!');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
    setSubmitting(false);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.label}>Category</Text>
      <TextInput
        style={styles.input}
        value={category}
        onChangeText={setCategory}
        placeholder="e.g. Pothole, Garbage"
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, { height: 80 }]}
        value={description}
        onChangeText={setDescription}
        placeholder="Describe the issue..."
        multiline
      />

      <View style={styles.locBox}>
        <Text style={styles.label}>Location</Text>
        <Text style={styles.locText}>
          {location ? `✓ Captured (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)})` : 'Locating...'}
        </Text>
      </View>

      <View style={styles.imageBox}>
        <Button title="Take Photo" onPress={pickImage} color="#6366f1" />
        {image && (
          <Image source={{ uri: image.uri }} style={styles.preview} />
        )}
      </View>

      {submitting ? (
        <ActivityIndicator size="large" color="#6366f1" style={{ marginTop: 20 }} />
      ) : (
        <Button title="Submit Report" onPress={submitReport} color="#10b981" />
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
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    backgroundColor: '#f9fafb'
  },
  locBox: {
    marginBottom: 16
  },
  locText: {
    color: '#6b7280',
    fontSize: 14
  },
  imageBox: {
    marginBottom: 24,
    alignItems: 'flex-start'
  },
  preview: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginTop: 12
  }
});
