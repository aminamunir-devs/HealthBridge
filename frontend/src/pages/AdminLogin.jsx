import  { useState } from 'react';

export default function AdminLogin({ onLoginSuccess }) {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok) {
        if (data.role !== 'Admin') {
          setError('Access Denied: You are not authorized as an Admin.');
          return;
        }

        localStorage.setItem('token', data.token);
        const loggedInUser = {
          _id: data._id,
          name: data.name,
          email: data.email,
          role: data.role,
        };
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        onLoginSuccess(loggedInUser);
      } else {
        setError(data.message || 'Admin login failed');
      }
    } catch (err) {
      console.error('Admin login error:', err);
      setError('Cannot connect to server.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-100">
        
        <div className="text-center mb-6">
          <span className="inline-block bg-blue-50 text-blue-600 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider mb-2">
            Admin Portal
          </span>
          <h2 className="text-2xl font-bold text-gray-900">Administrator Sign In</h2>
          <p className="text-xs text-gray-500 mt-1">Sign in with system admin credentials</p>
        </div>

        {error && (
          <div className="bg-rose-50 text-rose-600 text-xs p-3 rounded-lg mb-4 border border-rose-100 text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Admin Email</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="admin@healthbridge.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Password</label>
            <input
              type="password"
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition shadow-xs cursor-pointer mt-2"
          >
            Log In as Admin
          </button>
        </form>

      </div>
    </div>
  );
}