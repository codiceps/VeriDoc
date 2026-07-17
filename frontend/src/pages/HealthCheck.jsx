import { useState, useEffect } from 'react';
import { checkHealth } from '../services/api';

export default function HealthCheck() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkHealth()
      .then(setData)
      .catch(setError);
  }, []);

  if (error) return <p style={{ color: 'red' }}>Backend unreachable: {error.message}</p>;
  if (!data) return <p>Checking backend connection...</p>;

  return (
    <div>
      <h1>SiValidDoc</h1>
      <p>Backend status: <strong>{data.status}</strong></p>
      <p>Database: <strong>{data.db}</strong></p>
    </div>
  );
}
