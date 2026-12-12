import { useEffect, useRef, useState } from 'react';
import { Navbar, Nav, Container, Form, Spinner, Dropdown, Badge } from 'react-bootstrap';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Shield,
  Search,
  LayoutDashboard,
  Activity,
  LogOut,
  UserCheck,
  PackageSearch,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { apiRequest } from '../services/apiClient.js';

const ROLES = ['Officer', 'LabTech', 'Judge', 'Admin'];

export default function CommandHeader() {
  const { user, demoLogin, logout } = useAuth();
  const { notifyError, notifySuccess } = useToast();
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedTerm = useDebounce(searchTerm, 300);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const query = debouncedTerm.trim();
    if (!user || query.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setDropdownOpen(true);

    Promise.allSettled([
      apiRequest(`/evidence/barcode/${encodeURIComponent(query)}`),
      apiRequest(`/cases/${encodeURIComponent(query)}`),
    ])
      .then(([evidenceRes, caseRes]) => {
        if (cancelled) return;
        setResults({
          evidence: evidenceRes.status === 'fulfilled' ? evidenceRes.value.evidence : null,
          caseDoc: caseRes.status === 'fulfilled' ? caseRes.value.case : null,
          query,
        });
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedTerm, user]);

  const handleRoleSwitch = async (role) => {
    try {
      const switched = await demoLogin(role);
      notifySuccess('Role Switched', `Signed in as ${switched.name} (${switched.role})`);
      navigate('/');
    } catch (err) {
      notifyError(err, 'Failed to switch role');
    }
  };

  return (
    <Navbar expand="lg" variant="dark" className="cc-command-header py-2">
      <Container fluid="xl" className="gap-3">
        <Navbar.Brand as={NavLink} to="/" className="d-flex align-items-center gap-2 fw-bold">
          <span className="cc-brand-mark">
            <Shield size={18} />
          </span>
          <div className="lh-sm">
            <div>ChainCustody</div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 500 }}>
              FORENSIC COMMAND CENTER
            </div>
          </div>
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="command-navbar" />
        <Navbar.Collapse id="command-navbar" className="gap-3">
          {user && (
            <div ref={searchBoxRef} className="cc-search-wrapper ms-lg-3 my-2 my-lg-0">
              <Search size={15} className="cc-search-icon" />
              <Form.Control
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => results && setDropdownOpen(true)}
                placeholder="Search Barcode (EV-2026-1001) or Case # (CR-2026-0412)..."
                className="cc-search-input"
                aria-label="Search evidence barcode or case number"
              />
              {searching && (
                <Spinner
                  animation="border"
                  size="sm"
                  variant="light"
                  className="cc-search-spinner"
                />
              )}

              {dropdownOpen && results && (
                <div className="cc-search-dropdown">
                  {results.evidence && (
                    <button
                      type="button"
                      className="cc-search-item"
                      onClick={() => {
                        setDropdownOpen(false);
                        setSearchTerm('');
                        navigate(`/evidence/${results.evidence._id}`);
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="fw-bold cc-mono text-primary d-flex align-items-center gap-1">
                          <PackageSearch size={14} />
                          {results.evidence.barcodeId}
                        </span>
                        <Badge bg="dark">{results.evidence.itemStatus}</Badge>
                      </div>
                      <div className="small text-secondary text-truncate mt-1">
                        {results.evidence.description}
                      </div>
                    </button>
                  )}

                  {results.caseDoc && (
                    <button
                      type="button"
                      className="cc-search-item"
                      onClick={() => {
                        setDropdownOpen(false);
                        setSearchTerm('');
                        navigate(`/cases/${encodeURIComponent(results.caseDoc.caseNumber)}`);
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="fw-bold cc-mono text-success d-flex align-items-center gap-1">
                          <Briefcase size={14} />
                          {results.caseDoc.caseNumber}
                        </span>
                        <Badge bg="secondary">{results.caseDoc.status}</Badge>
                      </div>
                      <div className="small text-secondary text-truncate mt-1">
                        {results.caseDoc.title}
                      </div>
                    </button>
                  )}

                  {!results.evidence && !results.caseDoc && !searching && (
                    <div className="p-3 small text-secondary text-center">
                      No exact Barcode ID or Case Number found for{' '}
                      <span className="cc-mono fw-semibold">{results.query}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <Nav className="ms-auto align-items-lg-center gap-2">
            {user && (
              <Nav.Link as={NavLink} to="/" end className="d-flex align-items-center gap-1">
                <LayoutDashboard size={15} />
                Dashboard
              </Nav.Link>
            )}
            <Nav.Link as={NavLink} to="/health" className="d-flex align-items-center gap-1">
              <Activity size={15} />
              System Health
            </Nav.Link>

            {user && (
              <div className="d-flex align-items-center gap-2 ms-lg-2">
                <span className={`cc-role-badge cc-role-${user.role}`}>
                  <UserCheck size={13} />
                  {user.role}
                </span>

                <Dropdown align="end">
                  <Dropdown.Toggle
                    variant="outline-light"
                    size="sm"
                    className="d-flex align-items-center gap-2 border-secondary"
                  >
                    <span className="d-none d-xl-inline">{user.name}</span>
                    <span className="cc-mono text-info">{user.badgeNumber}</span>
                  </Dropdown.Toggle>
                  <Dropdown.Menu>
                    <Dropdown.Header>Quick Demo Role Switch</Dropdown.Header>
                    {ROLES.map((r) => (
                      <Dropdown.Item
                        key={r}
                        active={user.role === r}
                        onClick={() => handleRoleSwitch(r)}
                      >
                        Switch to {r}
                      </Dropdown.Item>
                    ))}
                    <Dropdown.Divider />
                    <Dropdown.Item onClick={logout} className="text-danger">
                      <LogOut size={14} className="me-2" />
                      Sign Out
                    </Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown>
              </div>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
