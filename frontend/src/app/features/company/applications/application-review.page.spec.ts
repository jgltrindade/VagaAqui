import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApplicationDetails } from '../../../core/models/application.model';
import { ApplicationService } from '../../../core/services/application.service';
import { NotificationService } from '../../../core/services/notification.service';
import { stepIndex } from '../../candidate/applications/my-applications.page';
import { ApplicationReviewPage } from './application-review.page';

const details = (overrides: Partial<ApplicationDetails> = {}): ApplicationDetails => ({
  id: 9, status: 'Submitted', appliedAt: '2026-11-20T10:00:00Z', statusUpdatedAt: '2026-11-20T10:00:00Z',
  message: 'Tenho disponibilidade.', hasResume: true, resumeFileName: 'cv.pdf', jobId: 3, jobTitle: 'Atendente',
  allowedNextStatuses: ['UnderReview', 'InSelection', 'Approved', 'Rejected'],
  candidate: {
    fullName: 'Ana Teste', email: 'ana@teste.dev', phone: '48999990000', city: 'Florianópolis', state: 'SC',
    professionalSummary: 'Atendente.', experiences: [], educations: [], skills: ['Atendimento'],
  },
  ...overrides,
});

describe('ApplicationReviewPage', () => {
  let fixture: ComponentFixture<ApplicationReviewPage>;
  let api: { details: ReturnType<typeof vi.fn>; changeStatus: ReturnType<typeof vi.fn>; downloadResume: ReturnType<typeof vi.fn> };
  let dialogResult: boolean;

  beforeEach(async () => {
    dialogResult = true;
    api = { details: vi.fn().mockReturnValue(of(details())), changeStatus: vi.fn(), downloadResume: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [ApplicationReviewPage],
      providers: [
        provideRouter([]),
        { provide: ApplicationService, useValue: api },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(dialogResult) }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ApplicationReviewPage);
    fixture.componentRef.setInput('id', '9');
    await fixture.whenStable();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!;

  it('shows the candidate profile, message and contact', () => {
    expect(el().textContent).toContain('Ana Teste');
    expect(el().textContent).toContain('Tenho disponibilidade.');
    expect(el().textContent).toContain('(48) 99999-0000');
    expect(el().textContent).toContain('Atendimento');
  });

  it('moves the process forward without confirmation', async () => {
    api.changeStatus.mockReturnValue(of(details({ status: 'UnderReview', allowedNextStatuses: ['InSelection', 'Approved', 'Rejected'] })));

    button('Marcar como em análise').click();
    await fixture.whenStable();

    expect(api.changeStatus).toHaveBeenCalledWith(9, 'UnderReview');
    expect(el().textContent).toContain('Em análise');
    expect(el().textContent).not.toContain('Marcar como em análise');
  });

  it('asks for confirmation before a final decision', async () => {
    dialogResult = false;
    button('Não seguir com o candidato').click();
    await fixture.whenStable();
    expect(api.changeStatus).not.toHaveBeenCalled();

    dialogResult = true;
    api.changeStatus.mockReturnValue(of(details({ status: 'Rejected', allowedNextStatuses: [] })));
    button('Não seguir com o candidato').click();
    await fixture.whenStable();
    expect(api.changeStatus).toHaveBeenCalledWith(9, 'Rejected');
    expect(el().textContent).toContain('Processo finalizado.');
  });
});

describe('application steps', () => {
  it('maps statuses to the progress bar', () => {
    expect(stepIndex('Submitted')).toBe(0);
    expect(stepIndex('InSelection')).toBe(2);
    expect(stepIndex('Approved')).toBe(3);
    expect(stepIndex('Rejected')).toBe(-1);
    expect(stepIndex('Cancelled')).toBe(-1);
  });
});
