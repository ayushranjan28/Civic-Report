import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [userToken, setUserToken] = useState(null);
  const [user, setUser] = useState(null);

  // Load token on startup
  const loadToken = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (token) {
        setUserToken(token);
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUser(payload);
      }
    } catch (e) {
      console.error('Failed to load token', e);
    }
  };

  useEffect(() => {
    loadToken();
  }, []);

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const response = await client.post('/auth/login', { email, password });
      const token = response.data.data.token;
      setUserToken(token);
      await AsyncStorage.setItem('userToken', token);
      const payload = JSON.parse(atob(token.split('.')[1]));
      setUser(payload);
    } catch (e) {
      setIsLoading(false);
      throw e;
    }
    setIsLoading(false);
  };

  const register = async (name, email, phone, password) => {
    setIsLoading(true);
    try {
      // Create user with CITIZEN role by default
      const response = await client.post('/auth/register', { name, email, phone, password, role: 'CITIZEN' });
      const token = response.data.data.token;
      setUserToken(token);
      await AsyncStorage.setItem('userToken', token);
      const payload = JSON.parse(atob(token.split('.')[1]));
      setUser(payload);
    } catch (e) {
      setIsLoading(false);
      throw e;
    }
    setIsLoading(false);
  };

  const logout = async () => {
    setIsLoading(true);
    setUserToken(null);
    setUser(null);
    await AsyncStorage.removeItem('userToken');
    setIsLoading(false);
  };

  return (
    <AuthContext.Provider value={{ login, register, logout, isLoading, userToken, user }}>
      {children}
    </AuthContext.Provider>
  );
};
