import React, { useState } from 'react';
import './SignUpScreen.css';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../apiConfig';

function SignUpScreen() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    age: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreed: false,
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.agreed) {
      alert('Please agree to the Terms and Conditions.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    try {
      // Naya caretaker account register — baad me /auth/login same email se.
      const response = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          age: parseInt(formData.age, 10),
          email: formData.email,
          password: formData.password,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        alert('Account created successfully!');
        navigate('/login', { replace: true });
      } else {
        alert(`Error: ${result.detail}`);
      }
    } catch {
      alert('Could not connect to the backend. Is FastAPI running?');
    }
  };

  return (
    <div className="mj-app-shell signup-screen signup-mj">
      <header className="signup-brand-bar">
        <Link to="/" className="signup-brand-link">
          Memory Jogger
        </Link>
      </header>

      <div className="signup-layout">
        <div className="signup-banner">
          <p className="signup-eyebrow">Caretaker account</p>
          <h2>Join Memory Jogger</h2>
          <p>Manage patients, personal memories, and gentle training — in one calm workspace.</p>
        </div>

        <div className="signup-stack">
          <div className="signup-card mj-card">
            <h1 className="signup-card-title">Create account</h1>
            <p className="signup-card-sub">All fields are required unless noted.</p>

            <form className="signup-form" id="signUpForm" onSubmit={handleSubmit}>
              <div className="name-row">
                <div className="form-group">
                  <label htmlFor="su-first">First name</label>
                  <input
                    id="su-first"
                    type="text"
                    name="firstName"
                    placeholder="First name"
                    required
                    autoComplete="given-name"
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="su-last">Last name</label>
                  <input
                    id="su-last"
                    type="text"
                    name="lastName"
                    placeholder="Last name"
                    required
                    autoComplete="family-name"
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="su-age">Age</label>
                <input
                  id="su-age"
                  type="number"
                  name="age"
                  placeholder="Your age"
                  required
                  min="1"
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="su-email">Email</label>
                <input
                  id="su-email"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="su-pass">Password</label>
                <input
                  id="su-pass"
                  type="password"
                  name="password"
                  placeholder="Create a strong password"
                  required
                  autoComplete="new-password"
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="su-pass2">Confirm password</label>
                <input
                  id="su-pass2"
                  type="password"
                  name="confirmPassword"
                  placeholder="Repeat password"
                  required
                  autoComplete="new-password"
                  onChange={handleChange}
                />
              </div>
            </form>

            <div className="signup-card-footer">
              <div className="agreement">
                <input type="checkbox" name="agreed" id="agreed" onChange={handleChange} />
                <label htmlFor="agreed">
                  I agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>
                </label>
              </div>

              <button type="submit" form="signUpForm" className="signup-submit">
                Create account
              </button>

              <p className="signup-switch">
                Already registered? <Link to="/login">Sign in</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SignUpScreen;
