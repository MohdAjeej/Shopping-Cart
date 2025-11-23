import React, { useState } from 'react';
import axios from 'axios';
import './Login.css';

const API_BASE_URL = 'http://localhost:3001';

function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignup, setIsSignup] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignup) {
        // create new user
        await axios.post(`${API_BASE_URL}/users`, {
          username,
          password
        });
        // auto login after signup - better UX
        const loginResponse = await axios.post(`${API_BASE_URL}/users/login`, {
          username,
          password
        });
        onLogin(loginResponse.data.token, loginResponse.data.user);
      } else {
        // regular login
        const response = await axios.post(`${API_BASE_URL}/users/login`, {
          username,
          password
        });
        onLogin(response.data.token, response.data.user);
      }
    } catch (error) {
      if (error.response && error.response.status === 401) {
        window.alert('Invalid username/password');
      } else if (error.response) {
        window.alert(error.response.data.error || 'An error occurred');
      } else {
        window.alert('Network error. Please check if the server is running.'); // helpful for debugging
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h2>{isSignup ? 'Sign Up' : 'Login'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              placeholder="Enter username"
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter password"
            />
          </div>
          <button type="submit" disabled={loading}>
            {loading ? 'Loading...' : (isSignup ? 'Sign Up' : 'Login')}
          </button>
        </form>
        <p className="toggle-text">
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <span onClick={() => setIsSignup(!isSignup)} className="toggle-link">
            {isSignup ? 'Login' : 'Sign Up'}
          </span>
        </p>
      </div>
    </div>
  );
}

export default Login;
