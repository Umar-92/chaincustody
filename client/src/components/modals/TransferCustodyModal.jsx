import { useEffect, useMemo, useState } from 'react';
import { Modal, Button, Form, Alert, Spinner } from 'react-bootstrap';
import { ArrowLeftRight } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';

const VALID_CUSTODIAN_ROLES = {
  Collected: ['LabTech'],
  TransferredToLab: ['LabTech'],
  Analyzed: ['Officer', 'Judge'],
};

const NEXT_STATE_LABELS = {
  Collected: 'TransferredToLab',
  TransferredToLab: 'InAnalysis',
  Analyzed: 'ReadyForCourt',
};

export default function TransferCustodyModal({
  show,
  onHide,
  evidence,
  directory = [],
  onTransferred,
}) {
  const { notifyError, notifySuccess } = useToast();
  const [receivedBy, setReceivedBy] = useState('');
  const [purpose, setPurpose] = useState('');
  const [locationTransfer, setLocationTransfer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState(null);

  const allowedRoles = VALID_CUSTODIAN_ROLES[evidence?.itemStatus] || [];
  const nextStatus = NEXT_STATE_LABELS[evidence?.itemStatus] || null;

  const validCustodians = useMemo(
    () => directory.filter((u) => allowedRoles.includes(u.role)),
    [directory, allowedRoles]
  );

  useEffect(() => {
    if (!show || !evidence) return;
    setInlineError(null);
    setReceivedBy(validCustodians[0]?._id || '');
    if (evidence.itemStatus === 'Collected') {
      setPurpose('Forensic Laboratory Submission');
      setLocationTransfer('Precinct Vault -> Forensic Lab Intake');
    } else if (evidence.itemStatus === 'TransferredToLab') {
      setPurpose('Lab Intake & Seal Verification');
      setLocationTransfer('Forensic Lab Bench');
    } else if (evidence.itemStatus === 'Analyzed') {
      setPurpose('Court Trial Staging Handoff');
      setLocationTransfer('Forensic Lab -> Court Evidence Locker');
    } else {
      setPurpose('');
      setLocationTransfer('');
    }
  }, [show, evidence, validCustodians]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setInlineError(null);
    try {
      const data = await apiRequest('/transfers', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: evidence._id,
          receivedBy,
          purpose,
          locationTransfer,
        }),
      });
      notifySuccess(
        'Custody Transferred',
        `${data.evidence.barcodeId} transitioned to '${data.evidence.itemStatus}'.`
      );
      onTransferred?.(data);
      onHide();
    } catch (err) {
      setInlineError(err.message);
      notifyError(err, 'Custody transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-flex align-items-center gap-2">
            <ArrowLeftRight size={18} className="text-primary" />
            Transfer Custody
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {evidence && (
            <div className="p-2 px-3 rounded bg-light border mb-3 small">
              <div>
                <strong>Barcode:</strong> <span className="cc-mono">{evidence.barcodeId}</span>
              </div>
              <div>
                <strong>Transition:</strong>{' '}
                <span className="cc-mono">
                  {evidence.itemStatus} &rarr; {nextStatus || 'Blocked'}
                </span>
              </div>
            </div>
          )}

          {inlineError && (
            <Alert variant="danger" className="small py-2">
              {inlineError}
            </Alert>
          )}

          {validCustodians.length === 0 ? (
            <Alert variant="warning" className="small">
              No valid next custodians available for status{' '}
              <strong>{evidence?.itemStatus}</strong> (allowed roles:{' '}
              {allowedRoles.join(', ') || 'None'}).
            </Alert>
          ) : (
            <>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">
                  Valid Next Custodian ({allowedRoles.join(' / ')})
                </Form.Label>
                <Form.Select
                  value={receivedBy}
                  onChange={(e) => setReceivedBy(e.target.value)}
                  required
                >
                  {validCustodians.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role} • {u.badgeNumber})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Transfer Purpose</Form.Label>
                <Form.Control
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                />
              </Form.Group>

              <Form.Group>
                <Form.Label className="small fw-semibold">Location / Chain Movement</Form.Label>
                <Form.Control
                  required
                  value={locationTransfer}
                  onChange={(e) => setLocationTransfer(e.target.value)}
                />
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={submitting || validCustodians.length === 0}
          >
            {submitting ? <Spinner size="sm" animation="border" /> : 'Commit Transfer'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
