import { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Button, Nav } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Gavel, Briefcase, Eye } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import SkeletonTable from '../../components/SkeletonTable.jsx';
import PaginationBar from '../../components/PaginationBar.jsx';
import AdmitExhibitModal from '../../components/modals/AdmitExhibitModal.jsx';

export default function JudgeDashboard() {
  const { notifyError } = useToast();

  const [statusTab, setStatusTab] = useState('ReadyForCourt');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loadingItems, setLoadingItems] = useState(true);

  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [exhibitTarget, setExhibitTarget] = useState(null);

  const loadEvidence = useCallback(
    async (targetPage = page, targetStatus = statusTab) => {
      setLoadingItems(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '8',
          itemStatus: targetStatus,
        });
        const data = await apiRequest(`/evidence?${params.toString()}`);
        setItems(data.items || []);
        setPagination(data.pagination);
      } catch (err) {
        notifyError(err, 'Failed to load court evidence queue');
      } finally {
        setLoadingItems(false);
      }
    },
    [page, statusTab, notifyError]
  );

  const loadCases = useCallback(async () => {
    setLoadingCases(true);
    try {
      const data = await apiRequest('/cases?page=1&limit=6');
      setCases(data.cases || []);
    } catch (err) {
      notifyError(err, 'Failed to load case dockets');
    } finally {
      setLoadingCases(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadEvidence(page, statusTab);
  }, [page, statusTab, loadEvidence]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">Judicial Exhibit &amp; Dossier Review</h1>
        <p className="text-secondary small mb-0">
          Inspect full custody chains for trial-ready evidence and formally admit verified exhibits into court record.
        </p>
      </div>

      <Row className="g-4">
        <Col xs={12}>
          <Card className="cc-card overflow-hidden">
            <Card.Header className="bg-white pt-3 pb-0 d-flex flex-wrap justify-content-between align-items-center">
              <Nav
                variant="tabs"
                activeKey={statusTab}
                onSelect={(key) => {
                  setStatusTab(key || 'ReadyForCourt');
                  setPage(1);
                }}
              >
                <Nav.Item>
                  <Nav.Link eventKey="ReadyForCourt">Ready for Court</Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link eventKey="AdmittedExhibit">Admitted Exhibits</Nav.Link>
                </Nav.Item>
              </Nav>
            </Card.Header>

            {loadingItems ? (
              <SkeletonTable rows={4} columns={6} />
            ) : (
              <>
                <Table responsive hover className="cc-table mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Barcode</th>
                      <th>Case</th>
                      <th>Category</th>
                      <th>Custodian</th>
                      <th>Status</th>
                      <th className="text-end pe-3">Court Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-secondary py-4">
                          No evidence items currently in <span className="cc-mono">{statusTab}</span>.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr key={item._id}>
                          <td className="ps-3 cc-mono fw-semibold">{item.barcodeId}</td>
                          <td className="cc-mono">{item.caseId?.caseNumber || '—'}</td>
                          <td>{item.category}</td>
                          <td className="small">
                            {item.currentCustodianId?.name || '—'}
                          </td>
                          <td>
                            <StatusBadge value={item.itemStatus} />
                          </td>
                          <td className="text-end pe-3">
                            <div className="d-inline-flex gap-2">
                              {item.itemStatus === 'ReadyForCourt' && (
                                <Button
                                  size="sm"
                                  variant="dark"
                                  onClick={() => setExhibitTarget(item)}
                                >
                                  <Gavel size={14} className="me-1" />
                                  Admit Exhibit
                                </Button>
                              )}
                              <Button
                                as={Link}
                                to={`/evidence/${item._id}`}
                                size="sm"
                                variant="outline-dark"
                              >
                                Verify Timeline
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
        </Col>

        <Col xs={12}>
          <Card className="cc-card overflow-hidden">
            <Card.Header className="bg-white py-3 d-flex align-items-center gap-2">
              <Briefcase size={18} className="text-warning" />
              <span className="fw-bold">Case Dockets</span>
            </Card.Header>
            {loadingCases ? (
              <SkeletonTable rows={3} columns={5} />
            ) : (
              <Table responsive hover className="cc-table mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Case #</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Total Items</th>
                    <th className="text-end pe-3">Dossier</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c._id}>
                      <td className="ps-3 cc-mono fw-semibold">{c.caseNumber}</td>
                      <td>{c.title}</td>
                      <td>
                        <StatusBadge value={c.status} />
                      </td>
                      <td>{c.evidenceSummary?.totalItems ?? 0}</td>
                      <td className="text-end pe-3">
                        <Button
                          as={Link}
                          to={`/cases/${encodeURIComponent(c.caseNumber)}`}
                          size="sm"
                          variant="outline-secondary"
                        >
                          <Eye size={14} className="me-1" />
                          Open Dossier
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </Col>
      </Row>

      <AdmitExhibitModal
        show={Boolean(exhibitTarget)}
        onHide={() => setExhibitTarget(null)}
        evidence={exhibitTarget}
        onAdmitted={() => {
          loadEvidence(page, statusTab);
          loadCases();
        }}
      />
    </>
  );
}
