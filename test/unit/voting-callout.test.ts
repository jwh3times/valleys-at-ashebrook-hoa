import { describe, expect, it } from 'vitest';
import { votingCallout } from '../../src/lib/voting-callout';
import type {
  OpenElectionVotingItem,
  OpenMotionVotingItem,
  VotingLot,
} from '../../src/lib/types';

function lot(hasCast: boolean, propertyId = 'p1'): VotingLot {
  return {
    propertyId,
    address: '101 Example Street',
    platLotNumber: '12',
    weight: 1,
    hasCast,
    personOptions: [],
    proxyOptions: [],
  };
}

function election(
  id: string,
  title: string,
  lots: VotingLot[] = [lot(false)],
): OpenElectionVotingItem {
  return {
    kind: 'election',
    id,
    title,
    date: '2026-11-11',
    seats: 1,
    candidates: [],
    lots,
  };
}

function motion(
  id: string,
  meetingDate = '2026-11-11',
  lots: VotingLot[] = [lot(false)],
): OpenMotionVotingItem {
  return {
    kind: 'motion',
    id,
    text: 'Approve the budget.',
    meetingId: 'm1',
    meetingTitle: 'Annual meeting',
    meetingDate,
    lots,
  };
}

describe('votingCallout', () => {
  it('shows nothing when no occasion is open', () => {
    expect(votingCallout([])).toBeNull();
  });

  it('shows nothing when every lot has already cast', () => {
    expect(
      votingCallout([
        election('e1', '2027 board election', [lot(true)]),
        motion('mo1', '2026-11-11', [lot(true, 'p1'), lot(true, 'p2')]),
      ]),
    ).toBeNull();
  });

  it('names one open election and links to its ballot', () => {
    expect(votingCallout([election('e1', '2027 board election')])).toEqual({
      headline: 'Voting is open: 2027 board election',
      linkText: 'Go to your ballot',
      href: '/vote#vote-election-e1',
    });
  });

  it('names one open motion by its member meeting date', () => {
    expect(votingCallout([motion('mo1', '2026-11-11')])).toEqual({
      headline: 'Voting is open: a motion from the Nov 11 member meeting',
      linkText: 'Go to your ballot',
      href: '/vote#vote-motion-mo1',
    });
  });

  it('counts an occasion while any one of its lots is uncast', () => {
    expect(
      votingCallout([
        election('e1', '2027 board election', [
          lot(true, 'p1'),
          lot(false, 'p2'),
        ]),
      ])?.headline,
    ).toBe('Voting is open: 2027 board election');
  });

  it('leaves out an occasion already cast for every lot', () => {
    expect(
      votingCallout([
        election('e1', '2027 board election', [lot(true)]),
        motion('mo1', '2026-03-02'),
      ]),
    ).toEqual({
      headline: 'Voting is open: a motion from the Mar 2 member meeting',
      linkText: 'Go to your ballot',
      href: '/vote#vote-motion-mo1',
    });
  });

  it('counts an election and a motion, linking to every ballot', () => {
    expect(
      votingCallout([election('e1', '2027 board election'), motion('mo1')]),
    ).toEqual({
      headline: 'Voting is open: an election and a motion',
      linkText: 'Go to your ballots',
      href: '/vote',
    });
  });

  it('counts several of one kind with a numeral', () => {
    expect(
      votingCallout([election('e1', 'A'), election('e2', 'B')])?.headline,
    ).toBe('Voting is open: 2 elections');
    expect(
      votingCallout([motion('mo1'), motion('mo2'), motion('mo3')])?.headline,
    ).toBe('Voting is open: 3 motions');
  });

  it('counts mixed kinds, elections first', () => {
    expect(
      votingCallout([motion('mo1'), election('e1', 'A'), election('e2', 'B')])
        ?.headline,
    ).toBe('Voting is open: 2 elections and a motion');
    expect(
      votingCallout([election('e1', 'A'), motion('mo1'), motion('mo2')])
        ?.headline,
    ).toBe('Voting is open: an election and 2 motions');
  });

  it('encodes an occasion id in the link', () => {
    expect(votingCallout([election('a b', 'A')])?.href).toBe(
      '/vote#vote-election-a%20b',
    );
  });
});
