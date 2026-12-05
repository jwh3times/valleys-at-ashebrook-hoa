/**
 * The four steps from a new account to homeowner access, as the SignIn
 * artboard draws them above the form (#722): Account (create account), then
 * Your property, Code and Done (verify property). Rendered on the server by
 * the register page and inside the verify form, which moves it on.
 */
const STEPS = ['Account', 'Your property', 'Code', 'Done'] as const;

export default function AccountSteps({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <ol aria-label="Steps" className="form-steps">
      {STEPS.map((label, i) => (
        <li
          key={label}
          className={
            i <= current
              ? 'form-steps__step form-steps__step--reached'
              : 'form-steps__step'
          }
          aria-current={i === current ? 'step' : undefined}
        >
          <span className="form-steps__bar" aria-hidden="true" />
          <span className="form-steps__label">{label}</span>
        </li>
      ))}
    </ol>
  );
}
