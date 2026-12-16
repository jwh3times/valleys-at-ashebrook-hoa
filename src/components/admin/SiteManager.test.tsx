import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const saveSite = vi.fn().mockResolvedValue(undefined);
const setSiteGate = vi.fn().mockResolvedValue(undefined);
const uploadHeroPhoto = vi.fn();
const saveHeroPhotoText = vi.fn().mockResolvedValue(undefined);
const removeHeroPhoto = vi.fn().mockResolvedValue(undefined);
vi.mock('../../lib/admin', () => ({
  saveSite: (...a: unknown[]) => saveSite(...a),
  setSiteGate: (...a: unknown[]) => setSiteGate(...a),
  uploadHeroPhoto: (...a: unknown[]) => uploadHeroPhoto(...a),
  saveHeroPhotoText: (...a: unknown[]) => saveHeroPhotoText(...a),
  removeHeroPhoto: (...a: unknown[]) => removeHeroPhoto(...a),
}));

const defaultSettings = {
  siteName: 'The Valleys at Ashebrook Residents',
  tagline: '',
  contactEmail: '',
  welcomeHeading: '',
  welcomeBody: '',
  officialMode: false,
  liveVotingEnabled: false,
  disclaimerText: '',
  aboutBody: '',
  popularSearches: ['Fence', 'Budget', 'Minutes'],
};

const fetchSiteSettings = vi.fn().mockResolvedValue(defaultSettings);
vi.mock('../../lib/content', () => ({
  fetchSiteSettings: (...a: unknown[]) => fetchSiteSettings(...a),
}));

import SiteManager from './SiteManager';

