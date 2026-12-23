import { useState, type FormEvent } from 'react';
import { SITE_NAME } from '../../lib/site';
import Alert from '../ui/Alert';

type Status = 'idle' | 'submitting' | 'success' | 'error';

type ContactFormProps = {
  // Named for what it is — the Web3Forms submission key — rather than
  // `accessKey`, which collides with the DOM `accesskey` attribute and reads
  // to both humans and linters as a keyboard shortcut.
  web3formsKey?: string;
};

export default function ContactForm({ web3formsKey }: ContactFormProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  if (!web3formsKey) {
    return (
      <Alert tone="warning" title="Setup needed">
        The contact form isn’t connected yet. Add a free Web3Forms access key as{' '}
        <code>WEB3FORMS_KEY</code> in <code>cloudflare.config.ts</code> and{' '}
        <code>wrangler.toml</code> (see <code>SETUP.md</code>).
      </Alert>
    );
  }
  const configuredAccessKey = web3formsKey;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg('');
    const form = e.currentTarget;
    const data = new FormData(form);
    data.append('access_key', configuredAccessKey);
    if (!data.get('subject')) {
      data.set('subject', `New message from the ${SITE_NAME} website`);
    }
    data.append('from_name', `${SITE_NAME} website`);

    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: data,
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (json.success) {
        setStatus('success');
        form.reset();
      } else {
        setStatus('error');
        setErrorMsg(json.message ?? 'Something went wrong. Please try again.');
      }
    } catch {
      setStatus('error');
      setErrorMsg('Network error. Please try again later.');
    }
  }

  if (status === 'success') {
    return (
      <div className="form-page__form">
        <Alert tone="success" title="Message sent">
          Thanks — your message has been sent. You’ll hear back soon.
        </Alert>
        <button
          type="button"
          className="btn btn--secondary form-page__submit"
          onClick={() => setStatus('idle')}
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    // POST, so a submit before the page's script has run never puts the
    // message in the URL.
    <form className="form-page__form" method="post" onSubmit={handleSubmit}>
      {/* A spam trap: out of sight and out of the accessibility tree. A
          person never ticks it; a bot filling every field does. */}
      <div className="honeypot" aria-hidden="true">
        <label>
          Leave this box unticked
          <input
            type="checkbox"
            name="botcheck"
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </div>

      <div className="form-page__row">
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="email">Your email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor="subject">Subject</label>
        <input
          id="subject"
          name="subject"
          type="text"
          placeholder="What’s this about?"
        />
      </div>
      <div className="field">
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" required />
      </div>
      {status === 'error' && <Alert tone="danger">{errorMsg}</Alert>}
      <button
        className="btn form-page__submit"
        type="submit"
        disabled={status === 'submitting'}
      >
        {status === 'submitting' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
