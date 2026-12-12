import { useCallback, useEffect, useState } from 'react';
import { Card, Table, Button, Nav, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FlaskConical, CheckSquare, ArrowLeftRight } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import SkeletonTable from '../../components/SkeletonTable.jsx';
import PaginationBar from '../../components/PaginationBar.jsx';
import SubmitLabAnalysisModal from '../../components/modals/SubmitLabAnalysisModal.jsx';
import TransferCustodyModal from '../../components/modals/TransferCustodyModal.jsx';

const STATUS_FILTERS = [
  { key: '', label: 'All Lab Queue' },
  { key: 'TransferredToLab', label: 'Incoming (TransferredToLab)' },
  { key: 'InAnalysis', label: 'In Analysis' },
  { key: 'Analyzed', label: 'Analyzed' },
];

export default function LabTechDashboard() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [receivingId, setReceivingId] = useState(null);
  const [analysisTarget, setAnalysisTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [directory, setDirectory] = useState([]);

  const loadQueue = useCallback(
    async (targetPage = page, targetStatus = statusFilter) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(targetPage), limit: '8' });
        if (targetStatus) params.set('itemStatus', targetStatus);
        const data = await apiRequest(`/evidence/queue/mine?${params.toString()}`);
        setItems(data.items || []);
        setPagination(data.pagination);
      } catch (err) {
        notifyError(err, 'Failed to load lab queue');
      } finally {
        setLoading(false);
      }
    },
    [page, statusFilter, notifyError]
  );

  useEffect(() => {
    loadQueue(page, statusFilter);
  }, [page, statusFilter, loadQueue]);

  useEffect(() => {
    apiRequest('/users/directory')
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  }, []);

  const handleReceiveIntoLab = async (item) => {
    setReceivingId(item._id);
    try {
      const data = await apiRequest('/transfers', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: item._id,
          receivedBy: user._id,
          purpose: 'Lab Intake & Tamper-Seal Verification',
          locationTransfer: 'Forensic Laboratory Analysis Bench',
        }),
      });
      notifySuccess(
        'Received Into Lab',
        `${data.evidence.barcodeId} is now '${data.evidence.itemStatus}'.`
      );
      loadQueue(page, statusFilter);
    } catch (err) {
      notifyError(err, 'Could not receive item into analysis');
    } finally {
      setReceivingId(null);
    }
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 fw-bold mb-1">Forensic Laboratory Workbench</h1>
          <p className="text-secondary small mb-0">
            Receive incoming transfers, log validated laboratory findings, and release analyzed evidence for court.
          </p>
        </div>
      </div>

      <Card className="cc-card overflow-hidden">
        <Card.Header className="bg-white pt-3 pb-0">
          <Nav
            variant="tabs"
            activeKey={statusFilter}
            onSelect={(key) => {
              setStatusFilter(key || '');
              setPage(1);
            }}
          >
            {STATUS_FILTERS.map((tab) => (
              <Nav.Item key={tab.key}>
                <Nav.Link eventKey={tab.key}>{tab.label}</Nav.Link>
              </Nav.Item>
            ))}
          </Nav>
        </Card.Header>

        {loading ? (
          <SkeletonTable rows={5} columns={6} />
        ) : (
          <>
            <Table responsive hover className="cc-table mb-0">
              <thead>
                <tr>
                  <th className="ps-3">Barcode</th>
                  <th>Case #</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th className="text-end pe-3">Workflow Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-secondary py-4">
                      No evidence items match this laboratory queue filter.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item._id}>
                      <td className="ps-3 cc-mono fw-semibold">{item.barcodeId}</td>
                      <td className="cc-mono">{item.caseId?.caseNumber || '—'}</td>
                      <td>{item.category}</td>
                      <td className="small" style={{ maxWidth: '280px' }}>
                        <div className="text-truncate">{item.description}</div>
                      </td>
                      <td>
                        <StatusBadge value={item.itemStatus} />
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-inline-flex gap-2">
                          {item.itemStatus === 'TransferredToLab' && (
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={receivingId === item._id}
                              onClick={() => handleReceiveIntoLab(item)}
                            >
                              {receivingId === item._id ? (
                                <Spinner size="sm" animation="border" />
                              ) : (
                                <>
                                  <CheckSquare size={14} className="me-1" />
                                  Receive in Lab
                                </>
                              )}
                            </Button>
                          )}

                          {item.itemStatus === 'InAnalysis' && (
                            <Button
                              size="sm"
                              variant="info"
                              className="text-white"
                              onClick={() => setAnalysisTarget(item)}
                            >
                              <FlaskConical size={14} className="me-1" />
                              Submit Analysis
                            </Button>
                          )}

                          {item.itemStatus === 'Analyzed' && (
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() => setTransferTarget(item)}
                            >
                              <ArrowLeftRight size={14} className="me-1" />
                              Release for Court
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
                  ))
                )}
              </tbody>
            </Table>
            <PaginationBar pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      <SubmitLabAnalysisModal
        show={Boolean(analysisTarget)}
        onHide={() => setAnalysisTarget(null)}
        evidence={analysisTarget}
        onCompleted={() => loadQueue(page, statusFilter)}
      />

      <TransferCustodyModal
        show={Boolean(transferTarget)}
        onHide={() => setTransferTarget(null)}
        evidence={transferTarget}
        directory={directory}
        onTransferred={() => loadQueue(page, statusFilter)}
      />
    </>
  );
}
