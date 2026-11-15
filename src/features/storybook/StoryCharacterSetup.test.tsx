import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StoryCharacterSetup } from './StoryCharacterSetup';
const mocks = vi.hoisted(() => ({ userId: 'user', act: vi.fn(), invoke: vi.fn(), upload: vi.fn(), remove: vi.fn(), access: { loading: false, hasEntitlement: true }, state: { data: { preferences: { character_mode: 'companion' }, characters: [] as any[] } } }));
vi.mock('@/hooks/useAccessStatus', () => ({ useAccessStatus: () => mocks.access }));
vi.mock('./useStorybook', () => ({ STORY_BUCKET: 'cosmiq-storybook', useStorybook: () => ({ ...mocks.state, user: { id: mocks.userId }, act: mocks.act, isSaving: false, isLoading: false }), useStoryImage: (path?: string) => ({ data: path ? `https://example.invalid/${path}` : null }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke }, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } } }));
vi.mock('./storyPhoto', () => ({ prepareStoryPhoto: async (file: File) => file }));
vi.mock('./StoryMotion', () => ({ StoryMotion: ({ children }: any) => children }));
const character = { id: 'avatar', mode: 'avatar', description: 'Teal coat', image_path: 'user/characters/avatar.png', approved_at: null };
beforeEach(() => { vi.clearAllMocks(); mocks.userId = 'user'; mocks.access = { loading: false, hasEntitlement: true }; mocks.state.data = { preferences: { character_mode: 'companion' }, characters: [] }; mocks.invoke.mockResolvedValue({ data: { character } }); mocks.act.mockResolvedValue({}); });
async function createPreview() {
  fireEvent.click(screen.getByRole('button', { name: 'Create a character instead' }));
  fireEvent.change(screen.getByLabelText('Face and hair'), { target: { value: 'Teal coat' } });
  fireEvent.click(screen.getByRole('checkbox')); fireEvent.click(screen.getByRole('button', { name: 'Create preview' }));
  await screen.findByAltText('Your character preview');
}
describe('saved story character', () => {
  it('explains the access requirement during onboarding and allows continuing without a paid request', async () => {
    mocks.access.hasEntitlement = false;
    const onDone = vi.fn();
    render(<StoryCharacterSetup onDone={onDone} />);
    expect(screen.getByText(/Your access could not be confirmed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create preview' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('shows the actual limit instead of a generic failure when the server rejects a preview', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context: new Response(JSON.stringify({ error: 'You have used today’s three character previews. Try again tomorrow.' }), { status: 429 }) } });
    render(<StoryCharacterSetup />);
    fireEvent.click(screen.getByRole('button', { name: 'Create a character instead' }));
  fireEvent.change(screen.getByLabelText('Face and hair'), { target: { value: 'Teal coat' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('three character previews');
    expect(screen.getByLabelText('Face and hair')).toHaveValue('Teal coat');
  });
  it('keeps the approved avatar visible and confirms the save instead of resetting to creation', async () => {
    render(<StoryCharacterSetup />); await createPreview();
    fireEvent.click(screen.getByRole('button', { name: 'Approve this character' }));
    await screen.findByText('Character saved. Your next Episodes will use this adventurer.');
    expect(screen.getByAltText('Your saved story character')).toBeInTheDocument();
    expect(screen.queryByLabelText('Face and hair')).not.toBeInTheDocument();
    expect(mocks.act).toHaveBeenCalledWith({ action: 'approve_character', payload: { id: 'avatar' } });
  });
  it('loads the current approved character on reopening, ignoring newer unapproved previews', () => {
    mocks.state.data = { preferences: { character_mode: 'avatar' }, characters: [{ ...character, id: 'unapproved', image_path: 'unapproved.png' }, { ...character, approved_at: '2026-10-26T12:00:00Z' }] };
    render(<StoryCharacterSetup />);
    expect(screen.getByAltText('Your saved story character')).toHaveAttribute('src', `https://example.invalid/${character.image_path}`);
    expect(screen.getByText('Saved · Used in future Episodes')).toBeInTheDocument();
  });
  it('retains the preview on a failed approval so the user can retry', async () => {
    mocks.act.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Offline'));
    render(<StoryCharacterSetup />); await createPreview(); fireEvent.click(screen.getByRole('button', { name: 'Approve this character' }));
    await screen.findByRole('alert'); expect(screen.getByAltText('Your character preview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve this character' }));
    await waitFor(() => expect(mocks.act).toHaveBeenCalledTimes(3));
    await screen.findByAltText('Your saved story character');
  });
  it('allows editing without discarding the saved avatar', () => {
    mocks.state.data = { preferences: { character_mode: 'avatar' }, characters: [{ ...character, approved_at: '2026-10-26T12:00:00Z' }] };
    render(<StoryCharacterSetup />); fireEvent.click(screen.getByRole('button', { name: 'Change my character' }));
    expect(screen.getByLabelText('Face and hair')).toHaveValue('Teal coat');
    fireEvent.click(screen.getByRole('button', { name: 'Keep my saved character' }));
    expect(screen.getByAltText('Your saved story character')).toBeInTheDocument(); expect(mocks.act).not.toHaveBeenCalled();
  });
});

it('starts with photo controls and does not require appearance text for photos',()=>{render(<StoryCharacterSetup initialConsent/>);expect(screen.queryByRole('combobox')).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Take a photo'})).toBeEnabled();expect(screen.getByRole('button',{name:'Upload a photo'})).toBeEnabled();expect(screen.queryByRole('textbox')).not.toBeInTheDocument();expect(screen.getByText(/Step into the adventure! Upload your photo/)).toBeInTheDocument();expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();expect(mocks.invoke).not.toHaveBeenCalled();});

it('uploads a photo without sending old appearance or outfit instructions', async () => {
  mocks.upload.mockResolvedValue({error:null}); mocks.remove.mockResolvedValue({error:null});
  vi.stubGlobal('URL', Object.assign(URL, {createObjectURL:vi.fn(()=> 'blob:photo-preview'),revokeObjectURL:vi.fn()}));
  mocks.invoke.mockResolvedValue({data:{character:{...character,character_class:'warrior'}}});
  render(<StoryCharacterSetup characterClass="warrior" initialConsent onDone={vi.fn()}/>);
  fireEvent.change(screen.getByLabelText('Upload your photo'), {target:{files:[new File(['photo'],'me.jpg',{type:'image/jpeg'})]}});
  await screen.findByAltText('Selected photo preview');
  fireEvent.click(screen.getByRole('button',{name:'Create preview'}));
  await screen.findByAltText('Your character preview');
  expect(mocks.invoke).toHaveBeenCalledWith('cosmiq-character-preview', expect.objectContaining({body:expect.objectContaining({mode:'photo',description:'',consent:true,character_class:'warrior'})}));
  expect(mocks.upload).toHaveBeenCalledOnce();
  expect(mocks.remove).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});

it('offers an explicit return to companion selection only when supplied by onboarding', () => {
 const back=vi.fn();const view=render(<StoryCharacterSetup onBack={back} onDone={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Change companion'}));expect(back).toHaveBeenCalledOnce();
 view.rerender(<StoryCharacterSetup/>);expect(screen.queryByRole('button',{name:'Change companion'})).not.toBeInTheDocument();
});


it('clears an unapproved preview and its consent when a different account opens setup', async () => {
  const view = render(<StoryCharacterSetup />);
  await createPreview();
  mocks.userId = 'new-user';
  view.rerender(<StoryCharacterSetup />);
  expect(screen.queryByAltText('Your character preview')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Create preview' })).toBeDisabled();
});

it('does not start generation after leaving during the begin-character request', async () => {
  let finishBegin!: (value: unknown) => void;
  mocks.act.mockImplementationOnce(() => new Promise(resolve => { finishBegin = resolve; }));
  const view = render(<StoryCharacterSetup initialConsent />);
  fireEvent.click(screen.getByRole('button', { name: 'Create a character instead' }));
  fireEvent.change(screen.getByLabelText('Face and hair'), { target: { value: 'Curly brown hair' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create preview' }));
  await waitFor(() => expect(mocks.act).toHaveBeenCalledWith({ action: 'begin_character' }));
  view.unmount();
  await act(async () => { finishBegin({}); });
  expect(mocks.invoke).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it('ignores the previous account’s late preview response', async () => {
  let finishPreview!: (value: unknown) => void;
  mocks.invoke.mockImplementationOnce(() => new Promise(resolve => { finishPreview = resolve; }));
  const view = render(<StoryCharacterSetup initialConsent />);
  fireEvent.click(screen.getByRole('button', { name: 'Create a character instead' }));
  fireEvent.change(screen.getByLabelText('Face and hair'), { target: { value: 'Curly brown hair' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create preview' }));
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledOnce());
  mocks.userId = 'new-user';
  view.rerender(<StoryCharacterSetup initialConsent={false} />);
  await act(async () => { finishPreview({ data: { character } }); });
  expect(screen.queryByAltText('Your character preview')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});

it('does not advance onboarding from an approval that completes after setup closes', async () => {
  const done = vi.fn();
  const view = render(<StoryCharacterSetup onDone={done} />);
  await createPreview();
  let finishApproval!: (value: unknown) => void;
  mocks.act.mockImplementationOnce(() => new Promise(resolve => { finishApproval = resolve; }));
  fireEvent.click(screen.getByRole('button', { name: 'Approve this character' }));
  view.unmount();
  await act(async () => { finishApproval({}); });
  expect(done).not.toHaveBeenCalled();
});


it('cleans up an uploaded reference without generating after setup closes during upload', async () => {
  let finishUpload!: (value: unknown) => void;
  mocks.upload.mockImplementationOnce(() => new Promise(resolve => { finishUpload = resolve; }));
  mocks.remove.mockResolvedValue({ error: null });
  const revoke = vi.fn();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:photo-preview'), revokeObjectURL: revoke }));
  const view = render(<StoryCharacterSetup initialConsent />);
  try {
    fireEvent.change(screen.getByLabelText('Upload your photo'), { target: { files: [new File(['photo'], 'me.jpg', { type: 'image/jpeg' })] } });
    await screen.findByAltText('Selected photo preview');
    fireEvent.click(screen.getByRole('button', { name: 'Create preview' }));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledOnce());
    const referencePath = mocks.upload.mock.calls[0][0];
    view.unmount();
    await act(async () => { finishUpload({ error: null }); });
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(mocks.remove).toHaveBeenCalledWith([referencePath]);
    expect(revoke).toHaveBeenCalledWith('blob:photo-preview');
  } finally { view.unmount(); vi.unstubAllGlobals(); }
});

it('sends the chosen class for a described character and clears its preview when the class changes', async () => {
  mocks.invoke.mockResolvedValue({data:{character:{...character,character_class:'mage'}}});
  const view=render(<StoryCharacterSetup characterClass="mage" />); await createPreview();
  expect(mocks.invoke).toHaveBeenCalledWith('cosmiq-character-preview', expect.objectContaining({body:expect.objectContaining({character_class:'mage',mode:'avatar'})}));
  view.rerender(<StoryCharacterSetup characterClass="rogue" />);
  expect(screen.queryByAltText('Your character preview')).not.toBeInTheDocument();
});
it('does not reuse an approved character with a different class outfit', () => {
  mocks.state.data={preferences:{character_mode:'avatar'},characters:[{...character,approved_at:'2026-10-26',character_class:'warrior'}]};
  render(<StoryCharacterSetup characterClass="cleric" onDone={vi.fn()} />);
  expect(screen.queryByAltText('Your saved story character')).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Skip for now'})).toBeInTheDocument();
});
it('refuses to approve a preview whose returned class does not match the chosen outfit', async () => {
  render(<StoryCharacterSetup characterClass="mage" initialConsent />);
  fireEvent.click(screen.getByRole('button',{name:'Create a character instead'}));
  fireEvent.change(screen.getByLabelText('Face and hair'),{target:{value:'Curly brown hair'}});
  fireEvent.click(screen.getByRole('button',{name:'Create preview'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('class outfit could not be confirmed');
  expect(screen.queryByRole('button',{name:'Approve this character'})).not.toBeInTheDocument();
});
