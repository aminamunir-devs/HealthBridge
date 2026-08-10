import  { useState } from 'react';

export default function Login({ onLoginSuccess }) {
  const [selectedRole, setSelectedRole] = useState('Doctor'); // 'Doctor' or 'Patient'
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
        // Ensure user logged in under their correct role
        if (data.role !== selectedRole && data.role !== 'Admin') {
          setError(`Account found, but it is registered as a ${data.role}, not a ${selectedRole}.`);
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
        setError(data.message || 'Authentication failed');
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError('Cannot connect to server.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-100">
        
        {/* Role Toggle Tabs */}
        <div className="flex bg-gray-100 p-1 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => {
              setSelectedRole('Doctor');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              selectedRole === 'Doctor'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            🩺 Doctor Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedRole('Patient');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              selectedRole === 'Patient'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            👤 Patient Sign In
          </button>
        </div>

        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            {selectedRole} Portal
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Sign in with your registered credentials
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 text-rose-600 text-xs p-3 rounded-lg mb-4 border border-rose-100 text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="user@healthbridge.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
              Password
            </label>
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
            Log In as {selectedRole}
          </button>
        </form>

      </div>
    </div>
  );
}