import { useState } from 'react';
import { Modal, Button, Form, Spinner } from 'react-bootstrap';
import { FolderPlus } from 'lucide-react';
import { apiRequest } from '../../services/apiClient.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function CreateCaseModal({ show, onHide, onCreated }) {
  const { notifyError, notifySuccess } = useToast();
  const [caseNumber, setCaseNumber] = useState(
    () => `CR-2026-${Math.floor(1000 + Math.random() * 8999)}`
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Open');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiRequest('/cases', {
        method: 'POST',
        body: JSON.stringify({ caseNumber, title, description, status }),
      });
      notifySuccess('Case Opened', `Created case ${data.case.caseNumber}`);
      setTitle('');
      setDescription('');
      onCreated?.(data.case);
      onHide();
    } catch (err) {
      notifyError(err, 'Failed to create case');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-flex align-items-center gap-2">
            <FolderPlus size={18} className="text-primary" />
            Open Criminal Case
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Case Docket Number</Form.Label>
            <Form.Control
              className="cc-mono"
              required
              value={caseNumber}
              onChange={(e) => setCaseNumber(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Case Title</Form.Label>
            <Form.Control
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="State v. ..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Status</Form.Label>
            <Form.Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="Open">Open</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Trial">Trial</option>
            </Form.Select>
          </Form.Group>

          <Form.Group>
            <Form.Label className="small fw-semibold">Summary</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? <Spinner size="sm" animation="border" /> : 'Create Case'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
