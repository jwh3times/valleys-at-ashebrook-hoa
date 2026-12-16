import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import AssistantChat from './AssistantChat';

function sseResponse(frames: string[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const f of frames) c.enqueue(new TextEncoder().encode(f));
      c.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  });
}

afterEach(() => vi.restoreAllMocks());

describe('AssistantChat', () => {
  it('sends a question and renders the streamed answer + sources', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'The late fee ' })}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'is $25.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );

    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() =>
      expect(screen.getByText(/The late fee is \$25\./)).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /Bylaws/ })).toHaveAttribute(
      'href',
      '/api/files/d1',
    );
  });

  it('shows the error and drops the empty assistant bubble on an error frame', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: error\ndata: ${JSON.stringify({ message: 'The assistant hit an error. Please try again.' })}\n\n`,
      ]),
    );

    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() =>
      expect(
        screen.getByText(/The assistant hit an error\. Please try again\./),
      ).toBeInTheDocument(),
    );
    // No lingering empty assistant bubble: only the user's message remains in the log.
    expect(screen.queryByText('…')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Bylaws/ }),
    ).not.toBeInTheDocument();
  });

  it('falls back to a generic message when a non-ok response has an empty body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('', { status: 500 }),
    );

    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() =>
      expect(
        screen.getByText(/The assistant is unavailable\./),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText('…')).not.toBeInTheDocument();
  });

  it('shows a general-knowledge notice when no documents matched (empty sources)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'Generally, fences need approval.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'fences?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByText(/general knowledge only/i)).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/Generally, fences need approval\./),
    ).toBeInTheDocument();
  });

  it('does not show the notice when documents matched', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'The late fee is $25.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByText(/The late fee is \$25\./)).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/general knowledge only/i),
    ).not.toBeInTheDocument();
  });

  it('shows the question and the answer in the conversation log, with the sources listed under it (#754)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'The late fee is $25.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    const log = screen.getByRole('log', { name: 'Conversation' });
    await waitFor(() =>
      expect(within(log).getByText('The late fee is $25.')).toBeVisible(),
    );
    expect(within(log).getByText('late fee?')).toBeVisible();
    const sources = within(log).getByRole('list');
    expect(within(sources).getByRole('link', { name: 'Bylaws' })).toBeVisible();
    expect(within(log).getByText('Sources')).toBeVisible();
  });

  it('shows the answer in its labelled parts, From the documents and General knowledge, as drawn', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'From the documents:\nThe late fee is $25. [Source 1]\n\n' })}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'General knowledge:\nLate fees are common.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    const log = screen.getByRole('log', { name: 'Conversation' });
    await waitFor(() =>
      expect(within(log).getByText('Late fees are common.')).toBeVisible(),
    );
    const documents = within(log).getByText('From the documents');
    const general = within(log).getByText('General knowledge');
    expect(documents.parentElement).toHaveTextContent(
      'From the documentsThe late fee is $25. [Source 1]',
    );
    expect(general.parentElement).toHaveTextContent(
      'General knowledgeLate fees are common.',
    );
    // Each label in its own colour, as drawn: documents primary, general accent.
    expect(documents).toHaveClass('assistant-panel__part-label--documents');
    expect(general).toHaveClass('assistant-panel__part-label--general');
    // The heading lines themselves are not repeated in the text.
    expect(within(log).queryByText(/^From the documents:/)).toBeNull();
  });

  it('labels an answer with no matching documents General knowledge, even when the model claims the documents', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'From the documents:\nUsually a contractor mows.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), {
      target: { value: 'who mows?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    const log = screen.getByRole('log', { name: 'Conversation' });
    await waitFor(() =>
      expect(within(log).getByText('Usually a contractor mows.')).toBeVisible(),
    );
    expect(within(log).getByText('General knowledge')).toBeVisible();
    expect(within(log).queryByText('From the documents')).toBeNull();
  });

  it('sends on Enter but starts a new line on Shift+Enter', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        sseResponse([
          `event: sources\ndata: []\n\n`,
          `event: done\ndata: {}\n\n`,
        ]),
      );
    render(<AssistantChat />);
    const field = screen.getByRole('textbox', { name: 'Your question' });
    fireEvent.change(field, { target: { value: 'fences?' } });
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    // Enter that picks a word in an input method composes; it does not send.
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toMatchObject({
      question: 'fences?',
    });
  });

  it('gives the question field focus back once the answer is in', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: []\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'Generally, yes.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    const field = screen.getByRole('textbox', { name: 'Your question' });
    field.focus();
    fireEvent.change(field, { target: { value: 'fences?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(field).toBeDisabled());
    // A browser drops focus from a disabled field; jsdom keeps it, so drop it
    // here as the browser would.
    field.blur();
    expect(field).not.toHaveFocus();
    await waitFor(() => expect(field).toBeEnabled());
    await waitFor(() => expect(field).toHaveFocus());
  });

  it('clears the log when New conversation is clicked', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `event: sources\ndata: ${JSON.stringify([{ id: 'd1', title: 'Bylaws', category: 'Governing Documents', href: '/api/files/d1' }])}\n\n`,
        `event: token\ndata: ${JSON.stringify({ text: 'The late fee is $25.' })}\n\n`,
        `event: done\ndata: {}\n\n`,
      ]),
    );
    render(<AssistantChat />);
    fireEvent.change(screen.getByPlaceholderText(/ask/i), {
      target: { value: 'late fee?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByText(/The late fee is \$25\./)).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /new conversation/i }));
    expect(
      screen.queryByText(/The late fee is \$25\./),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Bylaws/ }),
    ).not.toBeInTheDocument();
  });
});
