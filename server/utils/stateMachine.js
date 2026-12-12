const EVIDENCE_FLOW = [
  'Collected',
  'TransferredToLab',
  'InAnalysis',
  'Analyzed',
  'ReadyForCourt',
  'AdmittedExhibit',
];

const ALLOWED_TRANSITIONS = Object.freeze({
  Collected: ['TransferredToLab'],
  TransferredToLab: ['InAnalysis'],
  InAnalysis: ['Analyzed'],
  Analyzed: ['ReadyForCourt'],
  ReadyForCourt: ['AdmittedExhibit'],
  AdmittedExhibit: [],
});

const TRANSITION_ROLE_PERMISSIONS = Object.freeze({
  'null->Collected': ['Officer'],
  'Collected->TransferredToLab': ['Officer'],
  'TransferredToLab->InAnalysis': ['LabTech'],
  'InAnalysis->Analyzed': ['LabTech'],
  'Analyzed->ReadyForCourt': ['Officer', 'LabTech'],
  'ReadyForCourt->AdmittedExhibit': ['Judge'],
});

const ROLE_CAPABILITIES = Object.freeze({
  Officer: [
    'Log new evidence (Collected)',
    'Initiate lab transfer (Collected -> TransferredToLab)',
    'Prepare analyzed evidence for court (Analyzed -> ReadyForCourt)',
  ],
  LabTech: [
    'Receive lab transfer (TransferredToLab -> InAnalysis)',
    'Log forensic lab analysis (InAnalysis -> Analyzed)',
    'Release analyzed evidence for court (Analyzed -> ReadyForCourt)',
  ],
  Judge: ['Admit court exhibit (ReadyForCourt -> AdmittedExhibit)'],
  Admin: ['View immutable audit logs', 'Manage users and roles'],
});

function createHttpError(status, message, code) {
  const err = new Error(message);
  err.status = status;
  err.statusCode = status;
  err.code = code;
  return err;
}

/**
 * Validates that an EvidenceItem state transition follows the strict sequential lifecycle
 * and that the acting user's role is permitted to perform that transition.
 *
 * Throws 409 Conflict on illegal state jumps and 403 Forbidden on unauthorized roles.
 */
export function validateEvidenceTransition(currentStatus, nextStatus, userRole) {
  if (!EVIDENCE_FLOW.includes(nextStatus)) {
    throw createHttpError(
      409,
      `Illegal target state '${nextStatus}'. Valid states: ${EVIDENCE_FLOW.join(' -> ')}.`,
      'INVALID_EVIDENCE_STATE'
    );
  }

  if (currentStatus === null || currentStatus === undefined) {
    if (nextStatus !== 'Collected') {
      throw createHttpError(
        409,
        `Illegal initial state '${nextStatus}'. Newly logged evidence must start in 'Collected'.`,
        'ILLEGAL_STATE_TRANSITION'
      );
    }
  } else {
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes(nextStatus)) {
      const expectedHint =
        allowedNext.length > 0
          ? `Allowed next state from '${currentStatus}': '${allowedNext.join(', ')}'.`
          : `'${currentStatus}' is a terminal state and cannot transition further.`;

      throw createHttpError(
        409,
        `Illegal state transition from '${currentStatus}' to '${nextStatus}'. ${expectedHint}`,
        'ILLEGAL_STATE_TRANSITION'
      );
    }
  }

  const key = `${currentStatus ?? 'null'}->${nextStatus}`;
  const permittedRoles = TRANSITION_ROLE_PERMISSIONS[key] || [];

  if (!permittedRoles.includes(userRole)) {
    throw createHttpError(
      403,
      `Role '${userRole}' is not authorized for transition '${key}'. Permitted role(s): ${permittedRoles.join(', ')}.`,
      'ROLE_TRANSITION_FORBIDDEN'
    );
  }

  return true;
}

/**
 * Resolves the next lifecycle state for a custody transfer when not explicitly supplied,
 * or validates an explicitly requested target state against the state machine.
 */
export function resolveTransferTargetStatus(currentStatus, requestedStatus) {
  if (requestedStatus) {
    return requestedStatus;
  }

  const defaultTransferMap = {
    Collected: 'TransferredToLab',
    TransferredToLab: 'InAnalysis',
    Analyzed: 'ReadyForCourt',
  };

  if (defaultTransferMap[currentStatus]) {
    return defaultTransferMap[currentStatus];
  }

  throw createHttpError(
    409,
    `Illegal custody transfer while evidence is in '${currentStatus}' state. Next step requires ${
      currentStatus === 'InAnalysis'
        ? 'LabTech analysis completion (POST /api/lab-analyses)'
        : currentStatus === 'ReadyForCourt'
          ? 'Judge exhibit admission (POST /api/exhibits)'
          : 'no further custody transfers (terminal AdmittedExhibit state)'
    }.`,
    'ILLEGAL_STATE_TRANSITION'
  );
}

export {
  EVIDENCE_FLOW,
  ALLOWED_TRANSITIONS,
  TRANSITION_ROLE_PERMISSIONS,
  ROLE_CAPABILITIES,
};
