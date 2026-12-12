import { Badge } from 'react-bootstrap';

const STATUS_VARIANTS = {
  Collected: 'primary',
  TransferredToLab: 'info',
  InAnalysis: 'warning',
  Analyzed: 'success',
  ReadyForCourt: 'dark',
  AdmittedExhibit: 'danger',
  Open: 'primary',
  'Under Investigation': 'info',
  Trial: 'warning',
  Closed: 'secondary',
  READ: 'secondary',
  WRITE: 'primary',
  UPDATE: 'warning',
  TRANSFER: 'info',
};

export default function StatusBadge({ value }) {
  const variant = STATUS_VARIANTS[value] || 'secondary';
  return (
    <Badge bg={variant} className="cc-status-pill">
      {value}
    </Badge>
  );
}
