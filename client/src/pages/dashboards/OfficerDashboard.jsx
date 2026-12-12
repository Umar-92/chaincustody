import { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Briefcase, PackagePlus, FolderPlus, ArrowLeftRight, Eye } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import SkeletonTable from '../../components/SkeletonTable.jsx';
import PaginationBar from '../../components/PaginationBar.jsx';
import LogEvidenceModal from '../../components/modals/LogEvidenceModal.jsx';
import TransferCustodyModal from '../../components/modals/TransferCustodyModal.jsx';
import CreateCaseModal from '../../components/modals/CreateCaseModal.jsx';

export default function OfficerDashboard() {
  const { notifyError } = useToast();

  const [cases, setCases] = useState([]);
  const [casesPagination, setCasesPagination] = useState(null);
  const [casesPage, setCasesPage] = useState(1);
  const [loadingCases, setLoadingCases] = useState(true);

  const [queue, setQueue] = useState([]);
  const [queuePagination, setQueuePagination] = useState(null);
  const [queuePage, setQueuePage] = useState(1);
  const [loadingQueue, setLoadingQueue] = useState(true);

  const [directory, setDirectory] = useState([]);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);

  const loadCases = useCallback(async (page = casesPage) => {
    setLoadingCases(true);
    try {
      const data = await apiRequest(`/cases?page=${page}&limit=6`);
      setCases(data.cases || []);
      setCasesPagination(data.pagination);
    } catch (err) {
      notifyError(err, 'Unable to load cases');
    } finally {
      setLoadingCases(false);
    }
  }, [casesPage, notifyError]);

  const loadQueue = useCallback(async (page = queuePage) => {
    setLoadingQueue(true);
    try {
      const data = await apiRequest(`/evidence/queue/mine?page=${page}&limit=8`);
      setQueue(data.items || []);
      setQueuePagination(data.pagination);
    } catch (err) {
      notifyError(err, 'Unable to load custody queue');
    } finally {
      setLoadingQueue(false);
    }
  }, [queuePage, notifyError]);

  useEffect(() => {
    loadCases(casesPage);
  }, [casesPage, loadCases]);

  useEffect(() => {
    loadQueue(queuePage);
  }, [queuePage, loadQueue]);

  useEffect(() => {
    apiRequest('/users/directory')
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  }, []);

  const refreshAll = () => {
    loadCases(casesPage);
    loadQueue(queuePage);
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 fw-bold mb-1">Officer Operations Console</h1>
          <p className="text-secondary small mb-0">
            Manage active criminal cases, log seized evidence, and initiate laboratory custody transfers.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-primary" onClick={() => setShowCaseModal(true)}>
            <FolderPlus size={16} className="me-2" />
            Open Case
          </Button>
          <Button variant="primary" onClick={() => setShowLogModal(true)} disabled={cases.length === 0}>
            <PackagePlus size={16} className="me-2" />
            Log New Evidence
          </Button>
        </div>
      </div>

      <Row className="g-4">
        <Col xs={12}>
          <Card className="cc-card overflow-hidden">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-bold d-flex align-items-center gap-2">
                <Briefcase size={18} className="text-primary" />
                Active Cases (Lightweight Subset View)
              </span>
            </Card.Header>
            {loadingCases ? (
              <SkeletonTable rows={4} columns={5} />
            ) : (
              <>
                <Table responsive hover className="cc-table mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Case #</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Evidence Items</th>
                      <th>Last Activity</th>
                      <th className="text-end pe-3">Dossier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-secondary py-4">
                          No cases found. Open a case to begin logging evidence.
                        </td>
                      </tr>
                    ) : (
                      cases.map((c) => (
                        <tr key={c._id}>
                          <td className="ps-3 cc-mono fw-semibold">{c.caseNumber}</td>
                          <td>{c.title}</td>
                          <td>
                            <StatusBadge value={c.status} />
                          </td>
                          <td>
                            <strong>{c.evidenceSummary?.totalItems ?? 0}</strong> item(s)
                          </td>
                          <td className="small text-secondary">
                            {c.evidenceSummary?.lastUpdatedAt
                              ? new Date(c.evidenceSummary.lastUpdatedAt).toLocaleString()
                              : '—'}
                          </td>
                          <td className="text-end pe-3">
                            <Button
                              as={Link}
                              to={`/cases/${encodeURIComponent(c.caseNumber)}`}
                              size="sm"
                              variant="outline-secondary"
                            >
                              <Eye size={14} className="me-1" />
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
                <PaginationBar pagination={casesPagination} onPageChange={setCasesPage} />
              </>
            )}
          </Card>
        </Col>

        <Col xs={12}>
          <Card className="cc-card overflow-hidden">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-bold">My Held Evidence Queue</span>
              <span className="small text-secondary">
                Indexed by <span className="cc-mono">currentCustodianId + itemStatus</span>
              </span>
            </Card.Header>
            {loadingQueue ? (
              <SkeletonTable rows={4} columns={6} />
            ) : (
              <>
                <Table responsive hover className="cc-table mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Barcode</th>
                      <th>Case</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th>Latest Transfer Snapshot</th>
                      <th className="text-end pe-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-secondary py-4">
                          No evidence items currently held in your custody.
                        </td>
                      </tr>
                    ) : (
                      queue.map((item) => {
                        const canTransfer =
                          item.itemStatus === 'Collected' || item.itemStatus === 'Analyzed';
                        return (
                          <tr key={item._id}>
                            <td className="ps-3 cc-mono fw-semibold">{item.barcodeId}</td>
                            <td className="cc-mono">{item.caseId?.caseNumber || '—'}</td>
                            <td>{item.category}</td>
                            <td>
                              <StatusBadge value={item.itemStatus} />
                            </td>
                            <td className="small text-secondary">
                              {item.latestTransferSnapshot?.locationTransfer || '—'}
                            </td>
                            <td className="text-end pe-3">
                              <div className="d-inline-flex gap-2">
                                {canTransfer && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    onClick={() => setTransferTarget(item)}
                                  >
                                    <ArrowLeftRight size={14} className="me-1" />
                                    Transfer
                                  </Button>
                                )}
                                <Button
                                  as={Link}
                                  to={`/evidence/${item._id}`}
                                  size="sm"
                                  variant="outline-dark"
                                >
                                  Timeline
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </Table>
                <PaginationBar pagination={queuePagination} onPageChange={setQueuePage} />
              </>
            )}
          </Card>
        </Col>
      </Row>

      <LogEvidenceModal
        show={showLogModal}
        onHide={() => setShowLogModal(false)}
        cases={cases}
        onCreated={refreshAll}
      />

      <CreateCaseModal
        show={showCaseModal}
        onHide={() => setShowCaseModal(false)}
        onCreated={refreshAll}
      />

      <TransferCustodyModal
        show={Boolean(transferTarget)}
        onHide={() => setTransferTarget(null)}
        evidence={transferTarget}
        directory={directory}
        onTransferred={refreshAll}
      />
    </>
  );
}
