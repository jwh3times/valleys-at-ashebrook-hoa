import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  AccessDenialRow,
  AuditIntegrityView,
  RedactionsView,
} from '../../lib/roster-admin';

// A PARTIAL mock: the reads and writes are stubbed, but `isCapabilityRefusal`
// stays real, because the whole point of the capability card is that the panel
// and the helper module agree on what a refusal looks like. Stubbing the
// predicate too would let that agreement rot and still pass.
const h = vi.hoisted(() => ({
  fetchRedactions: vi.fn(),
  fetchAccessDenials: vi.fn(),
  fetchAuditIntegrity: vi.fn(),
  redactPersonName: vi.fn(),
  redactContactMethod: vi.fn(),
  recordRedactionCleanup: vi.fn(),
}));

vi.mock('../../lib/roster-admin', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../lib/roster-admin')>();
  return { ...actual, ...h };
});

import CompliancePanel from './CompliancePanel';

const AUG_2026 = Date.UTC(2026, 7, 1, 16, 30);

const redactions: RedactionsView = {
  compliance: [
    {
      event_id: 'ev-1',
      recorded_at: AUG_2026,
      performed_by_account_id: 'acct-admin',
      target_person_id: 'person-1',
      target_contact_method_id: null,
      field_category: 'person_name',
      authorized_by_account_id: 'acct-admin',
      authority_kind: 'legal_requirement',
      authority_reference: 'NCGS 47F-3-118',
      reason_code: 'resident_request',
      task_count: 1,
      tasks_pending: 1,
      tasks_failed: 0,
    },
  ],
  tasks: [
    {
      id: 'task-1',
      redaction_event_id: 'ev-1',
      target_kind: 'pseudonymizer_catalog',
      target_identifier: 'person-1',
      status: 'pending',
      attempts: 0,
      last_error_code: null,
      created_at: AUG_2026,
      completed_at: null,
    },
  ],
};

const denials: AccessDenialRow[] = [
  {
    id: 'ev-2',
    recorded_at: AUG_2026,
    actor_account_id: 'acct-admin',
    event_kind: 'access_revoked',
    access_grant_id: 'grant-1',
    target_account_id: 'acct-other',
    grant_type: 'system_admin',
    requested_action: 'revoke',
    reason_code: 'last_system_administrator',
  },
];

const clean: AuditIntegrityView = {
  auditViolations: [],
  boardEligibilityViolations: [],
};

function authorized() {
  h.fetchRedactions.mockResolvedValue(redactions);
  h.fetchAccessDenials.mockResolvedValue(denials);
  h.fetchAuditIntegrity.mockResolvedValue(clean);
}

function forbidden() {
  // A caller without the technical capability gets the shared
  // capability gate's bare plain-text 403.
  h.fetchRedactions.mockRejectedValue(new Error('Forbidden'));
  h.fetchAccessDenials.mockRejectedValue(new Error('Forbidden'));
  h.fetchAuditIntegrity.mockRejectedValue(new Error('Forbidden'));
}

