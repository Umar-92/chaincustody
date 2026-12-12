import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Table, Button, Form, Alert } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, PackagePlus } from 'lucide-react';
import { apiRequest } from '../services/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import SkeletonTable from '../components/SkeletonTable.jsx';
import PaginationBar from '../components/PaginationBar.jsx';
import LogEvidenceModal from '../components/modals/LogEvidenceModal.jsx';

const STATUS_OPTIONS = [
  '',
  'Collected',
  'TransferredToLab',
  'InAnalysis',
  'Analyzed',
  'ReadyForCourt',
  'AdmittedExhibit',
];

export default function CaseDetailPage() {
  const { caseNumber } = useParams();
  const { user } = useAuth();
  const { notifyError } = useToast();

  const [caseDoc, setCaseDoc] = useState(null);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showLogModal, setShowLogModal] = useState(false);

  const loadCaseAndEvidence = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const caseRes = await apiRequest(`/cases/${encodeURIComponent(caseNumber)}`);
      setCaseDoc(caseRes.case);

      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (statusFilter) params.set('itemStatus', statusFilter);

      const evRes = await apiRequest(
        `/cases/${caseRes.case._id}/evidence?${params.toString()}`
      );
      setItems(evRes.items || []);
      setPagination(evRes.pagination);
    } catch (err) {
      setError(err.message);
      notifyError(err, 'Failed to load case dossier');
    } finally {
      setLoading(false);
    }
  }, [caseNumber, page, statusFilter, notifyError]);

  useEffect(() => {
    loadCaseAndEvidence();
  }, [loadCaseAndEvidence]);

  return (
    <Container fluid="xl" className="py-4">
      <div className="mb-3">
        <Button as={Link} to="/" variant="link" className="px-0 text-decoration-none">
          <ArrowLeft size={16} className="me-1" />
          Back to Command Center
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {caseDoc && (
        <Card className="cc-card p-3 p-md-4 mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <Briefcase size={18} className="text-primary" />
                <span className="cc-mono fw-bold">{caseDoc.caseNumber}</span>
                <StatusBadge value={caseDoc.status} />
              </div>
              <h1 className="h4 fw-bold mb-1">{caseDoc.title}</h1>
              <p className="text-secondary small mb-2">{caseDoc.description || 'No summary'}</p>
              <div className="small text-secondary">
                Lead Investigator:{' '}
                <strong>{caseDoc.leadInvestigatorId?.name || 'Unassigned'}</strong> • Total
                Items: <strong>{caseDoc.evidenceSummary?.totalItems ?? 0}</strong>
              </div>
            </div>

            {user?.role === 'Officer' && (
              <Button variant="primary" onClick={() => setShowLogModal(true)}>
                <PackagePlus size={16} className="me-2" />
                Log Evidence to Case
              </Button>
            )}
          </div>
        </Card>
      )}

      <Card className="cc-card overflow-hidden">
        <Card.Header className="bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="fw-bold">Case Evidence Inventory (Subset Projection)</span>
          <Form.Select
            size="sm"
            style={{ width: '220px' }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt || 'all'} value={opt}>
                {opt || 'All Workflow States'}
              </option>
            ))}
          </Form.Select>
        </Card.Header>

        {loading ? (
          <SkeletonTable rows={5} columns={5} />
        ) : (
          <>
            <Table responsive hover className="cc-table mb-0">
              <thead>
                <tr>
                  <th className="ps-3">Barcode</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Custodian</th>
                  <th>Status</th>
                  <th className="text-end pe-3">Chain Timeline</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-secondary py-4">
                      No evidence items found for this case filter.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item._id}>
                      <td className="ps-3 cc-mono fw-semibold">{item.barcodeId}</td>
                      <td>{item.category}</td>
                      <td className="small">{item.description}</td>
                      <td className="small">{item.currentCustodianId?.name || '—'}</td>
                      <td>
                        <StatusBadge value={item.itemStatus} />
                      </td>
                      <td className="text-end pe-3">
                        <Button
                          as={Link}
                          to={`/evidence/${item._id}`}
                          size="sm"
                          variant="outline-dark"
                        >
                          View Timeline
                        </Button>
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

      {caseDoc && (
        <LogEvidenceModal
          show={showLogModal}
          onHide={() => setShowLogModal(false)}
          cases={[caseDoc]}
          defaultCaseId={caseDoc._id}
          onCreated={loadCaseAndEvidence}
        />
      )}
    </Container>
  );
}
