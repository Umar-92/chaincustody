import { useCallback, useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Table,
  Form,
  Button,
  Nav,
  Badge,
  Modal,
  Spinner,
  ProgressBar,
} from 'react-bootstrap';
import { FileSearch, Users, BarChart3, UserPlus, Database } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import SkeletonTable from '../../components/SkeletonTable.jsx';
import PaginationBar from '../../components/PaginationBar.jsx';

const ACTIONS = ['', 'READ', 'WRITE', 'UPDATE', 'TRANSFER'];
const ROLES = ['Officer', 'LabTech', 'Judge', 'Admin'];

export default function AdminDashboard() {
  const { notifyError, notifySuccess } = useToast();
  const [activeTab, setActiveTab] = useState('audit');

  // AuditLogs state
  const [logs, setLogs] = useState([]);
  const [logsPagination, setLogsPagination] = useState(null);
  const [logsPage, setLogsPage] = useState(1);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [filterAction, setFilterAction] = useState('');
  const [filterCollection, setFilterCollection] = useState('');
  const [filterUserId, setFilterUserId] = useState('');

  // Users state
  const [users, setUsers] = useState([]);
  const [usersPagination, setUsersPagination] = useState(null);
  const [usersPage, setUsersPage] = useState(1);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    badgeNumber: '',
    email: '',
    password: '',
    role: 'Officer',
  });
  const [creatingUser, setCreatingUser] = useState(false);

  // Analytics state
  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  const loadAuditLogs = useCallback(
    async (page = logsPage) => {
      setLoadingLogs(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '15' });
        if (filterAction) params.set('action', filterAction);
        if (filterCollection.trim()) params.set('targetCollection', filterCollection.trim());
        if (filterUserId) params.set('userId', filterUserId);

        const data = await apiRequest(`/audit-logs?${params.toString()}`);
        setLogs(data.logs || []);
        setLogsPagination(data.pagination);
      } catch (err) {
        notifyError(err, 'Failed to load audit logs');
      } finally {
        setLoadingLogs(false);
      }
    },
    [logsPage, filterAction, filterCollection, filterUserId, notifyError]
  );

  const loadUsers = useCallback(
    async (page = usersPage) => {
      setLoadingUsers(true);
      try {
        const data = await apiRequest(`/users?page=${page}&limit=15`);
        setUsers(data.users || []);
        setUsersPagination(data.pagination);
      } catch (err) {
        notifyError(err, 'Failed to load users');
      } finally {
        setLoadingUsers(false);
      }
    },
    [usersPage, notifyError]
  );

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const data = await apiRequest('/analytics/overview');
      setAnalytics(data);
    } catch (err) {
      notifyError(err, 'Failed to load ADB analytics overview');
    } finally {
      setLoadingAnalytics(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadAuditLogs(logsPage);
  }, [logsPage, loadAuditLogs]);

  useEffect(() => {
    loadUsers(usersPage);
  }, [usersPage, loadUsers]);

  useEffect(() => {
    if (activeTab === 'insights') {
      loadAnalytics();
    }
  }, [activeTab, loadAnalytics]);

  const handleRoleChange = async (userId, role) => {
    try {
      await apiRequest(`/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      notifySuccess('Role Updated', `User role updated to '${role}'.`);
      loadUsers(usersPage);
    } catch (err) {
      notifyError(err, 'Failed to update user role');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const data = await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      notifySuccess('User Provisioned', `Created ${data.user.name} (${data.user.role}).`);
      setShowCreateUser(false);
      setNewUser({ name: '', badgeNumber: '', email: '', password: '', role: 'Officer' });
      loadUsers(usersPage);
    } catch (err) {
      notifyError(err, 'Failed to create user');
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 fw-bold mb-1">Administration, Audit &amp; ADB Insights</h1>
          <p className="text-secondary small mb-0">
            Inspect immutable audit logs, manage personnel roles, and verify MongoDB Atlas aggregations &amp; index stats.
          </p>
        </div>
      </div>

      <Nav
        variant="pills"
        activeKey={activeTab}
        onSelect={(key) => setActiveTab(key || 'audit')}
        className="mb-3 gap-2"
      >
        <Nav.Item>
          <Nav.Link eventKey="audit" className="d-flex align-items-center gap-2">
            <FileSearch size={16} />
            Immutable AuditLogs
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="users" className="d-flex align-items-center gap-2">
            <Users size={16} />
            Personnel &amp; Roles
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="insights" className="d-flex align-items-center gap-2">
            <BarChart3 size={16} />
            ADB Insights &amp; Index Stats
          </Nav.Link>
        </Nav.Item>
      </Nav>

      {activeTab === 'audit' && (
        <Card className="cc-card overflow-hidden">
          <Card.Header className="bg-white py-3">
            <Row className="g-2 align-items-end">
              <Col md={3}>
                <Form.Label className="small fw-semibold mb-1">Filter by User</Form.Label>
                <Form.Select
                  size="sm"
                  value={filterUserId}
                  onChange={(e) => {
                    setFilterUserId(e.target.value);
                    setLogsPage(1);
                  }}
                >
                  <option value="">All Users</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="small fw-semibold mb-1">Action</Form.Label>
                <Form.Select
                  size="sm"
                  value={filterAction}
                  onChange={(e) => {
                    setFilterAction(e.target.value);
                    setLogsPage(1);
                  }}
                >
                  {ACTIONS.map((a) => (
                    <option key={a || 'all'} value={a}>
                      {a || 'All Actions'}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold mb-1">Target Collection</Form.Label>
                <Form.Control
                  size="sm"
                  value={filterCollection}
                  onChange={(e) => {
                    setFilterCollection(e.target.value);
                    setLogsPage(1);
                  }}
                  placeholder="e.g. evidenceitems, custodytransfers, cases"
                />
              </Col>
              <Col md={2} className="text-md-end">
                <Button
                  size="sm"
                  variant="outline-secondary"
                  className="w-100"
                  onClick={() => {
                    setFilterUserId('');
                    setFilterAction('');
                    setFilterCollection('');
                    setLogsPage(1);
                  }}
                >
                  Reset Filters
                </Button>
              </Col>
            </Row>
          </Card.Header>

          {loadingLogs ? (
            <SkeletonTable rows={6} columns={5} />
          ) : (
            <>
              <Table responsive hover className="cc-table mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Collection</th>
                    <th>Document ID</th>
                    <th>IP Address</th>
                    <th className="text-end pe-3">Immutability</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-secondary py-4">
                        No audit log entries match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log._id}>
                        <td className="ps-3 small text-secondary">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td>
                          {log.userId ? (
                            <span>
                              <strong>{log.userId.name}</strong>{' '}
                              <span className="small text-secondary">({log.userId.role})</span>
                            </span>
                          ) : (
                            <span className="text-secondary">System / Anonymous</span>
                          )}
                        </td>
                        <td>
                          <StatusBadge value={log.action} />
                        </td>
                        <td className="cc-mono">{log.targetCollection}</td>
                        <td className="cc-mono small text-secondary">{log.documentId || '—'}</td>
                        <td className="cc-mono small">{log.ipAddress || '—'}</td>
                        <td className="text-end pe-3">
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={async () => {
                              try {
                                await apiRequest(`/audit-logs/${log._id}`, { method: 'DELETE' });
                              } catch (err) {
                                notifyError(err);
                              }
                            }}
                          >
                            Test Delete
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
              <PaginationBar pagination={logsPagination} onPageChange={setLogsPage} />
            </>
          )}
        </Card>
      )}

      {activeTab === 'users' && (
        <Card className="cc-card overflow-hidden">
          <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
            <span className="fw-bold">Registered Personnel</span>
            <Button size="sm" variant="primary" onClick={() => setShowCreateUser(true)}>
              <UserPlus size={15} className="me-1" />
              Add User
            </Button>
          </Card.Header>

          {loadingUsers ? (
            <SkeletonTable rows={4} columns={5} />
          ) : (
            <>
              <Table responsive hover className="cc-table mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Name</th>
                    <th>Badge #</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th className="pe-3">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="ps-3 fw-semibold">{u.name}</td>
                      <td className="cc-mono">{u.badgeNumber}</td>
                      <td className="small">{u.email}</td>
                      <td style={{ width: '170px' }}>
                        <Form.Select
                          size="sm"
                          value={u.role}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </Form.Select>
                      </td>
                      <td className="small text-secondary pe-3">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <PaginationBar pagination={usersPagination} onPageChange={setUsersPage} />
            </>
          )}
        </Card>
      )}

      {activeTab === 'insights' && (
        <>
          {loadingAnalytics || !analytics ? (
            <Card className="cc-card p-3">
              <SkeletonTable rows={6} columns={4} />
            </Card>
          ) : (
            <Row className="g-4">
              <Col xs={12}>
                <Row className="g-3">
                  {Object.entries(analytics.totals || {}).map(([key, val]) => (
                    <Col xs={6} md={3} key={key}>
                      <Card className="cc-card p-3 h-100">
                        <div className="small text-secondary text-uppercase">{key}</div>
                        <div className="h3 fw-bold mb-0 mt-1">{val}</div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              </Col>

              <Col md={6}>
                <Card className="cc-card p-3 h-100">
                  <h2 className="h6 fw-bold mb-3">Evidence by Category ($facet / $group)</h2>
                  {(analytics.evidenceByCategory || []).map((row) => {
                    const pct = analytics.totals.evidenceItems
                      ? Math.round((row.count / analytics.totals.evidenceItems) * 100)
                      : 0;
                    return (
                      <div key={row.category} className="mb-3">
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="fw-semibold">{row.category}</span>
                          <span>
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <ProgressBar now={pct} variant="primary" style={{ height: '8px' }} />
                      </div>
                    );
                  })}
                </Card>
              </Col>

              <Col md={6}>
                <Card className="cc-card p-3 h-100">
                  <h2 className="h6 fw-bold mb-3">Evidence by Workflow Status</h2>
                  {(analytics.evidenceByStatus || []).map((row) => {
                    const pct = analytics.totals.evidenceItems
                      ? Math.round((row.count / analytics.totals.evidenceItems) * 100)
                      : 0;
                    return (
                      <div key={row.status} className="mb-3">
                        <div className="d-flex justify-content-between small mb-1">
                          <StatusBadge value={row.status} />
                          <span>
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <ProgressBar now={pct} variant="info" style={{ height: '8px' }} />
                      </div>
                    );
                  })}
                </Card>
              </Col>

              <Col xs={12}>
                <Card className="cc-card overflow-hidden">
                  <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
                    <span className="fw-bold d-flex align-items-center gap-2">
                      <Database size={18} className="text-primary" />
                      MongoDB Collection Index Usage Summary
                    </span>
                    <Button size="sm" variant="outline-primary" onClick={loadAnalytics}>
                      Refresh Aggregation
                    </Button>
                  </Card.Header>
                  <Table responsive hover className="cc-table mb-0">
                    <thead>
                      <tr>
                        <th className="ps-3">Collection</th>
                        <th>Index Name</th>
                        <th>Key Spec</th>
                        <th>Access Ops ($indexStats)</th>
                        <th className="pe-3">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analytics.indexSummary || []).flatMap((col) =>
                        col.indexes.map((idx) => (
                          <tr key={`${col.collection}-${idx.name}`}>
                            <td className="ps-3 fw-semibold">{col.collection}</td>
                            <td className="cc-mono">{idx.name}</td>
                            <td className="cc-mono small">{JSON.stringify(idx.key)}</td>
                            <td>
                              {idx.ops !== null ? (
                                <Badge bg="success">{idx.ops} ops</Badge>
                              ) : (
                                <Badge bg="secondary">Schema Spec</Badge>
                              )}
                            </td>
                            <td className="small text-secondary pe-3">{col.statsSource}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </Card>
              </Col>
            </Row>
          )}
        </>
      )}

      <Modal show={showCreateUser} onHide={() => setShowCreateUser(false)} centered>
        <Form onSubmit={handleCreateUser}>
          <Modal.Header closeButton>
            <Modal.Title className="h5 fw-bold">Provision Agency User</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Full Name</Form.Label>
              <Form.Control
                required
                value={newUser.name}
                onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Badge Number</Form.Label>
              <Form.Control
                required
                className="cc-mono"
                value={newUser.badgeNumber}
                onChange={(e) => setNewUser((p) => ({ ...p, badgeNumber: e.target.value }))}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Email</Form.Label>
              <Form.Control
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Temporary Password</Form.Label>
              <Form.Control
                type="password"
                required
                value={newUser.password}
                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Role</Form.Label>
              <Form.Select
                value={newUser.role}
                onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="light" onClick={() => setShowCreateUser(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={creatingUser}>
              {creatingUser ? <Spinner size="sm" animation="border" /> : 'Create User'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}