describe('CompliancePanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    h.redactPersonName.mockResolvedValue(undefined);
    h.redactContactMethod.mockResolvedValue(undefined);
    h.recordRedactionCleanup.mockResolvedValue(undefined);
  });

  it('explains itself instead of erroring when the caller lacks the capability', async () => {
    forbidden();
    render(<CompliancePanel />);

    expect(
      await screen.findByText(/requires system administrator access/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/granted at the adr 0022 cutover/i),
    ).toBeInTheDocument();
    // The refusal is explained, not surfaced as a failure, and no write
    // affordance is offered to a caller who cannot use it.
    expect(screen.queryByText(/^Error:/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /redact permanently/i }),
    ).not.toBeInTheDocument();
  });

  it('shows redactions, access denials, and audit integrity when authorized', async () => {
    authorized();
    render(<CompliancePanel />);

    expect(await screen.findByText('Redactions')).toBeInTheDocument();
    expect(screen.getByText(/NCGS 47F-3-118/)).toBeInTheDocument();
    expect(screen.getByText('Cleanup tasks')).toBeInTheDocument();
    expect(screen.getByText(/pseudonymizer catalog/i)).toBeInTheDocument();

    expect(screen.getByText('Access denials')).toBeInTheDocument();
    expect(screen.getByText(/revoke access/i)).toBeInTheDocument();
    expect(screen.getByText(/last_system_administrator/)).toBeInTheDocument();

    expect(screen.getByText('Audit integrity')).toBeInTheDocument();
    expect(
      screen.getByText(/no integrity violations.*expected, healthy state/is),
    ).toBeInTheDocument();
  });

  it('names the two integrity views when they do report violations', async () => {
    authorized();
    h.fetchAuditIntegrity.mockResolvedValue({
      auditViolations: [
        { event_id: 'ev-9', violation: 'detail_cardinality' as const },
      ],
      boardEligibilityViolations: [
        {
          board_term_id: 'term-1',
          person_id: 'person-2',
          qualifying_lot_id: 'lot-1',
          violation: 'qualifying_basis_missing' as const,
        },
      ],
    } satisfies AuditIntegrityView);
    render(<CompliancePanel />);

    expect(await screen.findByText(/detail_cardinality/)).toBeInTheDocument();
    expect(screen.getByText(/qualifying_basis_missing/)).toBeInTheDocument();
    expect(
      screen.queryByText(/no integrity violations/i),
    ).not.toBeInTheDocument();
  });

  /** Fills the redaction form; typing itself is not what these tests are
   * about, so each field is set in one change (verification.md). */
  function fillRedaction(idLabel: RegExp, id: string) {
    fireEvent.change(screen.getByLabelText(idLabel), {
      target: { value: id },
    });
    fireEvent.change(screen.getByLabelText(/statute, policy, or order/i), {
      target: { value: 'NCGS 47F-3-118' },
    });
    fireEvent.change(screen.getByLabelText(/reason code/i), {
      target: { value: 'resident_request' },
    });
  }
  const fillPersonRedaction = () => fillRedaction(/person id/i, 'person-1');

  it('redacts only after a dialog that names the target and says the change is irreversible', async () => {
    authorized();
    render(<CompliancePanel />);
    await screen.findByText('Redactions');
    const user = userEvent.setup();
    fillPersonRedaction();
    await user.click(
      screen.getByRole('button', { name: /redact permanently/i }),
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Redact person name: person-1',
    });
    expect(within(dialog).getByText(/irreversible/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/permanently removed for every viewer/i),
    ).toBeInTheDocument();
    expect(h.redactPersonName).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Redact permanently: person name person-1',
      }),
    );

    await waitFor(() =>
      expect(h.redactPersonName).toHaveBeenCalledWith({
        personId: 'person-1',
        authorityKind: 'legal_requirement',
        authorityReference: 'NCGS 47F-3-118',
        reason: 'resident_request',
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('names a contact method in the dialog and redacts it once confirmed', async () => {
    authorized();
    render(<CompliancePanel />);
    await screen.findByText('Redactions');
    const user = userEvent.setup();
    await user.selectOptions(
      screen.getByLabelText(/what to redact/i),
      'contact_method',
    );
    fillRedaction(/contact method id/i, 'cm-1');
    await user.click(
      screen.getByRole('button', { name: /redact permanently/i }),
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Redact contact method value: cm-1',
    });
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Redact permanently: contact method value cm-1',
      }),
    );
    await waitFor(() =>
      expect(h.redactContactMethod).toHaveBeenCalledWith({
        contactMethodId: 'cm-1',
        authorityKind: 'legal_requirement',
        authorityReference: 'NCGS 47F-3-118',
        reason: 'resident_request',
      }),
    );
    expect(h.redactPersonName).not.toHaveBeenCalled();
  });

  it('redacts nothing when the dialog is cancelled, keeping the form and handing focus back', async () => {
    authorized();
    render(<CompliancePanel />);
    await screen.findByText('Redactions');
    const user = userEvent.setup();
    fillPersonRedaction();
    const opener = screen.getByRole('button', { name: /redact permanently/i });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', {
      name: 'Redact person name: person-1',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
    expect(h.redactPersonName).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/person id/i)).toHaveValue('person-1');
  });

  it('takes focus into the dialog, and Escape closes it redacting nothing', async () => {
    authorized();
    render(<CompliancePanel />);
    await screen.findByText('Redactions');
    const user = userEvent.setup();
    fillPersonRedaction();
    const opener = screen.getByRole('button', { name: /redact permanently/i });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', {
      name: 'Redact person name: person-1',
    });
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
    expect(h.redactPersonName).not.toHaveBeenCalled();
  });

  it('refuses an id of only spaces instead of opening a dialog that names nothing', async () => {
    authorized();
    render(<CompliancePanel />);
    await screen.findByText('Redactions');
    fillRedaction(/person id/i, '   ');
    await userEvent.click(
      screen.getByRole('button', { name: /redact permanently/i }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText('Error: Enter the person id to redact.'),
    ).toBeInTheDocument();
    expect(h.redactPersonName).not.toHaveBeenCalled();
  });

  it('records a cleanup outcome without a dialog', async () => {
    authorized();
    render(<CompliancePanel />);

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Record purged: Pseudonymizer catalog cleanup for person-1',
      }),
    );

    await waitFor(() =>
      expect(h.recordRedactionCleanup).toHaveBeenCalledWith({
        taskId: 'task-1',
        status: 'succeeded',
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("surfaces the server's own message when a write is refused", async () => {
    authorized();
    h.recordRedactionCleanup.mockRejectedValue(
      new Error('Task already succeeded'),
    );
    render(<CompliancePanel />);

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Record purged: Pseudonymizer catalog cleanup for person-1',
      }),
    );

    expect(
      await screen.findByText(/Error: Task already succeeded/),
    ).toBeInTheDocument();
  });
});
