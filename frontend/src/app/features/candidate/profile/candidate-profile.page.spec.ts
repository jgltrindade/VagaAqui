import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CandidateProfile } from '../../../core/models/candidate.model';
import { NotificationService } from '../../../core/services/notification.service';
import { CandidateService } from '../candidate.service';
import { profileChecklist } from '../dashboard/candidate-dashboard.page';
import { CandidateProfilePage } from './candidate-profile.page';

const profile: CandidateProfile = {
  id: 1,
  fullName: 'Ana Teste',
  email: 'ana@teste.dev',
  phone: null,
  city: 'Florianópolis',
  state: 'SC',
  professionalSummary: null,
  experiences: [{ companyName: 'Loja A', position: 'Atendente', startDate: '2021-03-01', endDate: null, description: null }],
  educations: [],
  skills: ['Excel'],
  resume: null,
};

describe('CandidateProfilePage', () => {
  let fixture: ComponentFixture<CandidateProfilePage>;
  let candidates: { getMyProfile: ReturnType<typeof vi.fn>; updateMyProfile: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    candidates = { getMyProfile: vi.fn().mockReturnValue(of(profile)), updateMyProfile: vi.fn().mockReturnValue(of(profile)) };
    await TestBed.configureTestingModule({
      imports: [CandidateProfilePage],
      providers: [
        provideRouter([]),
        { provide: CandidateService, useValue: candidates },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CandidateProfilePage);
    await fixture.whenStable();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const page = () => fixture.componentInstance as unknown as { form: FormGroup; skills: () => string[] };
  const button = (text: string) =>
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!;
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('loads existing experiences and skills', () => {
    expect(el().querySelectorAll('fieldset').length).toBe(1);
    expect(el().textContent).toContain('Excel');
  });

  it('adds and removes experiences with period validation', async () => {
    button('Adicionar experiência').click();
    await fixture.whenStable();
    const experiences = page().form.get('experiences') as unknown as { at(i: number): FormGroup; length: number };
    experiences.at(1).patchValue({ companyName: 'Loja B', position: 'Caixa', startDate: '2023-05-01', endDate: '2022-01-01' });
    await fixture.whenStable();

    expect(experiences.at(1).hasError('period')).toBe(true);
    await submit();
    expect(candidates.updateMyProfile).not.toHaveBeenCalled();
    expect(el().textContent).toContain('O término deve ser posterior ao início.');

    button('Remover experiência').click();
    await fixture.whenStable();
    expect(experiences.length).toBe(1);
  });

  it('sends the full profile with normalized empty values', async () => {
    page().form.patchValue({ phone: '', professionalSummary: '  Atendente dedicada ' });

    await submit();

    expect(candidates.updateMyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Ana Teste',
        phone: null,
        professionalSummary: 'Atendente dedicada',
        skills: ['Excel'],
        experiences: [expect.objectContaining({ companyName: 'Loja A', endDate: null, description: null })],
        educations: [],
      }),
    );
  });
});

describe('profileChecklist', () => {
  it('marks what is still missing', () => {
    const items = profileChecklist(profile);
    expect(items.filter((i) => i.done).map((i) => i.label)).toEqual(['Cidade e estado', 'Experiência ou formação', 'Habilidades']);
  });
});
