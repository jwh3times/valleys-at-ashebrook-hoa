import type { Visibility } from '../../lib/types';

// Who can see a record, in the canvas's words (#718). The one place a tier
// becomes a label and a colour.
export const TIER_LABELS: Record<Visibility, string> = {
  public: 'Everyone',
  homeowner: 'Homeowners',
  board: 'Board',
};

export default function TierBadge({ tier }: { tier: Visibility }) {
  return (
    <span className={`badge tier-badge tier-badge--${tier}`}>
      {TIER_LABELS[tier]}
    </span>
  );
}
