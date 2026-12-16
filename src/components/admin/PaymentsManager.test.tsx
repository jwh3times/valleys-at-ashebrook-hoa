import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import PaymentsManager from './PaymentsManager';
import * as admin from '../../lib/admin';
import type {
  AdminOpenPaymentException,
  AdminPaymentDetail,
  AdminPaymentSummary,
  LotSummary,
} from '../../lib/types';

vi.mock('../../lib/admin');
const mocked = vi.mocked(admin);

// Payment ids are random UUIDs, as the site mints them, so each row's Payment
// Reference (#562) is the one in its comment.
const PAY_1 = 'de501dc2-7a1b-4c3d-9e8f-0a1b2c3d4e5f'; // DE50-1DC2
const PAY_B = 'b0b0b0b0-1111-4111-8111-111111111111'; // B0B0-B0B0
const PAY_2 = '22220000-3333-4333-8333-333333333333'; // 2222-0000

/**
 * The board's Payments panel (ADR 0025, #545). Driven as a board member uses
 * it: by visible text and by the accessible names of the row actions, with
 * `fireEvent.change` where typing is not what is being tested.
 */

function lot(id: string, address: string): LotSummary {
  return { id, address, unit: null, status: 'active', voteWeight: 1 };
}

function payment(
  overrides: Partial<AdminPaymentSummary> = {},
): AdminPaymentSummary {
  return {
    id: PAY_1,
    lotId: 'lot-a',
    amountCents: 45000,
    origin: 'checkout',
    status: 'pending',
    ledgerState: 'none',
    providerPaymentRef: 'cs_test_one',
    createdAt: '2026-11-01T17:00:00.000Z',
    openExceptions: 0,
    ...overrides,
  };
}

function unmatched(
  overrides: Partial<AdminOpenPaymentException> = {},
): AdminOpenPaymentException {
  return {
    id: 'x-unmatched',
    reason: 'unmatched_payment',
    openedAt: '2026-11-02T16:00:00.000Z',
    paymentId: null,
    lotId: null,
    providerPaymentRef: 'cs_link_one',
    fact: {
      type: 'payment_succeeded',
      amountCents: 30000,
      currency: 'usd',
      occurredAt: '2026-11-02T15:00:00.000Z',
    },
    applicable: true,
    ...overrides,
  };
}

const dispute: AdminOpenPaymentException = {
  id: 'x-dispute',
  reason: 'dispute_opened',
  openedAt: '2026-11-03T16:00:00.000Z',
  paymentId: PAY_1,
  lotId: 'lot-a',
  providerPaymentRef: 'cs_test_one',
  fact: {
    type: 'dispute_opened',
    amountCents: 45000,
    currency: 'usd',
    occurredAt: '2026-11-03T15:00:00.000Z',
  },
  applicable: false,
};

const detail: AdminPaymentDetail = {
  ...payment({ status: 'succeeded', ledgerState: 'credited' }),
  events: [
    {
      id: 'ev-1',
      providerEventId: 'evt_1',
      type: 'payment_succeeded',
      amountCents: 45000,
      currency: 'usd',
      occurredAt: '2026-11-02T15:00:00.000Z',
      receivedAt: '2026-11-02T15:00:05.000Z',
      via: 'webhook',
      outcome: 'applied',
      ledgerEntryId: 'entry-1',
    },
    {
      id: 'ev-2',
      providerEventId: 'evt_2',
      type: 'funds_withdrawn',
      amountCents: 22500,
      currency: 'usd',
      occurredAt: '2026-11-04T15:00:00.000Z',
      receivedAt: '2026-11-04T15:00:05.000Z',
      via: 'webhook',
      outcome: 'exception',
      ledgerEntryId: null,
    },
  ],
  entries: [
    {
      id: 'entry-1',
      kind: 'payment',
      amountCents: -45000,
      effectiveDay: '2026-11-02',
      description: 'Online payment',
      reversesEntryId: null,
    },
  ],
  exceptions: [
    {
      id: 'x-partial',
      reason: 'partial_withdrawal',
      openedAt: '2026-11-04T16:00:00.000Z',
      resolution: {
        resolution: 'corrected_by_entry',
        note: 'Adjusted by hand',
        actingAccountId: 'board-1',
        resolvedAt: '2026-11-05T16:00:00.000Z',
      },
    },
  ],
};