// #363: officialMode/liveVotingEnabled moved off the whole-blob PUT
// (`saveSite`) onto the audited compare-and-swap transition (`setSiteGate`).
// These tests pin that the toggles call the transition — never the blob
// save — with the value the form loaded as `expected`, that a conflict
// surfaces the server's message and reloads, and that the presentation
// fields are unaffected and still travel through `saveSite`.
describe('SiteManager gate toggles', () => {
  beforeEach(() => {
    saveSite.mockClear();
    setSiteGate.mockClear();
    setSiteGate.mockResolvedValue(undefined);
    fetchSiteSettings.mockClear();
    fetchSiteSettings.mockResolvedValue({ ...defaultSettings });
  });

  it('calls the audited transition, not the blob save, when official mode is toggled on', async () => {
    render(<SiteManager />);
    const toggle = await screen.findByRole('switch', {
      name: /official mode/i,
    });
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);

    await waitFor(() => expect(setSiteGate).toHaveBeenCalledTimes(1));
    expect(setSiteGate).toHaveBeenCalledWith('officialMode', false, true);
    expect(saveSite).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByText(/official mode turned on/i)).toBeInTheDocument(),
    );
  });

  it('gives Official mode and Live voting the anchors the admin Overview links to (#743)', async () => {
    const { container } = render(<SiteManager />);
    const official = await screen.findByRole('switch', {
      name: /official mode/i,
    });
    const live = screen.getByRole('switch', { name: /live voting/i });
    expect(container.querySelector('#official-mode')).toContainElement(
      official,
    );
    expect(container.querySelector('#live-voting')).toContainElement(live);
  });

  it('shows each gate as a switch named by its label and described by what it does (#754)', async () => {
    render(<SiteManager />);
    const official = await screen.findByRole('switch', {
      name: 'Official mode',
    });
    expect(official).toHaveAccessibleDescription(
      /Dues and homeowner proxies are hidden/,
    );
    const live = screen.getByRole('switch', { name: 'Live voting' });
    expect(live).toHaveAccessibleDescription(
      /Official mode must be on as well/,
    );
    expect(screen.getAllByRole('switch')).toHaveLength(5);
  });

  it('shows a gate on only when it is stored as literal true (#754)', async () => {
    fetchSiteSettings.mockResolvedValue({
      ...defaultSettings,
      officialMode: 'true',
      liveVotingEnabled: true,
    });
    render(<SiteManager />);
    expect(
      await screen.findByRole('switch', { name: 'Official mode' }),
    ).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Live voting' })).toBeChecked();
  });

  it('calls the audited transition when live voting is toggled on', async () => {
    render(<SiteManager />);
    const toggle = await screen.findByRole('switch', {
      name: /live voting/i,
    });
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);

    await waitFor(() => expect(setSiteGate).toHaveBeenCalledTimes(1));
    expect(setSiteGate).toHaveBeenCalledWith('liveVotingEnabled', false, true);
    expect(saveSite).not.toHaveBeenCalled();
  });

  it('shows the server conflict message and reloads when the gate changed first', async () => {
    setSiteGate.mockRejectedValueOnce(
      new Error(
        'officialMode was changed by someone else — reload and try again',
      ),
    );
    render(<SiteManager />);
    const toggle = await screen.findByRole('switch', {
      name: /official mode/i,
    });
    const loadsBeforeClick = fetchSiteSettings.mock.calls.length;

    fireEvent.click(toggle);

    await waitFor(() =>
      expect(
        screen.getByText(/officialMode was changed by someone else/i),
      ).toBeInTheDocument(),
    );
    // Reloaded after the conflict too, not only after success — the
    // checkbox must settle back to whatever is actually stored.
    expect(fetchSiteSettings.mock.calls.length).toBeGreaterThan(
      loadsBeforeClick,
    );
  });

  it('saves the edited disclaimer and about copy through the blob save, unaffected by the gates', async () => {
    render(<SiteManager />);
    const disclaimer = await screen.findByLabelText(/disclaimer/i);
    fireEvent.change(disclaimer, {
      target: { value: 'Custom disclaimer.' },
    });
    fireEvent.change(screen.getByLabelText(/about page/i), {
      target: { value: 'Para one.\n\nPara two.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }));

    await waitFor(() => expect(saveSite).toHaveBeenCalledTimes(1));
    expect(saveSite.mock.calls[0][0]).toMatchObject({
      disclaimerText: 'Custom disclaimer.',
      aboutBody: 'Para one.\n\nPara two.',
    });
    expect(setSiteGate).not.toHaveBeenCalled();
  });

  it('edits the Popular chips in five fields of up to 24 characters, saving the filled ones in order (#735)', async () => {
    render(<SiteManager />);
    const first = await screen.findByLabelText('Popular search 1');
    const fields = [1, 2, 3, 4, 5].map((n) =>
      screen.getByLabelText(`Popular search ${n}`),
    );
    expect(fields.map((f) => (f as HTMLInputElement).value)).toEqual([
      'Fence',
      'Budget',
      'Minutes',
      '',
      '',
    ]);
    expect(first).toHaveAttribute('maxLength', '24');

    fireEvent.change(fields[1], { target: { value: '  ' } });
    fireEvent.change(fields[4], { target: { value: ' Pool hours ' } });
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }));

    await waitFor(() => expect(saveSite).toHaveBeenCalledTimes(1));
    expect(saveSite.mock.calls[0][0].popularSearches).toEqual([
      'Fence',
      'Minutes',
      'Pool hours',
    ]);
  });

  it('says blank hides the About page in official mode', async () => {
    fetchSiteSettings.mockResolvedValue({
      ...defaultSettings,
      officialMode: true,
    });
    render(<SiteManager />);
    const field = await screen.findByLabelText(/about page/i);
    expect(field).toHaveAttribute(
      'placeholder',
      'Leave blank to hide the About page.',
    );
    expect(
      screen.getByText(/official mode on, a blank field hides the page/i),
    ).toBeInTheDocument();
  });

  it('says blank uses the built-in text when official mode is off', async () => {
    render(<SiteManager />);
    const field = await screen.findByLabelText(/about page/i);
    expect(field).toHaveAttribute(
      'placeholder',
      'Leave blank to use the built-in About copy.',
    );
    expect(
      screen.getByText(
        /official mode off, a blank field uses the built-in text/i,
      ),
    ).toBeInTheDocument();
  });
});

