import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Button, Alert, Row, Col, Badge } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  ArrowLeftRight,
  FlaskConical,
  Gavel,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { apiRequest } from '../services/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import SkeletonTable from '../components/SkeletonTable.jsx';
import TransferCustodyModal from '../components/modals/TransferCustodyModal.jsx';
import SubmitLabAnalysisModal from '../components/modals/SubmitLabAnalysisModal.jsx';
import AdmitExhibitModal from '../components/modals/AdmitExhibitModal.jsx';

const LIFECYCLE_STEPS = [
  'Collected',
  'TransferredToLab',
  'InAnalysis',
  'Analyzed',
  'ReadyForCourt',
  'AdmittedExhibit',
];

export default function EvidenceTimelinePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [data, setData] = useState(null);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transitionAlert, setTransitionAlert] = useState(null);

  const [showTransfer, setShowTransfer] = useState(false);
  const [showLabModal, setShowLabModal] = useState(false);
  const [showExhibitModal, setShowExhibitModal] = useState(false);

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/evidence/${id}/timeline`);
      setData(res);
    } catch (err) {
      setTransitionAlert({ variant: 'danger', title: 'Load Error', message: err.message });
      notifyError(err, 'Failed to load evidence timeline');
    } finally {
      setLoading(false);
    }
  }, [id, notifyError]);

  useEffect(() => {
    loadTimeline();
    apiRequest('/users/directory')
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  }, [loadTimeline]);

  const handleActionError = (err) => {
    setTransitionAlert({
      variant: err.status === 409 ? 'warning' : 'danger',
      title:
        err.status === 409
          ? '409 Conflict — Illegal State Transition Blocked'
          : err.status === 403
            ? '403 Forbidden — Role Permission Denied'
            : 'Request Blocked',
      message: err.message,
    });
    notifyError(err);
  };

  const handleTestIllegalJump = async () => {
    setTransitionAlert(null);
    try {
      await apiRequest('/transfers', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: data.evidence._id,
          receivedBy: user._id,
          purpose: 'Attempted State-Machine Bypass Verification',
          locationTransfer: 'Unauthorized Courtroom Direct Jump',
          nextStatus: 'AdmittedExhibit',
        }),
      });
      notifySuccess('Unexpected', 'Transition succeeded');
    } catch (err) {
      handleActionError(err);
    }
  };

  const handleLabReceive = async () => {
    setTransitionAlert(null);
    try {
      const res = await apiRequest('/transfers', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: data.evidence._id,
          receivedBy: user._id,
          purpose: 'Lab Intake & Seal Verification',
          locationTransfer: 'Forensic Laboratory Bench',
        }),
      });
      notifySuccess('Received in Lab', `${res.evidence.barcodeId} -> InAnalysis`);
      loadTimeline();
    } catch (err) {
      handleActionError(err);
    }
  };

  if (loading) {
    return (
      <Container fluid="xl" className="py-4">
        <Card className="cc-card p-3">
          <SkeletonTable rows={6} columns={4} />
        </Card>
      </Container>
    );
  }

  const evidence = data?.evidence;
  const currentStepIdx = evidence ? LIFECYCLE_STEPS.indexOf(evidence.itemStatus) : -1;

  return (
    <Container fluid="xl" className="py-4">
      <div className="mb-3 d-flex justify-content-between align-items-center">
        <Button as={Link} to="/" variant="link" className="px-0 text-decoration-none">
          <ArrowLeft size={16} className="me-1" />
          Back to Command Center
        </Button>

        {evidence && evidence.itemStatus !== 'AdmittedExhibit' && (
          <Button
            size="sm"
            variant="outline-warning"
            className="text-dark"
            onClick={handleTestIllegalJump}
          >
            <AlertTriangle size={14} className="me-1" />
            Test State Guard (Illegal Jump)
          </Button>
        )}
      </div>

      {transitionAlert && (
        <Alert
          variant={transitionAlert.variant}
          dismissible
          onClose={() => setTransitionAlert(null)}
          className="shadow-sm"
        >
          <Alert.Heading className="h6 fw-bold mb-1">{transitionAlert.title}</Alert.Heading>
          <div className="small">{transitionAlert.message}</div>
        </Alert>
      )}

      {evidence && (
        <>
          {/* Lightweight Evidence Header */}
          <Card className="cc-card p-3 p-md-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
              <div>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                  <span className="cc-mono fw-bold h5 mb-0">{evidence.barcodeId}</span>
                  <StatusBadge value={evidence.itemStatus} />
                  <Badge bg="light" text="dark" className="border">
                    {evidence.category}
                  </Badge>
                </div>
                <p className="mb-2">{evidence.description}</p>
                <Row className="g-2 small text-secondary">
                  <Col sm="auto">
                    Case:{' '}
                    <Link
                      to={`/cases/${encodeURIComponent(evidence.caseId?.caseNumber || '')}`}
                      className="cc-mono fw-semibold"
                    >
                      {evidence.caseId?.caseNumber || '—'}
                    </Link>
                  </Col>
                  <Col sm="auto">
                    • Current Custodian:{' '}
                    <strong>
                      {evidence.currentCustodianId?.name} ({evidence.currentCustodianId?.role})
                    </strong>
                  </Col>
                  <Col sm="auto">
                    • Latest Location:{' '}
                    <strong>{evidence.latestTransferSnapshot?.locationTransfer || '—'}</strong>
                  </Col>
                </Row>
              </div>

              <div className="d-flex flex-wrap gap-2">
                {(user?.role === 'Officer' || user?.role === 'LabTech') &&
                  (evidence.itemStatus === 'Collected' || evidence.itemStatus === 'Analyzed') && (
                    <Button variant="primary" size="sm" onClick={() => setShowTransfer(true)}>
                      <ArrowLeftRight size={14} className="me-1" />
                      Transfer Custody
                    </Button>
                  )}

                {user?.role === 'LabTech' && evidence.itemStatus === 'TransferredToLab' && (
                  <Button variant="primary" size="sm" onClick={handleLabReceive}>
                    Receive in Lab
                  </Button>
                )}

                {user?.role === 'LabTech' && evidence.itemStatus === 'InAnalysis' && (
                  <Button
                    variant="info"
                    size="sm"
                    className="text-white"
                    onClick={() => setShowLabModal(true)}
                  >
                    <FlaskConical size={14} className="me-1" />
                    Submit Lab Analysis
                  </Button>
                )}

                {user?.role === 'Judge' && evidence.itemStatus === 'ReadyForCourt' && (
                  <Button variant="dark" size="sm" onClick={() => setShowExhibitModal(true)}>
                    <Gavel size={14} className="me-1" />
                    Admit Court Exhibit
                  </Button>
                )}
              </div>
            </div>

            <hr className="my-3" />

            <div className="d-flex flex-wrap gap-2">
              {LIFECYCLE_STEPS.map((step, idx) => {
                const stateClass =
                  idx < currentStepIdx
                    ? 'is-complete'
                    : idx === currentStepIdx
                      ? 'is-current'
                      : '';
                return (
                  <span key={step} className={`cc-flow-step ${stateClass}`}>
                    {idx + 1}. {step}
                  </span>
                );
              })}
            </div>
          </Card>

          {/* Vertical Chronological Chain of Custody Timeline */}
          <Card className="cc-card p-3 p-md-4">
            <h2 className="h5 fw-bold mb-1">Chain of Custody Timeline</h2>
            <p className="text-secondary small mb-3">
              Chronological record combining Seizure Intake, CustodyTransfers ({data.counts?.transfers}),
              LabAnalyses ({data.counts?.labAnalyses}), and CourtExhibits ({data.counts?.courtExhibits}).
            </p>

            <div className="cc-timeline">
              {/* Initial Seizure Node */}
              <div className="cc-timeline-item">
                <span className="cc-timeline-marker cc-marker-seizure">
                  <ShieldCheck size={15} />
                </span>
                <div className="cc-timeline-card">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-bold text-primary">Seizure &amp; Evidence Registration</span>
                    <small className="text-secondary">
                      {new Date(evidence.createdAt).toLocaleString()}
                    </small>
                  </div>
                  <div className="small text-secondary">
                    Logged into <span className="cc-mono">{evidence.caseId?.caseNumber}</span> with
                    barcode <span className="cc-mono">{evidence.barcodeId}</span>.
                  </div>
                </div>
              </div>

              {(data.timeline || []).map((entry, index) => {
                if (entry.eventType === 'CUSTODY_TRANSFER') {
                  const t = entry.record;
                  return (
                    <div className="cc-timeline-item" key={t._id || index}>
                      <span className="cc-timeline-marker cc-marker-transfer">
                        <ArrowLeftRight size={15} />
                      </span>
                      <div className="cc-timeline-card">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="fw-bold" style={{ color: '#6d28d9' }}>
                            Custody Transfer
                          </span>
                          <small className="text-secondary">
                            {new Date(t.timestamp).toLocaleString()}
                          </small>
                        </div>
                        <div className="small mb-1">
                          <strong>{t.releasedBy?.name}</strong> ({t.releasedBy?.role}) &rarr;{' '}
                          <strong>{t.receivedBy?.name}</strong> ({t.receivedBy?.role})
                        </div>
                        <div className="small text-secondary mb-2">
                          <strong>Purpose:</strong> {t.purpose} • <strong>Location:</strong>{' '}
                          {t.locationTransfer}
                        </div>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          onClick={async () => {
                            setTransitionAlert(null);
                            try {
                              await apiRequest(`/transfers/${t._id}`, { method: 'DELETE' });
                            } catch (err) {
                              handleActionError(err);
                            }
                          }}
                        >
                          Verify Immutability (Attempt Delete)
                        </Button>
                      </div>
                    </div>
                  );
                }

                if (entry.eventType === 'LAB_ANALYSIS') {
                  const lab = entry.record;
                  return (
                    <div className="cc-timeline-item" key={lab._id || index}>
                      <span className="cc-timeline-marker cc-marker-lab">
                        <FlaskConical size={15} />
                      </span>
                      <div className="cc-timeline-card">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="fw-bold text-success">
                            Forensic Lab Report — {lab.testType}
                          </span>
                          <small className="text-secondary">
                            {new Date(lab.completedAt).toLocaleString()}
                          </small>
                        </div>
                        <div className="small mb-1">
                          Analyst: <strong>{lab.technicianId?.name}</strong> (
                          {lab.technicianId?.badgeNumber})
                        </div>
                        <div className="small text-secondary mb-1">{lab.findings}</div>
                        {lab.attachmentsUrl && (
                          <a
                            href={lab.attachmentsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="small d-inline-flex align-items-center gap-1"
                          >
                            Lab Attachment <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                }

                const exhibit = entry.record;
                return (
                  <div className="cc-timeline-item" key={exhibit._id || index}>
                    <span className="cc-timeline-marker cc-marker-court">
                      <Gavel size={15} />
                    </span>
                    <div className="cc-timeline-card">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="fw-bold text-warning-emphasis">
                          Admitted Court Exhibit ({exhibit.exhibitNumber})
                        </span>
                        <small className="text-secondary">
                          {new Date(exhibit.courtDate).toLocaleDateString()}
                        </small>
                      </div>
                      <div className="small text-secondary">
                        Admitted by <strong>{exhibit.presentedBy?.name}</strong> (
                        {exhibit.presentedBy?.role})
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <TransferCustodyModal
            show={showTransfer}
            onHide={() => setShowTransfer(false)}
            evidence={evidence}
            directory={directory}
            onTransferred={loadTimeline}
          />

          <SubmitLabAnalysisModal
            show={showLabModal}
            onHide={() => setShowLabModal(false)}
            evidence={evidence}
            onCompleted={loadTimeline}
          />

          <AdmitExhibitModal
            show={showExhibitModal}
            onHide={() => setShowExhibitModal(false)}
            evidence={evidence}
            onAdmitted={loadTimeline}
          />
        </>
      )}
    </Container>
  );
}
