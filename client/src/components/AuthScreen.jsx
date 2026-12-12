import { useState } from 'react';
import { Container, Row, Col, Card, Button, Form, Spinner, Badge } from 'react-bootstrap';
import { Shield, Lock, FlaskConical, Gavel, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const DEMO_ROLES = [
  {
    role: 'Officer',
    title: 'Investigating Officer',
    desc: 'Create cases, log seized evidence, and initiate custody transfers.',
    icon: Shield,
    accent: 'primary',
  },
  {
    role: 'LabTech',
    title: 'Forensic Lab Technician',
    desc: 'Receive transferred evidence, run lab tests, and submit findings.',
    icon: FlaskConical,
    accent: 'info',
  },
  {
    role: 'Judge',
    title: 'Presiding Judge',
    desc: 'Inspect trial-ready dossiers and admit verified items as court exhibits.',
    icon: Gavel,
    accent: 'warning',
  },
  {
    role: 'Admin',
    title: 'System Administrator',
    desc: 'Audit immutable logs, manage users, and inspect MongoDB index stats.',
    icon: ShieldCheck,
    accent: 'danger',
  },
];

export default function AuthScreen() {
  const { demoLogin, login } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submittingRole, setSubmittingRole] = useState(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const handleDemo = async (role) => {
    setSubmittingRole(role);
    try {
      const signedIn = await demoLogin(role);
      notifySuccess('Demo Session Active', `Authenticated as ${signedIn.name} (${signedIn.role})`);
    } catch (err) {
      notifyError(err, 'Demo login failed');
    } finally {
      setSubmittingRole(null);
    }
  };

  const handleStandardLogin = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const signedIn = await login(email, password);
      notifySuccess('Authenticated', `Welcome back, ${signedIn.name}`);
    } catch (err) {
      notifyError(err, 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <Container className="py-5">
      <Row className="g-4 align-items-stretch justify-content-center">
        <Col lg={7}>
          <Card className="cc-card h-100 p-3 p-md-4">
            <div className="d-flex align-items-center gap-2 mb-2">
              <Badge bg="dark">DEMO ROLE ACCESS</Badge>
              <span className="small text-secondary">Instant JWT Role Testing</span>
            </div>
            <h1 className="h4 fw-bold mb-1">ChainCustody Command Center</h1>
            <p className="text-secondary small mb-4">
              Select a forensic or judicial role below to launch an authenticated workspace session.
            </p>

            <Row className="g-3">
              {DEMO_ROLES.map(({ role, title, desc, icon: Icon, accent }) => (
                <Col sm={6} key={role}>
                  <Card className="h-100 border">
                    <Card.Body className="d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <span className={`cc-stat-icon bg-${accent} bg-opacity-10 text-${accent}`}>
                            <Icon size={20} />
                          </span>
                          <div>
                            <div className="fw-bold">{role}</div>
                            <div className="small text-secondary">{title}</div>
                          </div>
                        </div>
                        <p className="small text-secondary mb-3">{desc}</p>
                      </div>
                      <Button
                        variant={accent === 'warning' ? 'outline-dark' : `outline-${accent}`}
                        size="sm"
                        disabled={Boolean(submittingRole)}
                        onClick={() => handleDemo(role)}
                      >
                        {submittingRole === role ? (
                          <>
                            <Spinner size="sm" animation="border" className="me-2" />
                            Signing in...
                          </>
                        ) : (
                          `Sign in as ${role}`
                        )}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>

        <Col lg={5}>
          <Card className="cc-card h-100 p-3 p-md-4">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="cc-stat-icon bg-primary bg-opacity-10 text-primary">
                <Lock size={20} />
              </span>
              <div>
                <h2 className="h5 fw-bold mb-0">Credential Sign In</h2>
                <div className="small text-secondary">Standard email &amp; password JWT login</div>
              </div>
            </div>

            <Form onSubmit={handleStandardLogin}>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Agency Email</Form.Label>
                <Form.Control
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@chaincustody.local"
                />
              </Form.Group>

              <Form.Group className="mb-4">
                <Form.Label className="small fw-semibold">Password</Form.Label>
                <Form.Control
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </Form.Group>

              <Button type="submit" variant="primary" className="w-100" disabled={loggingIn}>
                {loggingIn ? (
                  <>
                    <Spinner size="sm" animation="border" className="me-2" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    <KeyRound size={16} className="me-2" />
                    Sign In with Credentials
                  </>
                )}
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
