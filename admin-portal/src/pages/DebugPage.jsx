import { useState } from 'react';
import apiClient from '../api/api';

export const DebugPage = () => {
  const [output, setOutput] = useState('');

  const log = (message, data) => {
    const timestamp = new Date().toLocaleTimeString();
    const entry = data ? `[${timestamp}] ${message}: ${JSON.stringify(data, null, 2)}` : `[${timestamp}] ${message}`;
    setOutput(prev => prev + '\n' + entry);
    console.log(message, data);
  };

  const handleTestAuth = async () => {
    setOutput('');
    log('🔐 Testing /debug-me endpoint...');
    try {
      const response = await apiClient.get('/debug-me');
      log('✅ Success', response.data);
    } catch (err) {
      log('❌ Error', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        message: err.message,
      });
    }
  };

  const handleTestAlerts = async () => {
    setOutput('');
    log('🚨 Testing /admin/security-alerts endpoint...');
    try {
      const response = await apiClient.get('/admin/security-alerts');
      log('✅ Success', response.data);
    } catch (err) {
      log('❌ Error', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        message: err.message,
      });
    }
  };

  const handleTestAnalytics = async () => {
    setOutput('');
    log('📊 Testing /admin/analytics endpoint...');
    try {
      const response = await apiClient.get('/admin/analytics');
      log('✅ Success', response.data);
    } catch (err) {
      log('❌ Error', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        message: err.message,
      });
    }
  };

  return (
    <div style={{
      padding: '40px',
      backgroundColor: '#EFE6D8',
      minHeight: '100vh',
      fontFamily: 'system-ui',
    }}>
      <h1>🔧 Debug Tools</h1>
      
      <div style={{
        backgroundColor: '#FAF7F2',
        padding: '20px',
        borderRadius: '12px',
        marginBottom: '20px',
        border: '1px solid #E6DDCF',
      }}>
        <h3>📋 Current Auth State</h3>
        <p><strong>Role:</strong> {localStorage.getItem('user_role') || '❌ Missing'}</p>
        <p><strong>User ID:</strong> {localStorage.getItem('user_id') || '❌ Missing'}</p>
        <p><strong>Token:</strong> {localStorage.getItem('access_token') ? '✅ Set' : '❌ Missing'}</p>
      </div>

      <div style={{
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
        marginBottom: '30px',
      }}>
        <button
          onClick={handleTestAuth}
          style={{
            padding: '12px 20px',
            cursor: 'pointer',
            backgroundColor: '#3A6F6F',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
          }}
        >
          Test Auth
        </button>
        <button
          onClick={handleTestAlerts}
          style={{
            padding: '12px 20px',
            cursor: 'pointer',
            backgroundColor: '#8FAF9F',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
          }}
        >
          Test Alerts
        </button>
        <button
          onClick={handleTestAnalytics}
          style={{
            padding: '12px 20px',
            cursor: 'pointer',
            backgroundColor: '#D4A373',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
          }}
        >
          Test Analytics
        </button>
      </div>

      <div style={{
        backgroundColor: '#2C2C2C',
        color: '#22DD22',
        padding: '20px',
        borderRadius: '8px',
        fontFamily: 'monospace',
        fontSize: '12px',
        whiteSpace: 'pre-wrap',
        wordWrap: 'break-word',
        minHeight: '300px',
        maxHeight: '500px',
        overflow: 'auto',
        border: '1px solid #444',
      }}>
        {output || '> Click a button to test API endpoints...'}
      </div>

      <p style={{ marginTop: '20px', color: '#666', fontSize: '14px' }}>
        💡 Check the browser console (F12) for more detailed logs
      </p>
    </div>
  );
};
