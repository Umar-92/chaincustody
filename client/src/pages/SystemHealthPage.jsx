import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Button, Spinner, Alert, Table } from 'react-bootstrap';
import { Activity, RefreshCw, Server, Database, Clock } from 'lucide-react';

export default function SystemHealthPage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
      const response = await fetch(`${apiBase}/health`);
      const data = await response.json();
      setHealth(data);
    } catch (err) {
      setError(err.message || 'Unable to reach /api/health endpoint.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const dbConnected = health?.database?.status === 'connected';

  return (
    <Container className="py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">System &amp; Database Health</h1>
          <p className="text-secondary mb-0">
            Live connectivity check against <span className="cc-mono">/api/health</span>
          </p>
        </div>
        <Button variant="primary" onClick={fetchHealth} disabled={loading}>
          {loading ? (
            <>
              <Spinner size="sm" animation="border" className="me-2" />
              Checking...
            </>
          ) : (
            <>
              <RefreshCw size={16} className="me-2" />
              Refresh Status
            </>
          )}
        </Button>
      </div>

      {error && (
        <Alert variant="danger">
          <strong>API Unreachable:</strong> {error}
        </Alert>
      )}

      {health && (
        <Card className="cc-card">
          <Card.Header className="bg-white border-bottom py-3 d-flex justify-content-between align-items-center">
            <span className="fw-bold d-flex align-items-center gap-2">
              <Activity size={18} className="text-primary" />
              MongoDB Atlas Connection Telemetry
            </span>
            <span
              className={`cc-status-pill ${
                dbConnected
                  ? 'bg-success bg-opacity-10 text-success'
                  : 'bg-danger bg-opacity-10 text-danger'
              }`}
            >
              <span
                className={`cc-status-dot ${dbConnected ? 'bg-success' : 'bg-danger'}`}
              />
              {health.database?.status?.toUpperCase() || 'UNKNOWN'}
            </span>
          </Card.Header>
          <Card.Body className="p-0">
            <Table responsive className="mb-0 align-middle">
              <tbody>
                <tr>
                  <th className="ps-4 text-secondary fw-medium" style={{ width: '35%' }}>
                    <Server size={15} className="me-2" />
                    Service Status
                  </th>
                  <td className="cc-mono">{health.status}</td>
                </tr>
                <tr>
                  <th className="ps-4 text-secondary fw-medium">
                    <Database size={15} className="me-2" />
                    Cluster Host
                  </th>
                  <td className="cc-mono">{health.database?.host || 'N/A'}</td>
                </tr>
                <tr>
                  <th className="ps-4 text-secondary fw-medium">
                    <Database size={15} className="me-2" />
                    Database Name
                  </th>
                  <td className="cc-mono">{health.database?.name || 'N/A'}</td>
                </tr>
                <tr>
                  <th className="ps-4 text-secondary fw-medium">
                    <Clock size={15} className="me-2" />
                    Ping Latency
                  </th>
                  <td className="cc-mono">
                    {health.database?.pingLatencyMs != null
                      ? `${health.database.pingLatencyMs} ms`
                      : 'N/A'}
                  </td>
                </tr>
                <tr>
                  <th className="ps-4 text-secondary fw-medium">Timestamp</th>
                  <td className="cc-mono">{health.timestamp}</td>
                </tr>
              </tbody>
            </Table>
          </Card.Body>
        </Card>
      )}
    </Container>
  );
}
