import { useState } from 'react';
import { Modal, Button, Form, Alert, Spinner } from 'react-bootstrap';
import { FlaskConical } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function SubmitLabAnalysisModal({ show, onHide, evidence, onCompleted }) {
  const { notifyError, notifySuccess } = useToast();
  const [testType, setTestType] = useState('Forensic Laboratory Examination');
  const [findings, setFindings] = useState('');
  const [attachmentsUrl, setAttachmentsUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setInlineError(null);
    try {
      const data = await apiRequest('/lab-analyses', {
        method: 'POST',
        body: JSON.stringify({
          evidenceId: evidence._id,
          testType,
          findings,
          attachmentsUrl: attachmentsUrl.trim() || null,
        }),
      });
      notifySuccess(
        'Lab Analysis Recorded',
        `${data.evidence.barcodeId} transitioned to '${data.evidence.itemStatus}'.`
      );
      setFindings('');
      setAttachmentsUrl('');
      onCompleted?.(data);
      onHide();
    } catch (err) {
      setInlineError(err.message);
      notifyError(err, 'Failed to submit lab analysis');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-flex align-items-center gap-2">
            <FlaskConical size={18} className="text-info" />
            Submit Lab Analysis Report
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {evidence && (
            <div className="p-2 px-3 rounded bg-light border mb-3 small">
              <strong>Barcode:</strong> <span className="cc-mono">{evidence.barcodeId}</span> —{' '}
              <span>{evidence.category}</span>
            </div>
          )}

          {inlineError && (
            <Alert variant="danger" className="small py-2">
              {inlineError}
            </Alert>
          )}

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Test / SOP Methodology</Form.Label>
            <Form.Control
              required
              value={testType}
              onChange={(e) => setTestType(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Analytical Findings</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              required
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              placeholder="Enter validated laboratory conclusions, match statistics, or hash verification..."
            />
          </Form.Group>

          <Form.Group>
            <Form.Label className="small fw-semibold">Report / Spectrum URL (Optional)</Form.Label>
            <Form.Control
              type="url"
              value={attachmentsUrl}
              onChange={(e) => setAttachmentsUrl(e.target.value)}
              placeholder="https://forensics.chaincustody.local/reports/..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="info" className="text-white" disabled={submitting}>
            {submitting ? <Spinner size="sm" animation="border" /> : 'Submit Findings'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
