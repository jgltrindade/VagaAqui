import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { JobDetails } from '../../../core/models/job.model';
import { ApplicationService } from '../../../core/services/application.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { CandidateService } from '../../candidate/candidate.service';
import { ApplyPanel } from './apply-panel';

function job(overrides: Partial<JobDetails> = {}): JobDetails {
  return {
    id: 7, title: 'Atendente', description: '', responsibilities: '', requirements: '', desirableRequirements: null,
    salaryMin: null, salaryMax: null, contractType: 'Clt', workSchedule: '44h', benefits: null, experienceLevel: 'Junior',
    status: 'Published', publishedAt: null, applicationDeadline: '2030-01-01', isExpired: false, updatedAt: '',
    category: { id: 1, name: 'Cat', slug: 'cat', icon: 'work' },
    company: { id: 1, tradeName: 'Empresa', description: null, website: null, hasLogo: false },
    establishment: { id: 1, name: 'Loja', street: 'Rua', number: '1', complement: null, neighborhood: 'Centro', city: 'Floripa', state: 'SC', zipCode: '88000000', latitude: -27, longitude: -48 },
    viewer: { isFavorite: false, applicationId: null, applicationStatus: null },
    ...overrides,
  };
}

describe('ApplyPanel', () => {
  let fixture: ComponentFixture<ApplyPanel>;
  let api: Record<'apply' | 'addFavorite' | 'removeFavorite', ReturnType<typeof vi.fn>>;
  let notifications: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };

  async function render(role: 'Candidate' | 'Company' | null, details = job(), hasResume = true) {
    api = { apply: vi.fn(), addFavorite: vi.fn().mockReturnValue(of(undefined)), removeFavorite: vi.fn().mockReturnValue(of(undefined)) };
    notifications = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [ApplyPanel],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated: signal(role !== null), role: signal(role) } },
        { provide: ApplicationService, useValue: api },
        { provide: NotificationService, useValue: notifications },
        { provide: CandidateService, useValue: { getMyProfile: () => of({ resume: hasResume ? { fileName: 'cv.pdf' } : null }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ApplyPanel);
    fixture.componentRef.setInput('job', details);
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));

  it('invites visitors to sign in and keep the job as return url', async () => {
    await render(null);
    const login = el().querySelector<HTMLAnchorElement>('a[href^="/entrar"]')!;
    expect(login.getAttribute('href')).toContain('returnUrl=%2Fvagas%2F7');
    expect(button('Candidatar-me')).toBeUndefined();
  });

  it('does not offer applying to companies', async () => {
    await render('Company');
    expect(el().textContent).toContain('como empresa');
    expect(button('Candidatar-me')).toBeUndefined();
  });

  it('applies with the message and then shows the application status', async () => {
    await render('Candidate');
    api['apply'].mockReturnValue(of({ id: 55, status: 'Submitted' }));
    expect(el().textContent).toContain('cv.pdf');
    const textarea = el().querySelector('textarea')!;
    textarea.value = '  Moro perto.  ';
    textarea.dispatchEvent(new Event('input'));

    button('Candidatar-me')!.click();
    await fixture.whenStable();

    expect(api['apply']).toHaveBeenCalledWith(7, 'Moro perto.');
    expect(el().textContent).toContain('Enviada');
    expect(button('Candidatar-me')).toBeUndefined();
    expect(notifications.success).toHaveBeenCalled();
  });

  it('warns when the candidate has no resume', async () => {
    await render('Candidate', job(), false);
    expect(el().textContent).toContain('ainda não enviou um currículo');
  });

  it('shows the API conflict message (already applied)', async () => {
    await render('Candidate');
    api['apply'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'Você já se candidatou a esta vaga.' } })));

    button('Candidatar-me')!.click();
    await fixture.whenStable();

    expect(notifications.error).toHaveBeenCalledWith('Você já se candidatou a esta vaga.');
  });

  it('shows the current status instead of the form when already applied', async () => {
    await render('Candidate', job({ viewer: { isFavorite: true, applicationId: 3, applicationStatus: 'InSelection' } }));
    expect(el().textContent).toContain('Em processo seletivo');
    expect(button('Candidatar-me')).toBeUndefined();
  });

  it('does not accept applications for closed or expired jobs', async () => {
    await render('Candidate', job({ isExpired: true }));
    expect(el().textContent).toContain('não está mais recebendo candidaturas');
  });

  it('toggles the favorite', async () => {
    await render('Candidate');
    const heart = el().querySelector<HTMLButtonElement>('button.favorite')!;

    heart.click();
    await fixture.whenStable();
    expect(api['addFavorite']).toHaveBeenCalledWith(7);
    expect(heart.getAttribute('aria-pressed')).toBe('true');

    heart.click();
    await fixture.whenStable();
    expect(api['removeFavorite']).toHaveBeenCalledWith(7);
    expect(heart.getAttribute('aria-pressed')).toBe('false');
  });
});