/** The panel has loaded when the payment's references are on screen. */
const loaded = () => screen.findByText(/^Payment Reference DE50-1DC2 · /);

/** A payment's row in the payments table, found by its Details control. */
const paymentRow = (reference: string) =>
  screen
    .getByRole('button', { name: `Details of payment: ${reference}` })
    .closest('tr') as HTMLElement;

beforeEach(() => {
  vi.resetAllMocks();
  let keys = 0;
  mocked.newOperationKey.mockImplementation(() => `key-${++keys}`);
  mocked.fetchLots.mockResolvedValue([
    lot('lot-a', '1 Ashebrook Lane'),
    lot('lot-b', '2 Ashebrook Lane'),
  ]);
  mocked.fetchBoardPayments.mockResolvedValue({
    enabled: true,
    payments: [payment()],
    exceptions: [unmatched(), dispute],
  });
  mocked.fetchBoardPayment.mockResolvedValue(detail);
});

describe('with no payment provider configured', () => {
  it('says so, and offers nothing to act on', async () => {
    mocked.fetchBoardPayments.mockResolvedValue({
      enabled: false,
      payments: [],
      exceptions: [],
    });
    render(<PaymentsManager />);

    expect(
      await screen.findByText(/no payment provider is configured/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('the list of payments', () => {
  it('shows each payment with its Lot, amount, status and reference', async () => {
    render(<PaymentsManager />);
    await loaded();

    // Titled by its Lot, its amount and status in columns of their own (#753).
    const row = paymentRow('DE50-1DC2');
    expect(
      within(row).getByRole('rowheader', { name: /^1 Ashebrook Lane/ }),
    ).toBeInTheDocument();
    expect(within(row).getByText('$450.00')).toBeInTheDocument();
    expect(within(row).getByText('Processing')).toBeInTheDocument();
    expect(
      within(row).getByRole('button', { name: 'Re-sync payment: DE50-1DC2' }),
    ).toBeInTheDocument();
  });

  it('filters by Lot and by status', async () => {
    render(<PaymentsManager />);
    await loaded();

    fireEvent.change(screen.getByLabelText(/^show payments for$/i), {
      target: { value: 'lot-b' },
    });
    await waitFor(() =>
      expect(mocked.fetchBoardPayments).toHaveBeenLastCalledWith({
        lotId: 'lot-b',
        status: undefined,
      }),
    );
    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: 'failed' },
    });
    await waitFor(() =>
      expect(mocked.fetchBoardPayments).toHaveBeenLastCalledWith({
        lotId: 'lot-b',
        status: 'failed',
      }),
    );
  });

  it("keeps the filter's read when a row action's older reload answers last", async () => {
    render(<PaymentsManager />);
    await loaded();
    let answerStale: (
      v: Awaited<ReturnType<typeof admin.fetchBoardPayments>>,
    ) => void = () => {};
    mocked.resyncBoardPayment.mockResolvedValue({ recorded: 0 });
    mocked.fetchBoardPayments
      // The reload after the re-sync, held until the filter's read is in.
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerStale = resolve;
          }),
      )
      .mockResolvedValueOnce({
        enabled: true,
        payments: [
          payment({
            id: PAY_B,
            lotId: 'lot-b',
            providerPaymentRef: 'cs_test_b',
          }),
        ],
        exceptions: [],
      });

    fireEvent.click(
      screen.getByRole('button', { name: 'Re-sync payment: DE50-1DC2' }),
    );
    await waitFor(() =>
      expect(mocked.fetchBoardPayments).toHaveBeenCalledTimes(2),
    );
    fireEvent.change(screen.getByLabelText(/^show payments for$/i), {
      target: { value: 'lot-b' },
    });
    expect(
      await screen.findByRole('button', { name: 'Re-sync payment: B0B0-B0B0' }),
    ).toBeInTheDocument();

    answerStale({ enabled: true, payments: [payment()], exceptions: [] });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(
      screen.getByRole('button', { name: 'Re-sync payment: B0B0-B0B0' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Re-sync payment: DE50-1DC2' }),
    ).not.toBeInTheDocument();
  });
});

describe("a payment's detail", () => {
  it('shows every fact, the entries they wrote, and how each exception closed', async () => {
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(
      screen.getByRole('button', { name: 'Details of payment: DE50-1DC2' }),
    );

    expect(mocked.fetchBoardPayment).toHaveBeenCalledWith(PAY_1);
    expect(
      await screen.findByText(
        /Paid · \$450\.00 · sent by the provider · recorded/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Money taken back · \$225\.00 · sent by the provider · sent to the board/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Online payment/)).toBeInTheDocument();
    expect(
      screen.getByText(/Part of the payment was taken back/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Corrected with a ledger entry.*board-1.*Adjusted by hand/,
      ),
    ).toBeInTheDocument();
  });

  it('shows the last payment whose Details were opened, whichever read answers last', async () => {
    mocked.fetchBoardPayments.mockResolvedValue({
      enabled: true,
      payments: [
        payment(),
        payment({
          id: PAY_2,
          lotId: 'lot-b',
          providerPaymentRef: 'cs_test_two',
        }),
      ],
      exceptions: [],
    });
    let answerFirst: (v: AdminPaymentDetail) => void = () => {};
    mocked.fetchBoardPayment
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({
        ...detail,
        id: PAY_2,
        lotId: 'lot-b',
        providerPaymentRef: 'cs_test_two',
        events: [],
        entries: [],
        exceptions: [],
      });
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(
      screen.getByRole('button', { name: 'Details of payment: DE50-1DC2' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Details of payment: 2222-0000' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Details of payment: 2222-0000' }),
      ).toHaveAttribute('aria-expanded', 'true'),
    );
    answerFirst(detail);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(
      screen.getByRole('button', { name: 'Details of payment: DE50-1DC2' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Online payment/)).not.toBeInTheDocument();
  });

  it('names a payment the provider has no reference for by its Payment Reference', async () => {
    mocked.fetchBoardPayments.mockResolvedValue({
      enabled: true,
      payments: [payment({ providerPaymentRef: null })],
      exceptions: [],
    });
    render(<PaymentsManager />);
    expect(
      await screen.findByRole('button', {
        name: 'Details of payment: DE50-1DC2',
      }),
    ).toBeInTheDocument();
    expect(
      within(paymentRow('DE50-1DC2')).getByText(/provider reference none yet/),
    ).toBeInTheDocument();
  });

  it('shows the Payment Reference first, then the provider’s reference for its Dashboard (#562)', async () => {
    render(<PaymentsManager />);
    await loaded();

    expect(
      within(paymentRow('DE50-1DC2')).getByText(
        /Payment Reference DE50-1DC2 · provider reference cs_test_one/,
      ),
    ).toBeInTheDocument();
  });

  it('re-syncs one payment and says what was new', async () => {
    mocked.resyncBoardPayment.mockResolvedValue({ recorded: 1 });
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(
      screen.getByRole('button', { name: 'Re-sync payment: DE50-1DC2' }),
    );

    expect(
      await screen.findByText(/1 new fact recorded from the provider/i),
    ).toBeInTheDocument();
    expect(mocked.resyncBoardPayment).toHaveBeenCalledWith(PAY_1);
    // The list is read again, so the row shows what the pull changed.
    expect(mocked.fetchBoardPayments).toHaveBeenCalledTimes(2);
  });

  it('says plainly when a re-sync found nothing new', async () => {
    mocked.resyncBoardPayment.mockResolvedValue({ recorded: 0 });
    render(<PaymentsManager />);
    await loaded();
    fireEvent.click(
      screen.getByRole('button', { name: 'Re-sync payment: DE50-1DC2' }),
    );
    expect(
      await screen.findByText(/nothing new from the provider/i),
    ).toBeInTheDocument();
  });
});

describe('the exceptions queue', () => {
  it('says why each exception opened', async () => {
    render(<PaymentsManager />);
    await loaded();
    expect(
      screen.getByText(/Money that matches no payment started on this site/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The payer disputed the payment/),
    ).toBeInTheDocument();
  });

  it('names one linked to a payment by its Payment Reference, and one with no payment by the provider’s (#562)', async () => {
    render(<PaymentsManager />);
    await loaded();

    expect(
      screen.getByText(
        /Payment Reference DE50-1DC2 · provider reference cs_test_one · opened/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no lot · provider reference cs_link_one · opened/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Resolve exception: Money that matches no payment started on this site, cs_link_one',
      }),
    ).toBeInTheDocument();
  });

  it('resolves one with a reason and a note, under the key its form opened with', async () => {
    mocked.resolvePaymentException.mockResolvedValue({ id: 'key-x' });
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Resolve exception: The payer disputed the payment, DE50-1DC2',
      }),
    );
    const key = mocked.newOperationKey.mock.results.at(-1)?.value as string;
    fireEvent.change(screen.getByLabelText(/^resolution$/i), {
      target: { value: 'corrected_by_entry' },
    });
    fireEvent.change(screen.getByLabelText(/board-only note/i), {
      target: { value: 'Posted an adjustment' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm resolving exception: The payer disputed the payment, DE50-1DC2',
      }),
    );

    await waitFor(() =>
      expect(mocked.resolvePaymentException).toHaveBeenCalledWith({
        exceptionId: 'x-dispute',
        resolution: 'corrected_by_entry',
        note: 'Posted an adjustment',
        operationKey: key,
      }),
    );
    expect(await screen.findByText(/exception resolved/i)).toBeInTheDocument();
  });

  it('asks for a note before resolving as "other", and sends nothing', async () => {
    render(<PaymentsManager />);
    await loaded();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Resolve exception: The payer disputed the payment, DE50-1DC2',
      }),
    );
    fireEvent.change(screen.getByLabelText(/^resolution$/i), {
      target: { value: 'other' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm resolving exception: The payer disputed the payment, DE50-1DC2',
      }),
    );

    expect(
      await screen.findByText(/say what was decided/i),
    ).toBeInTheDocument();
    expect(mocked.resolvePaymentException).not.toHaveBeenCalled();
  });

  it('retries a failed resolve under the same key', async () => {
    mocked.resolvePaymentException
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({ id: 'key-x' });
    render(<PaymentsManager />);
    await loaded();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Resolve exception: The payer disputed the payment, DE50-1DC2',
      }),
    );
    const confirm = () =>
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Confirm resolving exception: The payer disputed the payment, DE50-1DC2',
        }),
      );

    confirm();
    expect(await screen.findByText(/Network down/)).toBeInTheDocument();
    confirm();

    await waitFor(() =>
      expect(mocked.resolvePaymentException).toHaveBeenCalledTimes(2),
    );
    const [first, second] = mocked.resolvePaymentException.mock.calls;
    expect(second?.[0].operationKey).toBe(first?.[0].operationKey);
  });

  it('applies an unmatched payment to the Lot the board chooses', async () => {
    mocked.applyUnmatchedPayment.mockResolvedValue({ paymentId: 'key-x' });
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Apply payment to a lot: cs_link_one',
      }),
    );
    const key = mocked.newOperationKey.mock.results.at(-1)?.value as string;
    fireEvent.change(screen.getByLabelText(/^apply to lot$/i), {
      target: { value: 'lot-b' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm applying payment to a lot: cs_link_one',
      }),
    );

    await waitFor(() =>
      expect(mocked.applyUnmatchedPayment).toHaveBeenCalledWith({
        exceptionId: 'x-unmatched',
        lotId: 'lot-b',
        operationKey: key,
      }),
    );
    expect(
      await screen.findByText(/applied to 2 Ashebrook Lane/i),
    ).toBeInTheDocument();
  });

  it('asks for a Lot before applying, and sends nothing', async () => {
    render(<PaymentsManager />);
    await loaded();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Apply payment to a lot: cs_link_one',
      }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm applying payment to a lot: cs_link_one',
      }),
    );
    expect(await screen.findByText(/choose the lot/i)).toBeInTheDocument();
    expect(mocked.applyUnmatchedPayment).not.toHaveBeenCalled();
  });

  it('offers no apply for an exception the board cannot apply', async () => {
    mocked.fetchBoardPayments.mockResolvedValue({
      enabled: true,
      payments: [payment()],
      exceptions: [dispute, unmatched({ applicable: false })],
    });
    render(<PaymentsManager />);
    await loaded();
    expect(
      screen.queryByRole('button', { name: /^Apply payment to a lot/ }),
    ).not.toBeInTheDocument();
  });
});

