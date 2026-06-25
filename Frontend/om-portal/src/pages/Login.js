import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function Login() {
  const navigate = useNavigate();
  
  //These store what the user types
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    //Check fields aren't empty
    if (!username || !password) {
      setError('Please enter both username and password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.post('http://localhost:8000/api/accounts/login', {
        username,
        password
      });

      //Save user info to browser storage
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));

      //Send admins to dashboard, regular users to chat
      if (response.data.user.is_admin) {
        navigate('/dashboard');
      } else {
        navigate('/chat');
      }

    } catch (err) {
      setError('Invalid username or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  //Allow pressing Enter to login
  const handleKeyPress = (e) => {
    if (e.key === 'Enter') handleLogin();
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #001529 0%, #003a70 100%)'
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px' }}>
        
        {/* Logo / Title */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ fontSize: '48px' }}>🤖</div>
          <h2 style={{ fontSize: '22px', fontWeight: '700', marginTop: '8px' }}>
            Digital O&M Employee
          </h2>
          <p style={{ color: '#888', fontSize: '14px', marginTop: '4px' }}>
            Operations & Maintenance Portal
          </p>
        </div>

        {/* Error message */}
        {error && <div className="alert-error">{error}</div>}

        {/* Username field */}
        <div className="form-group">
          <label>Username</label>
          <input
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyPress={handleKeyPress}
          />
        </div>

        {/* Password field */}
        <div className="form-group">
          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyPress={handleKeyPress}
          />
        </div>

        {/* Login button */}
        <button
          className="btn-primary"
          onClick={handleLogin}
          disabled={loading}
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>

        <p style={{ 
          textAlign: 'center', 
          marginTop: '16px', 
          fontSize: '12px', 
          color: '#aaa' 
        }}>
          Contact your O&M administrator if you need access
        </p>
      </div>
    </div>
  );
}

export default Login;