import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingCharacterSetup } from './OnboardingCharacterSetup';
vi.mock('./StoryCharacterSetup', () => ({ StoryCharacterSetup: ({characterClass, onBack, onDone}: any) => <section aria-label="Photo step"><span>{characterClass}</span><button onClick={onBack}>Change class</button><button onClick={onDone}>Skip photo</button></section> }));
const props = () => ({ saveClass: vi.fn().mockResolvedValue(undefined), onBack: vi.fn(), onDone: vi.fn(), initialConsent: false });
async function choose(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  fireEvent.click(screen.getByRole('button', { name: `Choose ${name}` }));
}
describe('class before character setup', () => {
  it('shows four classes and only specialization names, then waits for the save before showing photos', async () => {
    const p = props(); let finish!: () => void;
    p.saveClass.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
    render(<OnboardingCharacterSetup {...p} />);
    for (const name of ['Warrior','Mage','Rogue','Cleric']) expect(screen.getByRole('button',{name})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Warrior'}));
    expect(screen.getByText('Warden')).toBeInTheDocument();
    expect(screen.queryByText('Guardian')).not.toBeInTheDocument();
    expect(screen.queryByText('Warlord')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Choose Warrior'}));
    expect(p.saveClass).toHaveBeenCalledWith('warrior');
    expect(screen.queryByLabelText('Photo step')).not.toBeInTheDocument();
    finish(); await screen.findByLabelText('Photo step');
  });
  it('keeps the selection visible on failure and supports retry without skipping the checkpoint', async () => {
    const p = props(); p.saveClass.mockRejectedValueOnce(new Error('offline'));
    render(<OnboardingCharacterSetup {...p} />); await choose('Mage');
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved');
    expect(screen.queryByLabelText('Photo step')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Choose Mage'}));
    expect(await screen.findByLabelText('Photo step')).toHaveTextContent('mage');
  });
  it('resumes a saved class, supports changing it, and retains it when skipping the photo', async () => {
    const p = props(); render(<OnboardingCharacterSetup {...p} initialClass="rogue" />);
    expect(screen.getByLabelText('Photo step')).toHaveTextContent('rogue');
    fireEvent.click(screen.getByRole('button',{name:'Change class'})); await choose('Cleric');
    await waitFor(() => expect(screen.getByLabelText('Photo step')).toHaveTextContent('cleric'));
    fireEvent.click(screen.getByRole('button',{name:'Skip photo'})); expect(p.onDone).toHaveBeenCalledOnce();
  });
});

it('switches all class portraits and the expanded portrait without selecting a class', async () => {
  const p = props();
  const { container } = render(<OnboardingCharacterSetup {...p} />);
  const portraits = () => [...container.querySelectorAll('img')].map(image => image.getAttribute('src'));
  expect(portraits()).toHaveLength(4);
  expect(portraits().every(src => !src?.includes('-male'))).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Show male class artwork' }));
  expect(portraits().every(src => src?.includes('-male.jpg'))).toBe(true);
  expect(p.saveClass).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Mage' }));
  expect(portraits()).toHaveLength(1);
  expect(portraits()[0]).toContain('mage-male.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'Show female class artwork' }));
  expect(portraits()[0]).toContain('/mage.jpg');
  expect(screen.getByRole('heading', { name: 'Mage' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'All classes' }));
  expect(portraits().every(src => !src?.includes('-male'))).toBe(true);
  expect(p.saveClass).not.toHaveBeenCalled();
});