describe("the treasurer's export", () => {
  const CSV =
    'Effective day,Lot,Kind,Amount,Provider reference,Payment Reference,Entry id\r\n' +
    '2026-11-02,1 Ashebrook Lane,Payment,-450.00,cs_test_one,DE50-1DC2,entry-1\r\n';

  // The click spy below must not outlive this block.
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Captures what the panel hands the browser to save. */
  function captureDownloads() {
    const saved: { name: string; blob: Blob }[] = [];
    const blobs = new Map<string, Blob>();
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn((blob: Blob) => {
        const url = `blob:export-${blobs.size}`;
        blobs.set(url, blob);
        return url;
      }),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
      writable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ name: this.download, blob: blobs.get(this.href)! });
    });
    return saved;
  }

  const chooseDays = (first: string, last: string) => {
    fireEvent.change(screen.getByLabelText('First day'), {
      target: { value: first },
    });
    fireEvent.change(screen.getByLabelText('Last day'), {
      target: { value: last },
    });
  };

  it('saves the provider-sourced entries for the chosen days as a CSV file', async () => {
    const saved = captureDownloads();
    mocked.exportProviderEntries.mockResolvedValue(CSV);
    render(<PaymentsManager />);
    await loaded();

    chooseDays('2026-11-01', '2026-11-30');
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(mocked.exportProviderEntries).toHaveBeenCalledWith({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(saved[0].name).toBe('provider-entries-2026-11-01-to-2026-11-30.csv');
    expect(saved[0].blob.type).toBe('text/csv;charset=utf-8');
    expect(await saved[0].blob.text()).toBe(CSV);
  });

  it('asks for both days, in order, before exporting, and sends nothing', async () => {
    const saved = captureDownloads();
    render(<PaymentsManager />);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(
      await screen.findByText(/choose the first and last day/i),
    ).toBeInTheDocument();

    chooseDays('2026-11-30', '2026-11-01');
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(
      await screen.findByText(/last day must not be before the first/i),
    ).toBeInTheDocument();

    expect(mocked.exportProviderEntries).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
  });

  it('says why the site refused an export, and saves nothing', async () => {
    const saved = captureDownloads();
    mocked.exportProviderEntries.mockRejectedValue(
      new Error('The site is read-only for maintenance'),
    );
    render(<PaymentsManager />);
    await loaded();

    chooseDays('2026-11-01', '2026-11-30');
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(
      await screen.findByText(/Error: The site is read-only for maintenance/),
    ).toBeInTheDocument();
    expect(saved).toHaveLength(0);
  });
});