// #742: photo mode travels in the blob save; the photo itself is uploaded,
// edited and removed through its own routes, from its own card.
describe('SiteManager hero photo', () => {
  const PHOTO = {
    id: '3f2c8a1e-5b7d-4c9a-8e21-6d4b0f9a7c13',
    alt: 'The old sign',
    credit: 'B. Neighbor',
  };

  beforeEach(() => {
    saveSite.mockClear();
    uploadHeroPhoto.mockReset();
    uploadHeroPhoto.mockResolvedValue({ ...PHOTO, id: 'new' });
    saveHeroPhotoText.mockClear();
    removeHeroPhoto.mockClear();
    fetchSiteSettings.mockClear();
    fetchSiteSettings.mockResolvedValue({
      ...defaultSettings,
      heroPhotoMode: false,
      heroPhoto: null,
    });
  });

  it('saves the photo mode switch through the blob save', async () => {
    render(<SiteManager />);
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /show the hero photo/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }));
    await waitFor(() => expect(saveSite).toHaveBeenCalledTimes(1));
    expect(saveSite.mock.calls[0][0]).toMatchObject({ heroPhotoMode: true });
  });

  it('uploads the chosen photo with its alt text, credit and permission, then reloads', async () => {
    render(<SiteManager />);
    const file = new File(['bytes'], 'sign.jpg', { type: 'image/jpeg' });
    fireEvent.change(await screen.findByLabelText(/^photo$/i), {
      target: { files: [file] },
    });
    const alt = screen.getByLabelText(/^alt text$/i);
    expect(alt).toHaveValue('The Valleys at Ashebrook entrance sign');
    fireEvent.change(screen.getByLabelText(/^photo credit/i), {
      target: { value: 'A. Neighbor' },
    });
    const upload = screen.getByRole('button', { name: /upload photo/i });
    expect(upload).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /permission/i }));
    fireEvent.click(upload);
    await waitFor(() => expect(uploadHeroPhoto).toHaveBeenCalledTimes(1));
    expect(uploadHeroPhoto).toHaveBeenCalledWith(
      file,
      'The Valleys at Ashebrook entrance sign',
      'A. Neighbor',
      true,
    );
    await waitFor(() => expect(fetchSiteSettings).toHaveBeenCalledTimes(2));
    expect(saveSite).not.toHaveBeenCalled();
  });

  it('shows the server’s message when an upload is refused', async () => {
    uploadHeroPhoto.mockRejectedValue(
      new Error(
        'The photo must be at least 1,200 pixels wide; this one is 800.',
      ),
    );
    render(<SiteManager />);
    fireEvent.change(await screen.findByLabelText(/^photo$/i), {
      target: { files: [new File(['b'], 's.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /permission/i }));
    fireEvent.click(screen.getByRole('button', { name: /upload photo/i }));
    expect(
      await screen.findByText(/at least 1,200 pixels wide/i),
    ).toBeInTheDocument();
  });

  it('edits the stored photo’s alt text and credit without an upload', async () => {
    fetchSiteSettings.mockResolvedValue({
      ...defaultSettings,
      heroPhotoMode: true,
      heroPhoto: PHOTO,
    });
    render(<SiteManager />);
    const alt = await screen.findByLabelText(
      /^alt text for the current photo/i,
    );
    expect(alt).toHaveValue('The old sign');
    fireEvent.change(alt, { target: { value: 'The sign at dusk' } });
    fireEvent.change(screen.getByLabelText(/^credit for the current photo/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save photo text/i }));
    await waitFor(() =>
      expect(saveHeroPhotoText).toHaveBeenCalledWith(
        PHOTO.id,
        'The sign at dusk',
        '',
      ),
    );
    expect(uploadHeroPhoto).not.toHaveBeenCalled();
  });

  it('removes the stored photo in one action, without asking', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    fetchSiteSettings.mockResolvedValue({
      ...defaultSettings,
      heroPhotoMode: true,
      heroPhoto: PHOTO,
    });
    render(<SiteManager />);
    fireEvent.click(
      await screen.findByRole('button', { name: /remove hero photo/i }),
    );
    await waitFor(() => expect(removeHeroPhoto).toHaveBeenCalledWith(PHOTO.id));
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});
