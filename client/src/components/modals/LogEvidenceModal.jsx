import { useState } from 'react';
import { Modal, Button, Form, InputGroup, Spinner } from 'react-bootstrap';
import { RefreshCw, PackagePlus } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';

const CATEGORIES = ['Weapon', 'Biological', 'Digital', 'Narcotics'];

function generateBarcode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
  return `EV-2026-${num}${suffix}`;
}

export default function LogEvidenceModal({ show, onHide, cases = [], defaultCaseId = '', onCreated }) {
  const { notifyError, notifySuccess } = useToast();
  const [barcodeId, setBarcodeId] = useState(generateBarcode);
  const [caseId, setCaseId] = useState(defaultCaseId);
  const [category, setCategory] = useState('Weapon');
  const [description, setDescription] = useState('');
  const [initialLocation, setInitialLocation] = useState('Scene Seizure — Central Vault Intake');
  const [submitting, setSubmitting] = useState(false);

  const selectedCaseId = caseId || defaultCaseId || cases[0]?._id || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiRequest('/evidence', {
        method: 'POST',
        body: JSON.stringify({
          barcodeId,
          caseId: selectedCaseId,
          category,
          description,
          initialLocation,
        }),
      });
      notifySuccess(
        'Evidence Logged',
        `Registered ${data.evidence.barcodeId} in state '${data.evidence.itemStatus}'.`
      );
      setBarcodeId(generateBarcode());
      setDescription('');
      onCreated?.(data.evidence);
      onHide();
    } catch (err) {
      notifyError(err, 'Failed to log new evidence');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-flex align-items-center gap-2">
            <PackagePlus size={18} className="text-primary" />
            Log New Seized Evidence
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Auto-Generated Barcode ID</Form.Label>
            <InputGroup>
              <Form.Control
                className="cc-mono"
                value={barcodeId}
                onChange={(e) => setBarcodeId(e.target.value)}
                required
              />
              <Button
                variant="outline-secondary"
                onClick={() => setBarcodeId(generateBarcode())}
                title="Regenerate Barcode"
              >
                <RefreshCw size={15} />
              </Button>
            </InputGroup>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Target Criminal Case</Form.Label>
            <Form.Select
              value={selectedCaseId}
              onChange={(e) => setCaseId(e.target.value)}
              required
            >
              {cases.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.caseNumber} — {c.title}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Evidence Category</Form.Label>
            <Form.Select value={category} onChange={(e) => setCategory(e.target.value)} required>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Physical / Digital Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Serial number, seal bag ID, packaging condition..."
            />
          </Form.Group>

          <Form.Group>
            <Form.Label className="small fw-semibold">Intake Storage Location</Form.Label>
            <Form.Control
              value={initialLocation}
              onChange={(e) => setInitialLocation(e.target.value)}
              required
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting || !selectedCaseId}>
            {submitting ? <Spinner size="sm" animation="border" /> : 'Log Evidence (Atomic)'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