describe('the manager layout (#753)', () => {
  it('titles each exception by why it opened, its amount in a column of its own', async () => {
    render(<PaymentsManager />);
    await loaded();
    const row = screen
      .getByRole('rowheader', { name: /^The payer disputed the payment/ })
      .closest('tr') as HTMLElement;
    expect(within(row).getByText('$450.00')).toBeInTheDocument();
    expect(
      within(row).getByRole('button', {
        name: 'Resolve exception: The payer disputed the payment, DE50-1DC2',
      }),
    ).toBeInTheDocument();
  });

  it('opens a payment’s detail in a row of its own under the payment', async () => {
    render(<PaymentsManager />);
    await loaded();
    fireEvent.click(
      screen.getByRole('button', { name: 'Details of payment: DE50-1DC2' }),
    );
    const heading = await screen.findByRole('heading', {
      name: 'What the provider reported',
    });
    expect(heading.closest('tr')).not.toBeNull();
    expect(heading.closest('tr')).toBe(
      paymentRow('DE50-1DC2').nextElementSibling,
    );
  });

  it('opens a resolve form in a row of its own under the exception', async () => {
    render(<PaymentsManager />);
    await loaded();
    const resolve = screen.getByRole('button', {
      name: 'Resolve exception: The payer disputed the payment, DE50-1DC2',
    });
    fireEvent.click(resolve);
    expect(screen.getByLabelText(/^resolution$/i).closest('tr')).not.toBeNull();
    expect(screen.getByLabelText(/^resolution$/i).closest('tr')).toBe(
      resolve.closest('tr')?.nextElementSibling,
    );
  });
});
