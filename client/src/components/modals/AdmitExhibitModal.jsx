import { useState } from 'react';
import { Modal, Button, Form, Alert, Spinner } from 'react-bootstrap';
import { Gavel } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function AdmitExhibitModal({ show, onHide, evidence, onAdmitted }) {
  const { notifyError, notifySuccess } = useToast();
  const [exhibitNumber, setExhibitNumber] = useState(
    () => `People-Ex-${Math.floor(10 + Math.random() * 89)}A`
  );
  const [courtDate, setCourtDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setInlineError(null);
    try {
      const data = await apiRequest('/exhibits', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: evidence._id,
          caseId: evidence.caseId?._id || evidence.caseId,
          exhibitNumber,
          courtDate,
        }),
      });
      notifySuccess(
        'Exhibit Admitted',
        `${data.evidence.barcodeId} admitted as '${data.exhibit.exhibitNumber}'.`
      );
      onAdmitted?.(data);
      onHide();
    } catch (err) {
      setInlineError(err.message);
      notifyError(err, 'Failed to admit court exhibit');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-flex align-items-center gap-2">
            <Gavel size={18} className="text-warning" />
            Admit Court Exhibit
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {evidence && (
            <div className="p-2 px-3 rounded bg-light border mb-3 small">
              <div>
                <strong>Barcode:</strong> <span className="cc-mono">{evidence.barcodeId}</span>
              </div>
              <div className="text-truncate">
                <strong>Item:</strong> {evidence.description}
              </div>
            </div>
          )}

          {inlineError && (
            <Alert variant="danger" className="small py-2">
              {inlineError}
            </Alert>
          )}

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Official Court Exhibit Number</Form.Label>
            <Form.Control
              className="cc-mono"
              required
              value={exhibitNumber}
              onChange={(e) => setExhibitNumber(e.target.value)}
            />
          </Form.Group>

          <Form.Group>
            <Form.Label className="small fw-semibold">Hearing / Admission Date</Form.Label>
            <Form.Control
              type="date"
              required
              value={courtDate}
              onChange={(e) => setCourtDate(e.target.value)}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="dark" disabled={submitting}>
            {submitting ? <Spinner size="sm" animation="border" /> : 'Admit into Record'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
